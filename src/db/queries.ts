import { and, asc, desc, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import { getCategoryBySlug } from "@/src/domain/taxonomy";
import type {
  Category,
  LanguageFacet,
  LeaderboardQuery,
  LeaderboardResult,
  Repository,
} from "@/src/domain/types";
import type { GitPulseDb } from "./client";
import { repositories, repositoryCategories } from "./schema";

function parseTopics(topicsJson: string): string[] {
  try {
    const parsed: unknown = JSON.parse(topicsJson);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
    return [];
  } catch {
    return [];
  }
}

export function mapRepositoryRow(
  row: typeof repositories.$inferSelect,
  assignedCategories: Category[] = [],
): Repository {
  return {
    id: row.id,
    githubId: row.githubId,
    ownerHandle: row.ownerHandle,
    name: row.name,
    fullName: row.fullName,
    htmlUrl: row.htmlUrl,
    homepageUrl: row.homepageUrl,
    description: row.description,
    primaryLanguage: row.primaryLanguage,
    languageSlug: row.languageSlug,
    licenseSpdx: row.licenseSpdx,
    topics: parseTopics(row.topicsJson),
    stars: row.stars,
    forks: row.forks,
    openIssues: row.openIssues,
    isArchived: row.isArchived,
    githubCreatedAt: row.githubCreatedAt,
    githubPushedAt: row.githubPushedAt,
    updatedAt: row.updatedAt,
    categories: assignedCategories,
  };
}

export async function attachCategoriesToRepositories(
  db: GitPulseDb,
  repoRows: Array<typeof repositories.$inferSelect>,
): Promise<Repository[]> {
  if (repoRows.length === 0) {
    return [];
  }

  const repoIds = repoRows.map((row) => row.id);
  const categoryLinks = await db
    .select({
      repositoryId: repositoryCategories.repositoryId,
      categorySlug: repositoryCategories.categorySlug,
    })
    .from(repositoryCategories)
    .where(inArray(repositoryCategories.repositoryId, repoIds));

  const categoriesByRepoId = new Map<number, Category[]>();
  for (const link of categoryLinks) {
    const category = getCategoryBySlug(link.categorySlug);
    if (!category) continue;
    const list = categoriesByRepoId.get(link.repositoryId) ?? [];
    list.push(category);
    categoriesByRepoId.set(link.repositoryId, list);
  }

  return repoRows.map((row) =>
    mapRepositoryRow(
      row,
      (categoriesByRepoId.get(row.id) ?? []).sort((a, b) => a.sortOrder - b.sortOrder),
    ),
  );
}

export async function listRepositories(
  db: GitPulseDb,
  query: LeaderboardQuery = {},
): Promise<LeaderboardResult> {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(query.pageSize ?? 25)));
  const offset = (page - 1) * pageSize;

  const conditions: SQL[] = [];
  if (query.language) {
    conditions.push(eq(repositories.languageSlug, query.language));
  }
  if (query.category) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM repository_categories rc WHERE rc.repository_id = ${repositories.id} AND rc.category_slug = ${query.category})`,
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rowsWithTotal = await db
    .select({
      repo: repositories,
      totalCount: sql<number>`count(*) OVER()`,
    })
    .from(repositories)
    .where(whereClause)
    .orderBy(desc(repositories.stars), desc(repositories.forks), asc(repositories.id))
    .limit(pageSize)
    .offset(offset);

  if (rowsWithTotal.length === 0) {
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      hasNextPage: false,
    };
  }

  const totalCount = Number(rowsWithTotal[0]?.totalCount ?? 0);
  const items = await attachCategoriesToRepositories(
    db,
    rowsWithTotal.map((entry) => entry.repo),
  );

  return {
    items,
    totalCount,
    page,
    pageSize,
    hasNextPage: offset + items.length < totalCount,
  };
}

export async function getLanguageFacets(
  db: GitPulseDb,
  limit = 12,
): Promise<LanguageFacet[]> {
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  const rows = await db
    .select({
      name: repositories.primaryLanguage,
      slug: repositories.languageSlug,
      repoCount: sql<number>`count(*)`,
    })
    .from(repositories)
    .where(and(isNotNull(repositories.languageSlug), isNotNull(repositories.primaryLanguage)))
    .groupBy(repositories.languageSlug, repositories.primaryLanguage)
    .orderBy(desc(sql`count(*)`), asc(repositories.primaryLanguage))
    .limit(safeLimit);

  return rows
    .filter((row): row is { name: string; slug: string; repoCount: number } =>
      Boolean(row.name && row.slug),
    )
    .map((row) => ({
      name: row.name,
      slug: row.slug,
      repoCount: Number(row.repoCount),
    }));
}
