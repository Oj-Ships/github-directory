import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import type { AccountType, Profile, Repository } from "@/src/domain/types";
import type { GitPulseDb } from "./client";
import { attachCategoriesToRepositories } from "./queries";
import { profiles, repositories } from "./schema";

export type ProfileSort = "tracked-stars" | "followers";

export interface ProfileListQuery {
  sort?: ProfileSort;
  accountType?: AccountType;
  page?: number;
  pageSize?: number;
}

export interface ProfileLeaderboardResult {
  items: Profile[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}

export interface ProfileDetail {
  profile: Profile;
  repositories: Repository[];
}

export function mapProfileRow(row: typeof profiles.$inferSelect): Profile {
  return {
    id: row.id,
    githubId: row.githubId,
    handle: row.handle,
    displayName: row.displayName,
    accountType: row.accountType,
    avatarUrl: row.avatarUrl,
    bio: row.bio,
    company: row.company,
    location: row.location,
    followers: row.followers,
    publicRepos: row.publicRepos,
    trackedStarsSum: row.trackedStarsSum,
    trackedReposCount: row.trackedReposCount,
    htmlUrl: row.htmlUrl,
    updatedAt: row.updatedAt,
  };
}

export async function listProfiles(
  db: GitPulseDb,
  query: ProfileListQuery = {},
): Promise<ProfileLeaderboardResult> {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(query.pageSize ?? 24)));
  const offset = (page - 1) * pageSize;

  const conditions: SQL[] = [];
  if (query.accountType) {
    conditions.push(eq(profiles.accountType, query.accountType));
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const orderByColumns =
    query.sort === "followers"
      ? [desc(profiles.followers), desc(profiles.trackedStarsSum), asc(profiles.id)]
      : [desc(profiles.trackedStarsSum), desc(profiles.followers), asc(profiles.id)];

  const rowsWithTotal = await db
    .select({
      profile: profiles,
      totalCount: sql<number>`count(*) OVER()`,
    })
    .from(profiles)
    .where(whereClause)
    .orderBy(...orderByColumns)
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
  const items = rowsWithTotal.map(({ profile }) => mapProfileRow(profile));

  return {
    items,
    totalCount,
    page,
    pageSize,
    hasNextPage: offset + items.length < totalCount,
  };
}

export async function getProfileDetail(
  db: GitPulseDb,
  handle: string,
): Promise<ProfileDetail | null> {
  const normalizedHandle = handle.trim().toLowerCase();
  if (!normalizedHandle) {
    return null;
  }

  const [profileRow] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.handleLower, normalizedHandle))
    .limit(1);

  if (!profileRow) {
    return null;
  }

  const repoRows = await db
    .select()
    .from(repositories)
    .where(sql`lower(${repositories.ownerHandle}) = ${profileRow.handleLower}`)
    .orderBy(desc(repositories.stars), desc(repositories.forks), asc(repositories.id));

  const mappedRepos = await attachCategoriesToRepositories(db, repoRows);

  return {
    profile: mapProfileRow(profileRow),
    repositories: mappedRepos,
  };
}
