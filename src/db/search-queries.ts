import type { MetadataRoute } from "next";
import { desc, isNotNull, or, sql } from "drizzle-orm";
import { CATEGORIES } from "@/src/domain/taxonomy";
import type { Profile, Repository } from "@/src/domain/types";
import { canonicalUrl } from "@/src/lib/seo";
import type { GitPulseDb } from "./client";
import { mapProfileRow } from "./profile-queries";
import { mapRepositoryRow } from "./queries";
import { profiles, repositories } from "./schema";

export const SITEMAP_SEGMENTS = ["core", "repos", "profiles"] as const;
export type SitemapSegment = (typeof SITEMAP_SEGMENTS)[number];

export interface DirectorySearchResult {
  query: string;
  repositories: Repository[];
  profiles: Profile[];
}

function escapeLikePattern(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function searchDirectory(
  db: GitPulseDb,
  rawQuery: string,
  limit = 25,
): Promise<DirectorySearchResult> {
  const query = rawQuery.trim().slice(0, 100);
  if (!query) {
    return { query: "", repositories: [], profiles: [] };
  }

  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  const pattern = `%${escapeLikePattern(query.toLowerCase())}%`;

  const [repoRows, profileRows] = await Promise.all([
    db
      .select()
      .from(repositories)
      .where(
        or(
          sql`lower(${repositories.fullName}) LIKE ${pattern} ESCAPE '\\'`,
          sql`lower(coalesce(${repositories.description}, '')) LIKE ${pattern} ESCAPE '\\'`,
          sql`lower(${repositories.topicsJson}) LIKE ${pattern} ESCAPE '\\'`,
        ),
      )
      .orderBy(desc(repositories.stars))
      .limit(safeLimit),
    db
      .select()
      .from(profiles)
      .where(
        or(
          sql`${profiles.handleLower} LIKE ${pattern} ESCAPE '\\'`,
          sql`lower(coalesce(${profiles.displayName}, '')) LIKE ${pattern} ESCAPE '\\'`,
          sql`lower(coalesce(${profiles.bio}, '')) LIKE ${pattern} ESCAPE '\\'`,
        ),
      )
      .orderBy(desc(profiles.trackedStarsSum), desc(profiles.followers))
      .limit(Math.min(20, safeLimit)),
  ]);

  return {
    query,
    repositories: repoRows.map((row) => mapRepositoryRow(row)),
    profiles: profileRows.map(mapProfileRow),
  };
}

export async function getSitemapEntriesForSegment(
  db: GitPulseDb,
  segment: string,
): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  if (segment === "core") {
    const languageRows = await db
      .selectDistinct({ languageSlug: repositories.languageSlug })
      .from(repositories)
      .where(isNotNull(repositories.languageSlug));

    return [
      { url: canonicalUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1.0 },
      { url: canonicalUrl("/profiles"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
      { url: canonicalUrl("/search"), lastModified: now, changeFrequency: "weekly", priority: 0.4 },
      ...CATEGORIES.map((category) => ({
        url: canonicalUrl(`/category/${encodeURIComponent(category.slug)}`),
        lastModified: now,
        changeFrequency: "daily" as const,
        priority: 0.9,
      })),
      ...languageRows
        .filter((row): row is { languageSlug: string } => Boolean(row.languageSlug))
        .map((row) => ({
          url: canonicalUrl(`/language/${encodeURIComponent(row.languageSlug)}`),
          lastModified: now,
          changeFrequency: "daily" as const,
          priority: 0.8,
        })),
    ];
  }

  if (segment === "repos") {
    const repoRows = await db
      .select({
        ownerHandle: repositories.ownerHandle,
        name: repositories.name,
        updatedAt: repositories.updatedAt,
      })
      .from(repositories)
      .orderBy(desc(repositories.stars))
      .limit(45_000);

    return repoRows.map((repo) => ({
      url: canonicalUrl(
        `/repo/${encodeURIComponent(repo.ownerHandle)}/${encodeURIComponent(repo.name)}`,
      ),
      lastModified: new Date(repo.updatedAt),
      changeFrequency: "daily",
      priority: 0.7,
    }));
  }

  if (segment === "profiles") {
    const profileRows = await db
      .select({
        handle: profiles.handle,
        updatedAt: profiles.updatedAt,
      })
      .from(profiles)
      .orderBy(desc(profiles.trackedStarsSum), desc(profiles.followers))
      .limit(45_000);

    return profileRows.map((profile) => ({
      url: canonicalUrl(`/profile/${encodeURIComponent(profile.handle)}`),
      lastModified: new Date(profile.updatedAt),
      changeFrequency: "daily",
      priority: 0.6,
    }));
  }

  return [];
}
