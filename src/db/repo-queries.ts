import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { getCategoryBySlug } from "@/src/domain/taxonomy";
import type { Category, Repository, Snapshot } from "@/src/domain/types";
import type { GitPulseDb } from "./client";
import { listRepositories, mapRepositoryRow } from "./queries";
import { repositories, snapshots } from "./schema";

export interface RepositoryDetail {
  repository: Repository;
  categories: Category[];
  snapshots: Snapshot[];
  relatedRepositories: Repository[];
}

export interface LanguageOverview {
  languageName: string;
  languageSlug: string;
  totalCount: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  repositories: Repository[];
}

function parseCategoryConcat(concat: string | null): Category[] {
  if (!concat) return [];
  const seen = new Set<string>();
  const resolved: Category[] = [];
  for (const slug of concat.split(",")) {
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const category = getCategoryBySlug(slug);
    if (category) {
      resolved.push(category);
    }
  }
  return resolved.sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getRepositoryDetail(
  db: GitPulseDb,
  owner: string,
  name: string,
): Promise<RepositoryDetail | null> {
  const cleanOwner = owner.trim();
  const cleanName = name.trim();
  if (!cleanOwner || !cleanName) {
    return null;
  }

  const fullNameLower = `${cleanOwner}/${cleanName}`.toLowerCase();

  const [repoRow] = await db
    .select({
      repo: repositories,
      categorySlugsConcat: sql<string | null>`(SELECT GROUP_CONCAT(rc.category_slug) FROM repository_categories rc WHERE rc.repository_id = ${repositories.id})`,
    })
    .from(repositories)
    .where(eq(repositories.fullNameLower, fullNameLower))
    .limit(1);

  if (!repoRow) {
    return null;
  }

  const assignedCategories = parseCategoryConcat(repoRow.categorySlugsConcat);
  const repository = mapRepositoryRow(repoRow.repo, assignedCategories);

  const snapshotRows = await db
    .select()
    .from(snapshots)
    .where(eq(snapshots.repositoryId, repoRow.repo.id))
    .orderBy(desc(snapshots.snapshotDate))
    .limit(30);

  const mappedSnapshots: Snapshot[] = snapshotRows.map((row) => ({
    id: row.id,
    repositoryId: row.repositoryId,
    snapshotDate: row.snapshotDate,
    stars: row.stars,
    forks: row.forks,
  }));

  let relatedRepositories: Repository[] = [];
  if (assignedCategories.length > 0) {
    const slugParams = assignedCategories.map((cat) => sql`${cat.slug}`);
    const relatedRows = await db
      .select({
        repo: repositories,
        categorySlugsConcat: sql<string | null>`(SELECT GROUP_CONCAT(rc2.category_slug) FROM repository_categories rc2 WHERE rc2.repository_id = ${repositories.id})`,
      })
      .from(repositories)
      .where(
        and(
          ne(repositories.id, repoRow.repo.id),
          sql`EXISTS (SELECT 1 FROM repository_categories rc WHERE rc.repository_id = ${repositories.id} AND rc.category_slug IN (${sql.join(slugParams, sql`, `)}))`,
        ),
      )
      .orderBy(desc(repositories.stars), desc(repositories.forks), asc(repositories.id))
      .limit(6);

    relatedRepositories = relatedRows.map((entry) =>
      mapRepositoryRow(entry.repo, parseCategoryConcat(entry.categorySlugsConcat)),
    );
  }

  return {
    repository,
    categories: assignedCategories,
    snapshots: mappedSnapshots,
    relatedRepositories,
  };
}

export async function getLanguageOverview(
  db: GitPulseDb,
  languageSlug: string,
  options: { page?: number; pageSize?: number } = {},
): Promise<LanguageOverview | null> {
  const normalizedSlug = languageSlug.trim().toLowerCase();
  if (!normalizedSlug) {
    return null;
  }

  const leaderboard = await listRepositories(db, {
    language: normalizedSlug,
    page: options.page,
    pageSize: options.pageSize,
  });

  if (leaderboard.totalCount === 0) {
    if ((options.page ?? 1) <= 1) {
      return null;
    }

    const [fallback] = await db
      .select({
        primaryLanguage: repositories.primaryLanguage,
        totalCount: sql<number>`count(*) OVER()`,
      })
      .from(repositories)
      .where(eq(repositories.languageSlug, normalizedSlug))
      .limit(1);

    if (!fallback) {
      return null;
    }

    return {
      languageName: fallback.primaryLanguage ?? normalizedSlug,
      languageSlug: normalizedSlug,
      totalCount: Number(fallback.totalCount),
      page: leaderboard.page,
      pageSize: leaderboard.pageSize,
      hasNextPage: false,
      repositories: [],
    };
  }

  const languageName = leaderboard.items[0]?.primaryLanguage ?? normalizedSlug;

  return {
    languageName,
    languageSlug: normalizedSlug,
    totalCount: leaderboard.totalCount,
    page: leaderboard.page,
    pageSize: leaderboard.pageSize,
    hasNextPage: leaderboard.hasNextPage,
    repositories: leaderboard.items,
  };
}
