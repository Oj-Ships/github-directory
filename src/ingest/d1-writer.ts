import { inArray, sql } from "drizzle-orm";
import type { GitPulseDb } from "@/src/db/client";
import {
  categories,
  profiles,
  repositories,
  repositoryCategories,
  snapshots,
  syncRuns,
} from "@/src/db/schema";
import { normalizeLanguageSlug } from "@/src/domain/taxonomy";
import type { SyncStatus, TaxonomyRule } from "@/src/domain/types";
import type { GitHubProfileRecord, GitHubRepoRecord } from "./github-client";

export interface CloudflareD1Config {
  accountId: string;
  databaseId: string;
  apiToken: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

interface RemoteD1ApiResult {
  success?: boolean;
  results?: Record<string, unknown>[];
  meta?: Record<string, unknown>;
}

interface RemoteD1ApiResponse {
  success?: boolean;
  errors?: Array<{ code?: number; message?: string }>;
  result?: RemoteD1ApiResult[];
}

function normalizeSqlParams(values: unknown[]): Array<string | number | null> {
  return values.map((value) => {
    if (value === undefined || value === null) return null;
    if (typeof value === "boolean") return value ? 1 : 0;
    if (typeof value === "number" || typeof value === "string") return value;
    return String(value);
  });
}

function makeDefaultMeta(): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: 0,
    last_row_id: 0,
    changed_db: false,
    changes: 0,
  };
}

class RemoteD1Statement {
  private readonly execute: (
    statements: Array<{ sql: string; params: Array<string | number | null> }>,
  ) => Promise<D1Result<Record<string, unknown>>[]>;
  readonly sqlQuery: string;
  readonly boundParams: Array<string | number | null>;

  constructor(
    execute: (
      statements: Array<{ sql: string; params: Array<string | number | null> }>,
    ) => Promise<D1Result<Record<string, unknown>>[]>,
    sqlQuery: string,
    boundParams: Array<string | number | null> = [],
  ) {
    this.execute = execute;
    this.sqlQuery = sqlQuery;
    this.boundParams = boundParams;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new RemoteD1Statement(
      this.execute,
      this.sqlQuery,
      normalizeSqlParams(values),
    ) as unknown as D1PreparedStatement;
  }

  async first<T = unknown>(colName?: string): Promise<T | null> {
    const result = await this.all<Record<string, unknown>>();
    const row = result.results[0];
    if (!row) return null;
    if (colName !== undefined) {
      return (row[colName] as T | undefined) ?? null;
    }
    return row as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const [res] = await this.execute([{ sql: this.sqlQuery, params: this.boundParams }]);
    if (!res) {
      return { results: [], success: true, meta: makeDefaultMeta() };
    }
    return res as unknown as D1Result<T>;
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const [res] = await this.execute([{ sql: this.sqlQuery, params: this.boundParams }]);
    if (!res) {
      return { results: [], success: true, meta: makeDefaultMeta() };
    }
    return res as unknown as D1Result<T>;
  }

  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[]> {
    const res = await this.all<Record<string, unknown>>();
    if (res.results.length === 0) return [];
    const cols = Object.keys(res.results[0]!);
    const values = res.results.map((row) => cols.map((col) => row[col])) as T[];
    if (options?.columnNames) {
      return [cols as unknown as T, ...values];
    }
    return values;
  }
}

export function createRemoteD1Database(config: CloudflareD1Config): D1Database {
  const accountId = config.accountId.trim();
  const databaseId = config.databaseId.trim();
  const apiToken = config.apiToken.trim();

  if (!accountId || !databaseId || !apiToken) {
    throw new Error(
      "Missing Cloudflare D1 credentials: accountId, databaseId, and apiToken are required.",
    );
  }

  const baseUrl = (config.baseUrl ?? "https://api.cloudflare.com/client/v4").replace(/\/+$/, "");
  const endpoint = `${baseUrl}/accounts/${encodeURIComponent(accountId)}/d1/database/${encodeURIComponent(databaseId)}/query`;
  const fetchImpl = config.fetchImpl ?? globalThis.fetch.bind(globalThis);

  const execute = async (
    statements: Array<{ sql: string; params: Array<string | number | null> }>,
  ): Promise<D1Result<Record<string, unknown>>[]> => {
    if (statements.length === 0) return [];

    const body =
      statements.length === 1
        ? { sql: statements[0]!.sql, params: statements[0]!.params }
        : { batch: statements };

    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const rawText = await response.text();
    let payload: RemoteD1ApiResponse;
    try {
      payload = JSON.parse(rawText) as RemoteD1ApiResponse;
    } catch {
      throw new Error(
        `Cloudflare D1 returned non-JSON response (HTTP ${response.status}): ${rawText.slice(0, 300)}`,
      );
    }
    if (!response.ok || payload.success === false) {
      const errorText =
        payload.errors?.map((e) => e.message).filter(Boolean).join("; ") ||
        `HTTP ${response.status}`;
      throw new Error(`Cloudflare D1 query failed: ${errorText}`);
    }

    const rawResults = payload.result ?? [];
    return rawResults.map((entry) => {
      if (entry.success === false) {
        throw new Error("Cloudflare D1 statement returned success=false");
      }
      return {
        results: entry.results ?? [],
        success: true as const,
        meta: {
          ...makeDefaultMeta(),
          ...(entry.meta ?? {}),
        } as D1Meta & Record<string, unknown>,
      };
    });
  };

  const d1: D1Database = {
    prepare(query: string) {
      return new RemoteD1Statement(execute, query) as unknown as D1PreparedStatement;
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const serialized = statements.map((stmt) => {
        const remote = stmt as unknown as RemoteD1Statement;
        return { sql: remote.sqlQuery, params: remote.boundParams };
      });
      const results = await execute(serialized);
      return results as unknown as D1Result<T>[];
    },
    async exec(query: string): Promise<D1ExecResult> {
      await execute([{ sql: query, params: [] }]);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession() {
      return d1 as unknown as D1DatabaseSession;
    },
  };

  return d1;
}

function chunkArray<T>(items: readonly T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

export async function startSyncRun(db: GitPulseDb, startedAtIso: string): Promise<number> {
  const [inserted] = await db
    .insert(syncRuns)
    .values({
      startedAt: startedAtIso,
      finishedAt: null,
      status: "running",
      reposUpserted: 0,
      profilesUpserted: 0,
      snapshotsWritten: 0,
      errorMessage: null,
    })
    .returning({ id: syncRuns.id });

  if (!inserted) {
    throw new Error("Failed to insert SyncRun row.");
  }
  return inserted.id;
}

export async function finishSyncRun(
  db: GitPulseDb,
  id: number,
  patch: {
    finishedAt: string;
    status: Exclude<SyncStatus, "running">;
    reposUpserted: number;
    profilesUpserted: number;
    snapshotsWritten: number;
    errorMessage: string | null;
  },
): Promise<void> {
  await db
    .update(syncRuns)
    .set({
      finishedAt: patch.finishedAt,
      status: patch.status,
      reposUpserted: patch.reposUpserted,
      profilesUpserted: patch.profilesUpserted,
      snapshotsWritten: patch.snapshotsWritten,
      errorMessage: patch.errorMessage,
    })
    .where(sql`${syncRuns.id} = ${id}`);
}

export async function upsertCategories(
  db: GitPulseDb,
  rules: readonly TaxonomyRule[],
): Promise<void> {
  for (const chunk of chunkArray(rules, 15)) {
    await db
      .insert(categories)
      .values(
        chunk.map((rule) => ({
          slug: rule.categorySlug,
          name: rule.name,
          description: rule.description,
          sortOrder: rule.sortOrder,
        })),
      )
      .onConflictDoUpdate({
        target: categories.slug,
        set: {
          name: sql`excluded.name`,
          description: sql`excluded.description`,
          sortOrder: sql`excluded.sort_order`,
        },
      });
  }
}

export async function upsertProfiles(
  db: GitPulseDb,
  profileList: readonly GitHubProfileRecord[],
  updatedAtIso: string,
): Promise<number> {
  // 15 bound columns per profile row -> max 6 rows per statement to stay under D1's 100-param cap.
  for (const chunk of chunkArray(profileList, 6)) {
    await db
      .insert(profiles)
      .values(
        chunk.map((profile) => ({
          githubId: profile.githubId,
          handle: profile.handle,
          handleLower: profile.handle.toLowerCase(),
          displayName: profile.displayName,
          accountType: profile.accountType,
          avatarUrl: profile.avatarUrl,
          bio: profile.bio,
          company: profile.company,
          location: profile.location,
          followers: profile.followers,
          publicRepos: profile.publicRepos,
          trackedStarsSum: 0,
          trackedReposCount: 0,
          htmlUrl: profile.htmlUrl,
          updatedAt: updatedAtIso,
        })),
      )
      .onConflictDoUpdate({
        target: profiles.githubId,
        set: {
          handle: sql`excluded.handle`,
          handleLower: sql`excluded.handle_lower`,
          displayName: sql`excluded.display_name`,
          accountType: sql`excluded.account_type`,
          avatarUrl: sql`excluded.avatar_url`,
          bio: sql`excluded.bio`,
          company: sql`excluded.company`,
          location: sql`excluded.location`,
          followers: sql`excluded.followers`,
          publicRepos: sql`excluded.public_repos`,
          htmlUrl: sql`excluded.html_url`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  }

  return profileList.length;
}

export async function upsertRepositories(
  db: GitPulseDb,
  repoList: readonly GitHubRepoRecord[],
  updatedAtIso: string,
): Promise<Map<number, number>> {
  const idByGithubId = new Map<number, number>();

  // 19 bound columns per repository row -> max 5 rows per statement (95 <= 100 D1 param limit).
  for (const chunk of chunkArray(repoList, 5)) {
    const rows = await db
      .insert(repositories)
      .values(
        chunk.map((repo) => ({
          githubId: repo.githubId,
          ownerHandle: repo.ownerHandle,
          name: repo.name,
          fullName: repo.fullName,
          fullNameLower: repo.fullName.toLowerCase(),
          htmlUrl: repo.htmlUrl,
          homepageUrl: repo.homepageUrl,
          description: repo.description,
          primaryLanguage: repo.primaryLanguage,
          languageSlug: repo.primaryLanguage
            ? normalizeLanguageSlug(repo.primaryLanguage)
            : null,
          licenseSpdx: repo.licenseSpdx,
          topicsJson: JSON.stringify(repo.topics),
          stars: repo.stars,
          forks: repo.forks,
          openIssues: repo.openIssues,
          isArchived: repo.isArchived,
          githubCreatedAt: repo.githubCreatedAt,
          githubPushedAt: repo.githubPushedAt,
          updatedAt: updatedAtIso,
        })),
      )
      .onConflictDoUpdate({
        target: repositories.githubId,
        set: {
          ownerHandle: sql`excluded.owner_handle`,
          name: sql`excluded.name`,
          fullName: sql`excluded.full_name`,
          fullNameLower: sql`excluded.full_name_lower`,
          htmlUrl: sql`excluded.html_url`,
          homepageUrl: sql`excluded.homepage_url`,
          description: sql`excluded.description`,
          primaryLanguage: sql`excluded.primary_language`,
          languageSlug: sql`excluded.language_slug`,
          licenseSpdx: sql`excluded.license_spdx`,
          topicsJson: sql`excluded.topics_json`,
          stars: sql`excluded.stars`,
          forks: sql`excluded.forks`,
          openIssues: sql`excluded.open_issues`,
          isArchived: sql`excluded.is_archived`,
          githubPushedAt: sql`excluded.github_pushed_at`,
          updatedAt: sql`excluded.updated_at`,
        },
      })
      .returning({ id: repositories.id, githubId: repositories.githubId });

    for (const row of rows) {
      idByGithubId.set(row.githubId, row.id);
    }
  }

  return idByGithubId;
}

export async function syncRepositoryCategories(
  db: GitPulseDb,
  assignments: readonly { repositoryId: number; categorySlugs: readonly string[] }[],
): Promise<void> {
  for (const chunk of chunkArray(assignments, 40)) {
    const repoIds = chunk.map((entry) => entry.repositoryId);
    await db
      .delete(repositoryCategories)
      .where(inArray(repositoryCategories.repositoryId, repoIds));

    const links = chunk.flatMap((entry) =>
      entry.categorySlugs.map((categorySlug) => ({
        repositoryId: entry.repositoryId,
        categorySlug,
      })),
    );

    for (const linkChunk of chunkArray(links, 45)) {
      await db
        .insert(repositoryCategories)
        .values(linkChunk)
        .onConflictDoNothing();
    }
  }
}

export async function upsertDailySnapshots(
  db: GitPulseDb,
  entries: readonly { repositoryId: number; stars: number; forks: number }[],
  snapshotDate: string,
): Promise<number> {
  // 4 columns per snapshot row -> max 20 rows per statement (80 <= 100 D1 param limit).
  for (const chunk of chunkArray(entries, 20)) {
    await db
      .insert(snapshots)
      .values(
        chunk.map((entry) => ({
          repositoryId: entry.repositoryId,
          snapshotDate,
          stars: entry.stars,
          forks: entry.forks,
        })),
      )
      .onConflictDoUpdate({
        target: [snapshots.repositoryId, snapshots.snapshotDate],
        set: {
          stars: sql`excluded.stars`,
          forks: sql`excluded.forks`,
        },
      });
  }

  return entries.length;
}

export async function recomputeProfileAggregates(db: GitPulseDb): Promise<void> {
  await db.run(sql`
    UPDATE profiles
    SET
      tracked_stars_sum = COALESCE((
        SELECT SUM(r.stars)
        FROM repositories r
        WHERE lower(r.owner_handle) = profiles.handle_lower
      ), 0),
      tracked_repos_count = COALESCE((
        SELECT COUNT(*)
        FROM repositories r
        WHERE lower(r.owner_handle) = profiles.handle_lower
      ), 0)
  `);
}
