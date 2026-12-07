import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createDb, type GitPulseDb } from "@/src/db/client";
import { TAXONOMY_RULES } from "@/src/domain/taxonomy";
import type { TaxonomyRule } from "@/src/domain/types";
import { classifyRepository } from "./classifier";
import {
  createRemoteD1Database,
  finishSyncRun,
  recomputeProfileAggregates,
  startSyncRun,
  syncRepositoryCategories,
  upsertCategories,
  upsertDailySnapshots,
  upsertProfiles,
  upsertRepositories,
} from "./d1-writer";
import {
  GitHubClient,
  type GitHubProfileRecord,
  type GitHubRepoRecord,
} from "./github-client";

export interface RunSyncOptions {
  db: GitPulseDb;
  github: GitHubClient;
  rules?: readonly TaxonomyRule[];
  now?: () => Date;
  reposPerQuery?: number;
  topProfilesLimit?: number;
  maxOwnerEnrichments?: number;
}

export interface SyncSummary {
  syncRunId: number;
  status: "succeeded";
  snapshotDate: string;
  reposUpserted: number;
  profilesUpserted: number;
  snapshotsWritten: number;
}

interface DiscoveredRepo {
  repo: GitHubRepoRecord;
  sourceCategorySlugs: Set<string>;
}

function buildFallbackOwnerProfile(repo: GitHubRepoRecord): GitHubProfileRecord {
  return {
    githubId: repo.ownerGithubId,
    handle: repo.ownerHandle,
    displayName: null,
    accountType: repo.ownerAccountType,
    avatarUrl: repo.ownerAvatarUrl,
    bio: null,
    company: null,
    location: null,
    followers: 0,
    publicRepos: 0,
    htmlUrl: repo.ownerHtmlUrl,
  };
}

async function discoverRepositories(
  github: GitHubClient,
  rules: readonly TaxonomyRule[],
  reposPerQuery: number,
): Promise<DiscoveredRepo[]> {
  const discoveredByGithubId = new Map<number, DiscoveredRepo>();
  for (const rule of rules) {
    for (const query of rule.searchQueries) {
      const items = await github.searchRepositories(query, {
        perPage: reposPerQuery,
        page: 1,
        sort: "stars",
        order: "desc",
      });

      for (const repo of items) {
        const existing = discoveredByGithubId.get(repo.githubId);
        if (existing) {
          existing.repo = repo;
          existing.sourceCategorySlugs.add(rule.categorySlug);
          continue;
        }
        discoveredByGithubId.set(repo.githubId, {
          repo,
          sourceCategorySlugs: new Set([rule.categorySlug]),
        });
      }
    }
  }
  return [...discoveredByGithubId.values()];
}

async function resolveProfiles(
  github: GitHubClient,
  repoEntries: readonly DiscoveredRepo[],
  topProfilesLimit: number,
  maxOwnerEnrichments: number,
): Promise<GitHubProfileRecord[]> {
  const topFollowedProfiles = await github.fetchTopFollowedProfiles({
    limit: topProfilesLimit,
  });

  const profilesByGithubId = new Map<number, GitHubProfileRecord>();
  const enrichedHandles = new Set<string>();

  for (const { repo } of repoEntries) {
    profilesByGithubId.set(repo.ownerGithubId, buildFallbackOwnerProfile(repo));
  }

  for (const profile of topFollowedProfiles) {
    profilesByGithubId.set(profile.githubId, profile);
    enrichedHandles.add(profile.handle.toLowerCase());
  }

  const ownerMaxStars = new Map<string, { handle: string; stars: number }>();
  for (const { repo } of repoEntries) {
    const lower = repo.ownerHandle.toLowerCase();
    if (enrichedHandles.has(lower)) continue;
    const current = ownerMaxStars.get(lower);
    if (!current || repo.stars > current.stars) {
      ownerMaxStars.set(lower, { handle: repo.ownerHandle, stars: repo.stars });
    }
  }

  const handlesToEnrich = [...ownerMaxStars.values()]
    .sort((a, b) => b.stars - a.stars)
    .slice(0, maxOwnerEnrichments)
    .map((entry) => entry.handle);

  const enrichedOwnerProfiles = await github.enrichProfiles(handlesToEnrich);
  for (const profile of enrichedOwnerProfiles) {
    profilesByGithubId.set(profile.githubId, profile);
  }

  return [...profilesByGithubId.values()];
}

async function persistSyncBatch(
  db: GitPulseDb,
  rules: readonly TaxonomyRule[],
  repoEntries: readonly DiscoveredRepo[],
  profileList: readonly GitHubProfileRecord[],
  startedAtIso: string,
  snapshotDate: string,
): Promise<{ reposUpserted: number; profilesUpserted: number; snapshotsWritten: number }> {
  const profilesUpserted = await upsertProfiles(db, profileList, startedAtIso);
  const idByGithubId = await upsertRepositories(
    db,
    repoEntries.map((entry) => entry.repo),
    startedAtIso,
  );

  const categoryAssignments: Array<{ repositoryId: number; categorySlugs: string[] }> = [];
  const snapshotEntries: Array<{ repositoryId: number; stars: number; forks: number }> = [];

  for (const entry of repoEntries) {
    const repositoryId = idByGithubId.get(entry.repo.githubId);
    if (repositoryId === undefined) continue;
    categoryAssignments.push({
      repositoryId,
      categorySlugs: classifyRepository(entry.repo, {
        rules,
        sourceCategorySlugs: [...entry.sourceCategorySlugs],
      }),
    });
    snapshotEntries.push({
      repositoryId,
      stars: entry.repo.stars,
      forks: entry.repo.forks,
    });
  }

  await syncRepositoryCategories(db, categoryAssignments);
  const snapshotsWritten = await upsertDailySnapshots(db, snapshotEntries, snapshotDate);
  await recomputeProfileAggregates(db);

  return {
    reposUpserted: idByGithubId.size,
    profilesUpserted,
    snapshotsWritten,
  };
}

export async function runSync(options: RunSyncOptions): Promise<SyncSummary> {
  const { db, github } = options;
  const rules = options.rules ?? TAXONOMY_RULES;
  const now = options.now ?? (() => new Date());
  const startedAtIso = now().toISOString();
  const snapshotDate = startedAtIso.slice(0, 10);

  const syncRunId = await startSyncRun(db, startedAtIso);
  let counts = { reposUpserted: 0, profilesUpserted: 0, snapshotsWritten: 0 };

  try {
    await upsertCategories(db, rules);
    const repoEntries = await discoverRepositories(github, rules, options.reposPerQuery ?? 50);
    const profileList = await resolveProfiles(
      github,
      repoEntries,
      options.topProfilesLimit ?? 200,
      options.maxOwnerEnrichments ?? 400,
    );
    counts = await persistSyncBatch(
      db,
      rules,
      repoEntries,
      profileList,
      startedAtIso,
      snapshotDate,
    );

    await finishSyncRun(db, syncRunId, {
      finishedAt: now().toISOString(),
      status: "succeeded",
      ...counts,
      errorMessage: null,
    });

    return {
      syncRunId,
      status: "succeeded",
      snapshotDate,
      ...counts,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    try {
      await finishSyncRun(db, syncRunId, {
        finishedAt: now().toISOString(),
        status: "failed",
        ...counts,
        errorMessage,
      });
    } catch {
      // Preserve original ingestion failure if audit update also fails.
    }
    throw error;
  }
}

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main(): Promise<void> {
  const accountId = getRequiredEnv("CLOUDFLARE_ACCOUNT_ID");
  const databaseId = getRequiredEnv("CLOUDFLARE_D1_DATABASE_ID");
  const apiToken = getRequiredEnv("CLOUDFLARE_API_TOKEN");
  const githubToken = process.env.GH_SYNC_TOKEN?.trim() || process.env.GITHUB_TOKEN?.trim();

  const remoteD1 = createRemoteD1Database({
    accountId,
    databaseId,
    apiToken,
  });
  const db = createDb(remoteD1);
  const github = new GitHubClient({ token: githubToken });

  const summary = await runSync({ db, github });
  console.log(JSON.stringify(summary));
}

function isExecutedDirectly(): boolean {
  const entryPath = process.argv[1];
  if (!entryPath || !fs.existsSync(entryPath)) {
    return false;
  }
  const resolvedEntryUrl = pathToFileURL(fs.realpathSync(path.resolve(entryPath))).href;
  return import.meta.url === resolvedEntryUrl;
}

if (isExecutedDirectly()) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error(message);
    process.exitCode = 1;
  });
}
