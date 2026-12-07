import { desc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createDb } from "@/src/db/client";
import {
  categories,
  profiles,
  repositories,
  repositoryCategories,
  snapshots,
  syncRuns,
} from "@/src/db/schema";
import { createTestD1Harness } from "@/src/db/__tests__/d1-test-harness";
import type { TaxonomyRule } from "@/src/domain/types";
import { createRemoteD1Database } from "@/src/ingest/d1-writer";
import { GitHubClient, GitHubRateLimitError } from "@/src/ingest/github-client";
import { runSync } from "@/src/ingest/sync";

interface MockGitHubRepoPayload {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  homepage?: string | null;
  description: string | null;
  language: string | null;
  license: { spdx_id: string | null } | null;
  topics: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  archived: boolean;
  created_at: string;
  pushed_at: string;
  owner: {
    id: number;
    login: string;
    type: "User" | "Organization";
    avatar_url: string | null;
    html_url: string;
  };
}

function makeGitHubRepo(overrides: Partial<MockGitHubRepoPayload> = {}): MockGitHubRepoPayload {
  const ownerLogin = overrides.owner?.login ?? "acme";
  const name = overrides.name ?? "mcp-toolkit";
  return {
    id: 10001,
    name,
    full_name: `${ownerLogin}/${name}`,
    html_url: `https://github.com/${ownerLogin}/${name}`,
    homepage: "https://example.com",
    description: "Model Context Protocol server toolkit",
    language: "TypeScript",
    license: { spdx_id: "MIT" },
    topics: ["mcp", "mcp-server"],
    stargazers_count: 1200,
    forks_count: 140,
    open_issues_count: 12,
    archived: false,
    created_at: "2024-01-01T00:00:00Z",
    pushed_at: "2026-12-05T10:00:00Z",
    owner: {
      id: 5001,
      login: ownerLogin,
      type: "Organization",
      avatar_url: `https://avatars.githubusercontent.com/u/5001?v=4`,
      html_url: `https://github.com/${ownerLogin}`,
    },
    ...overrides,
  };
}

function makeGitHubUser(
  login: string,
  id: number,
  overrides: Partial<{
    name: string | null;
    type: "User" | "Organization";
    followers: number;
    public_repos: number;
    bio: string | null;
    company: string | null;
    location: string | null;
  }> = {},
) {
  return {
    id,
    login,
    name: overrides.name ?? login,
    type: overrides.type ?? "User",
    avatar_url: `https://avatars.githubusercontent.com/u/${id}?v=4`,
    bio: overrides.bio ?? `Bio for ${login}`,
    company: overrides.company ?? null,
    location: overrides.location ?? "Remote",
    followers: overrides.followers ?? 5000,
    public_repos: overrides.public_repos ?? 25,
    html_url: `https://github.com/${login}`,
  };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
  });
}

describe("GitHubClient", () => {
  it("validates responses with Zod and rejects malformed payloads", async () => {
    const client = new GitHubClient({
      token: "test-token",
      minSearchIntervalMs: 0,
      fetchImpl: async () => jsonResponse({ items: [{ id: "not-a-number" }] }),
    });

    await expect(client.searchRepositories("topic:mcp")).rejects.toThrow();
  });

  it("enforces search request pacing and handles 429/403 rate limits with bounded retry", async () => {
    let currentNow = 1_000_000;
    const sleepCalls: number[] = [];
    let attempt = 0;

    const client = new GitHubClient({
      token: "test-token",
      minSearchIntervalMs: 2400,
      maxRetries: 3,
      baseBackoffMs: 500,
      maxRetryDelayMs: 10_000,
      now: () => currentNow,
      sleep: async (ms: number) => {
        sleepCalls.push(ms);
        currentNow += ms;
      },
      fetchImpl: async () => {
        attempt += 1;
        if (attempt === 1) {
          return jsonResponse(
            { message: "API rate limit exceeded" },
            429,
            {
              "Retry-After": "3",
              "X-RateLimit-Remaining": "0",
              "X-RateLimit-Reset": String(Math.floor(currentNow / 1000) + 3),
            },
          );
        }
        return jsonResponse(
          {
            total_count: 1,
            items: [makeGitHubRepo()],
          },
          200,
          {
            "X-RateLimit-Remaining": "29",
            "X-RateLimit-Reset": String(Math.floor(currentNow / 1000) + 60),
          },
        );
      },
    });

    const firstBatch = await client.searchRepositories("topic:mcp");
    expect(firstBatch).toHaveLength(1);
    expect(attempt).toBe(2);
    expect(sleepCalls).toContain(3000);

    await client.searchRepositories("topic:cli");
    expect(sleepCalls.some((ms) => ms === 2400)).toBe(true);
  });

  it("pauses before next request when X-RateLimit-Remaining reaches 0 on 200 OK", async () => {
    let currentNow = 1_000_000;
    const sleepCalls: number[] = [];
    let calls = 0;

    const client = new GitHubClient({
      minSearchIntervalMs: 0,
      maxRetryDelayMs: 60_000,
      now: () => currentNow,
      sleep: async (ms: number) => {
        sleepCalls.push(ms);
        currentNow += ms;
      },
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse(makeGitHubUser("octocat", 1), 200, {
          "X-RateLimit-Remaining": calls === 1 ? "0" : "4999",
          "X-RateLimit-Reset": String(Math.floor(currentNow / 1000) + 5),
        });
      },
    });

    await client.getUserProfile("octocat");
    expect(sleepCalls).toEqual([]);

    await client.getUserProfile("octocat");
    expect(sleepCalls).toEqual([5000]);
  });

  it("throws GitHubRateLimitError when retries are exhausted", async () => {
    let currentNow = 2_000_000;
    const client = new GitHubClient({
      minSearchIntervalMs: 0,
      maxRetries: 2,
      baseBackoffMs: 100,
      maxRetryDelayMs: 500,
      now: () => currentNow,
      sleep: async (ms: number) => {
        currentNow += ms;
      },
      fetchImpl: async () =>
        jsonResponse(
          { message: "secondary rate limit" },
          403,
          { "Retry-After": "1" },
        ),
    });

    await expect(client.searchRepositories("topic:mcp")).rejects.toThrow(GitHubRateLimitError);
  });
});

describe("runSync", () => {
  const testRules: readonly TaxonomyRule[] = [
    {
      categorySlug: "ai-skills-mcp",
      name: "AI Skills & MCP",
      description: "MCP servers and agent skills.",
      sortOrder: 1,
      searchQueries: ["topic:mcp stars:>150"],
      matchTopics: ["mcp", "mcp-server"],
      matchKeywords: ["mcp server"],
      minStars: 150,
    },
    {
      categorySlug: "all-time-classics",
      name: "All-Time Open Source Legends",
      description: "Highest starred repositories.",
      sortOrder: 8,
      searchQueries: ["stars:>50000"],
      matchTopics: ["awesome"],
      matchKeywords: [],
      minStars: 50000,
    },
  ];

  function createMockGitHubFetch(starOverrides: Record<string, number> = {}) {
    return async (input: string | URL | Request): Promise<Response> => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

      if (url.includes("/search/repositories")) {
        const parsed = new URL(url);
        const q = parsed.searchParams.get("q") ?? "";
        if (q.includes("topic:mcp")) {
          return jsonResponse({
            total_count: 2,
            items: [
              makeGitHubRepo({
                id: 101,
                name: "mcp-servers",
                stargazers_count: starOverrides["acme/mcp-servers"] ?? 4500,
                forks_count: 320,
                topics: ["mcp", "mcp-server"],
                owner: {
                  id: 5001,
                  login: "acme",
                  type: "Organization",
                  avatar_url: "https://avatars.githubusercontent.com/u/5001?v=4",
                  html_url: "https://github.com/acme",
                },
              }),
              makeGitHubRepo({
                id: 102,
                name: "mcp-cli",
                description: "MCP server CLI",
                language: "Rust",
                stargazers_count: starOverrides["acme/mcp-cli"] ?? 1800,
                forks_count: 110,
                topics: ["mcp", "cli"],
                owner: {
                  id: 5001,
                  login: "acme",
                  type: "Organization",
                  avatar_url: "https://avatars.githubusercontent.com/u/5001?v=4",
                  html_url: "https://github.com/acme",
                },
              }),
            ],
          });
        }
        if (q.includes("stars:>50000")) {
          return jsonResponse({
            total_count: 1,
            items: [
              makeGitHubRepo({
                id: 103,
                name: "legendary-framework",
                description: "A foundational framework",
                language: "C++",
                stargazers_count: starOverrides["titan/legendary-framework"] ?? 85000,
                forks_count: 9000,
                topics: ["framework"],
                owner: {
                  id: 5002,
                  login: "titan",
                  type: "User",
                  avatar_url: "https://avatars.githubusercontent.com/u/5002?v=4",
                  html_url: "https://github.com/titan",
                },
              }),
            ],
          });
        }
        return jsonResponse({ total_count: 0, items: [] });
      }

      if (url.includes("/search/users")) {
        return jsonResponse({
          total_count: 2,
          items: [
            {
              id: 5002,
              login: "titan",
              type: "User",
              avatar_url: "https://avatars.githubusercontent.com/u/5002?v=4",
              html_url: "https://github.com/titan",
            },
            {
              id: 5003,
              login: "solo-star",
              type: "User",
              avatar_url: "https://avatars.githubusercontent.com/u/5003?v=4",
              html_url: "https://github.com/solo-star",
            },
          ],
        });
      }

      if (url.endsWith("/users/acme")) {
        return jsonResponse(
          makeGitHubUser("acme", 5001, {
            name: "Acme Org",
            type: "Organization",
            followers: 2400,
          }),
        );
      }
      if (url.endsWith("/users/titan")) {
        return jsonResponse(
          makeGitHubUser("titan", 5002, {
            name: "Titan Dev",
            type: "User",
            followers: 55000,
          }),
        );
      }
      if (url.endsWith("/users/solo-star")) {
        return jsonResponse(
          makeGitHubUser("solo-star", 5003, {
            name: "Solo Star",
            type: "User",
            followers: 42000,
          }),
        );
      }

      return jsonResponse({ message: "Not Found" }, 404);
    };
  }

  it("falls back to repo owner metadata when /users/{handle} returns 404", async () => {
    const harness = createTestD1Harness();
    const db = createDb(harness.d1);

    const client = new GitHubClient({
      minSearchIntervalMs: 0,
      fetchImpl: async (input) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes("/search/repositories")) {
          return jsonResponse({
            total_count: 1,
            items: [
              makeGitHubRepo({
                id: 901,
                name: "mcp-ghost",
                stargazers_count: 500,
                owner: {
                  id: 9901,
                  login: "ghost-org",
                  type: "Organization",
                  avatar_url: "https://avatars.githubusercontent.com/u/9901?v=4",
                  html_url: "https://github.com/ghost-org",
                },
              }),
            ],
          });
        }
        if (url.includes("/search/users")) {
          return jsonResponse({ total_count: 0, items: [] });
        }
        return jsonResponse({ message: "Not Found" }, 404);
      },
    });

    const summary = await runSync({
      db,
      github: client,
      rules: [testRules[0]!],
      now: () => new Date("2026-12-06T02:00:00.000Z"),
    });

    expect(summary.status).toBe("succeeded");
    expect(summary.reposUpserted).toBe(1);
    expect(summary.profilesUpserted).toBe(1);

    const [ghostProfile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.handleLower, "ghost-org"));
    expect(ghostProfile?.trackedStarsSum).toBe(500);
    expect(ghostProfile?.trackedReposCount).toBe(1);
  });

  it("persists categories, profiles, repositories, snapshots, aggregates, and SyncRun idempotently", async () => {
    const harness = createTestD1Harness();
    const db = createDb(harness.d1);

    const clientDay1 = new GitHubClient({
      minSearchIntervalMs: 0,
      fetchImpl: createMockGitHubFetch(),
    });

    const summary1 = await runSync({
      db,
      github: clientDay1,
      rules: testRules,
      now: () => new Date("2026-12-06T02:00:00.000Z"),
      reposPerQuery: 10,
      topProfilesLimit: 10,
    });

    expect(summary1.status).toBe("succeeded");
    expect(summary1.reposUpserted).toBe(3);
    expect(summary1.profilesUpserted).toBe(3);
    expect(summary1.snapshotsWritten).toBe(3);
    expect(summary1.snapshotDate).toBe("2026-12-06");

    const storedCategories = await db.select().from(categories);
    expect(storedCategories.length).toBeGreaterThanOrEqual(2);

    const storedRepos = await db.select().from(repositories);
    expect(storedRepos).toHaveLength(3);

    const storedLinks = await db.select().from(repositoryCategories);
    expect(storedLinks).toHaveLength(3);

    const titanRepo = storedRepos.find((r) => r.fullName === "titan/legendary-framework");
    expect(titanRepo?.languageSlug).toBe("cpp");
    const titanCats = storedLinks.filter((l) => l.repositoryId === titanRepo?.id);
    expect(titanCats.map((c) => c.categorySlug)).toEqual(["all-time-classics"]);

    const acmeProfile = await db
      .select()
      .from(profiles)
      .where(eq(profiles.handleLower, "acme"));
    expect(acmeProfile[0]?.trackedStarsSum).toBe(4500 + 1800);
    expect(acmeProfile[0]?.trackedReposCount).toBe(2);

    const soloProfile = await db
      .select()
      .from(profiles)
      .where(eq(profiles.handleLower, "solo-star"));
    expect(soloProfile[0]?.trackedStarsSum).toBe(0);
    expect(soloProfile[0]?.trackedReposCount).toBe(0);
    expect(soloProfile[0]?.followers).toBe(42000);

    // Re-run on the SAME UTC date with updated star counts -> must NOT duplicate snapshots
    const clientDay1Retry = new GitHubClient({
      minSearchIntervalMs: 0,
      fetchImpl: createMockGitHubFetch({ "acme/mcp-servers": 4650 }),
    });

    const summary2 = await runSync({
      db,
      github: clientDay1Retry,
      rules: testRules,
      now: () => new Date("2026-12-06T14:00:00.000Z"),
      reposPerQuery: 10,
      topProfilesLimit: 10,
    });

    expect(summary2.status).toBe("succeeded");

    const snapshotsAfterRetry = await db.select().from(snapshots);
    expect(snapshotsAfterRetry).toHaveLength(3);

    const acmeProfileAfterRetry = await db
      .select()
      .from(profiles)
      .where(eq(profiles.handleLower, "acme"));
    expect(acmeProfileAfterRetry[0]?.trackedStarsSum).toBe(4650 + 1800);

    // Next UTC day adds new Snapshot rows
    const clientDay2 = new GitHubClient({
      minSearchIntervalMs: 0,
      fetchImpl: createMockGitHubFetch({ "acme/mcp-servers": 4900 }),
    });

    await runSync({
      db,
      github: clientDay2,
      rules: testRules,
      now: () => new Date("2026-12-07T02:00:00.000Z"),
      reposPerQuery: 10,
      topProfilesLimit: 10,
    });

    const snapshotsDay2 = await db.select().from(snapshots);
    expect(snapshotsDay2).toHaveLength(6);

    const runs = await db.select().from(syncRuns).orderBy(desc(syncRuns.id));
    expect(runs).toHaveLength(3);
    expect(runs.every((r) => r.status === "succeeded")).toBe(true);
  });

  it("records a failed SyncRun audit row when GitHub ingestion fails", async () => {
    const harness = createTestD1Harness();
    const db = createDb(harness.d1);

    const failingClient = new GitHubClient({
      minSearchIntervalMs: 0,
      maxRetries: 0,
      fetchImpl: async () => jsonResponse({ message: "Internal Server Error" }, 500),
    });

    await expect(
      runSync({
        db,
        github: failingClient,
        rules: testRules,
        now: () => new Date("2026-12-06T02:00:00.000Z"),
      }),
    ).rejects.toThrow();

    const [latestRun] = await db.select().from(syncRuns).orderBy(desc(syncRuns.id)).limit(1);
    expect(latestRun?.status).toBe("failed");
    expect(latestRun?.finishedAt).not.toBeNull();
    expect(latestRun?.errorMessage).toBeTruthy();
  });

  it("writes through Cloudflare D1 HTTP API adapter cleanly", async () => {
    const harness = createTestD1Harness();

    const remoteD1 = createRemoteD1Database({
      accountId: "acc-123",
      databaseId: "db-456",
      apiToken: "cf-token",
      fetchImpl: async (input, init) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        expect(url).toBe(
          "https://api.cloudflare.com/client/v4/accounts/acc-123/d1/database/db-456/query",
        );
        const headers = new Headers(init?.headers);
        expect(headers.get("Authorization")).toBe("Bearer cf-token");

        const body = JSON.parse(String(init?.body ?? "{}")) as {
          sql?: string;
          params?: unknown[];
          batch?: Array<{ sql: string; params?: unknown[] }>;
        };

        const queries = body.batch ?? (body.sql ? [{ sql: body.sql, params: body.params ?? [] }] : []);
        const results = [];
        for (const q of queries) {
          const stmt = harness.d1.prepare(q.sql);
          const bound = q.params && q.params.length > 0 ? stmt.bind(...q.params) : stmt;
          results.push(await bound.all());
        }

        return jsonResponse({
          success: true,
          errors: [],
          messages: [],
          result: results,
        });
      },
    });

    const db = createDb(remoteD1);
    const client = new GitHubClient({
      minSearchIntervalMs: 0,
      fetchImpl: createMockGitHubFetch(),
    });

    const summary = await runSync({
      db,
      github: client,
      rules: testRules,
      now: () => new Date("2026-12-06T02:00:00.000Z"),
      reposPerQuery: 10,
      topProfilesLimit: 10,
    });

    expect(summary.status).toBe("succeeded");
    expect(summary.reposUpserted).toBe(3);

    const rowCount = harness.sqlite
      .prepare("SELECT COUNT(*) as count FROM repositories")
      .get() as { count: number };
    expect(rowCount.count).toBe(3);
  });
});
