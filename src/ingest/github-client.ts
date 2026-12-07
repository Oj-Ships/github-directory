import { z } from "zod";
import type { AccountType } from "@/src/domain/types";

const AccountTypeSchema = z.enum(["User", "Organization"]).catch("User");
const HttpUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === "https:" || protocol === "http:";
    } catch {
      return false;
    }
  }, "Expected http or https URL");

const GitHubOwnerSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1),
  type: AccountTypeSchema,
  avatar_url: z.string().nullable().optional(),
  html_url: HttpUrlSchema,
});

const GitHubLicenseSchema = z
  .object({
    spdx_id: z.string().nullable().optional(),
  })
  .nullable()
  .optional();

const GitHubRepoItemSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  full_name: z.string().min(1),
  html_url: HttpUrlSchema,
  homepage: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  language: z.string().nullable().optional(),
  license: GitHubLicenseSchema,
  topics: z.array(z.string()).optional().default([]),
  stargazers_count: z.number().int().nonnegative(),
  forks_count: z.number().int().nonnegative(),
  open_issues_count: z.number().int().nonnegative().optional().default(0),
  archived: z.boolean().optional().default(false),
  created_at: z.string().min(1),
  pushed_at: z.string().min(1),
  owner: GitHubOwnerSchema,
});

const GitHubSearchReposResponseSchema = z.object({
  total_count: z.number().int().nonnegative(),
  items: z.array(GitHubRepoItemSchema),
});

const GitHubUserSearchItemSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1),
  type: AccountTypeSchema,
  avatar_url: z.string().nullable().optional(),
  html_url: HttpUrlSchema,
});

const GitHubSearchUsersResponseSchema = z.object({
  total_count: z.number().int().nonnegative(),
  items: z.array(GitHubUserSearchItemSchema),
});

const GitHubUserProfileSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1),
  name: z.string().nullable().optional(),
  type: AccountTypeSchema,
  avatar_url: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  company: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  followers: z.number().int().nonnegative().optional().default(0),
  public_repos: z.number().int().nonnegative().optional().default(0),
  html_url: HttpUrlSchema,
});

export interface GitHubRepoRecord {
  githubId: number;
  ownerHandle: string;
  ownerGithubId: number;
  ownerAccountType: AccountType;
  ownerAvatarUrl: string | null;
  ownerHtmlUrl: string;
  name: string;
  fullName: string;
  htmlUrl: string;
  homepageUrl: string | null;
  description: string | null;
  primaryLanguage: string | null;
  licenseSpdx: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  isArchived: boolean;
  githubCreatedAt: string;
  githubPushedAt: string;
}

export interface GitHubProfileRecord {
  githubId: number;
  handle: string;
  displayName: string | null;
  accountType: AccountType;
  avatarUrl: string | null;
  bio: string | null;
  company: string | null;
  location: string | null;
  followers: number;
  publicRepos: number;
  htmlUrl: string;
}

export interface GitHubUserSummary {
  githubId: number;
  handle: string;
  accountType: AccountType;
  avatarUrl: string | null;
  htmlUrl: string;
}

export class GitHubApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
  }
}

export class GitHubRateLimitError extends GitHubApiError {
  constructor(message: string, status: number) {
    super(message, status);
    this.name = "GitHubRateLimitError";
  }
}

export interface GitHubClientOptions {
  token?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  minSearchIntervalMs?: number;
  maxRetries?: number;
  maxRetryDelayMs?: number;
  baseBackoffMs?: number;
}

type RateLimitBucket = "search" | "core";

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeLicenseSpdx(
  license: { spdx_id?: string | null } | null | undefined,
): string | null {
  const spdx = normalizeOptionalString(license?.spdx_id);
  if (!spdx || spdx === "NOASSERTION") {
    return null;
  }
  return spdx;
}

function parseNonNegativeIntHeader(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.floor(parsed);
}

export class GitHubClient {
  private readonly token?: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private readonly minSearchIntervalMs: number;
  private readonly maxRetries: number;
  private readonly maxRetryDelayMs: number;
  private readonly baseBackoffMs: number;

  private lastSearchRequestAt: number | null = null;
  private readonly bucketNextAllowedAt: Record<RateLimitBucket, number> = {
    search: 0,
    core: 0,
  };

  constructor(options: GitHubClientOptions = {}) {
    this.token = normalizeOptionalString(options.token) ?? undefined;
    this.baseUrl = (options.baseUrl ?? "https://api.github.com").replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.sleep = options.sleep ?? defaultSleep;
    this.now = options.now ?? (() => Date.now());
    this.minSearchIntervalMs = options.minSearchIntervalMs ?? 2400;
    this.maxRetries = options.maxRetries ?? 3;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 65_000;
    this.baseBackoffMs = options.baseBackoffMs ?? 1000;
  }

  private async paceBucket(bucket: RateLimitBucket): Promise<void> {
    const nextAllowed = this.bucketNextAllowedAt[bucket];
    const currentNow = this.now();
    if (nextAllowed > currentNow) {
      await this.sleep(Math.min(nextAllowed - currentNow, this.maxRetryDelayMs));
    }

    if (bucket === "search" && this.minSearchIntervalMs > 0 && this.lastSearchRequestAt !== null) {
      const elapsed = this.now() - this.lastSearchRequestAt;
      if (elapsed < this.minSearchIntervalMs) {
        await this.sleep(this.minSearchIntervalMs - elapsed);
      }
    }
  }

  private recordRateLimitWindow(bucket: RateLimitBucket, headers: Headers): void {
    const remaining = parseNonNegativeIntHeader(headers, "X-RateLimit-Remaining");
    const resetEpochSec = parseNonNegativeIntHeader(headers, "X-RateLimit-Reset");
    if (remaining === 0 && resetEpochSec !== null) {
      const resetAtMs = resetEpochSec * 1000;
      const cappedTarget = Math.min(resetAtMs, this.now() + this.maxRetryDelayMs);
      if (cappedTarget > this.bucketNextAllowedAt[bucket]) {
        this.bucketNextAllowedAt[bucket] = cappedTarget;
      }
    }
  }

  private computeRetryDelayMs(headers: Headers, attempt: number): number {
    const retryAfterSec = parseNonNegativeIntHeader(headers, "Retry-After");
    if (retryAfterSec !== null && retryAfterSec > 0) {
      return Math.min(retryAfterSec * 1000, this.maxRetryDelayMs);
    }

    const remaining = parseNonNegativeIntHeader(headers, "X-RateLimit-Remaining");
    const resetEpochSec = parseNonNegativeIntHeader(headers, "X-RateLimit-Reset");
    if (remaining === 0 && resetEpochSec !== null) {
      const deltaMs = resetEpochSec * 1000 - this.now();
      if (deltaMs > 0) {
        return Math.min(deltaMs, this.maxRetryDelayMs);
      }
    }

    const expBackoff = this.baseBackoffMs * Math.pow(2, attempt);
    return Math.min(expBackoff, this.maxRetryDelayMs);
  }

  private async requestJson<T>(
    path: string,
    bucket: RateLimitBucket,
    schema: z.ZodType<T>,
    allowNotFound = false,
  ): Promise<T | null> {
    const url = `${this.baseUrl}${path}`;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      await this.paceBucket(bucket);
      if (bucket === "search") {
        this.lastSearchRequestAt = this.now();
      }

      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "gitpulse-sync",
      };
      if (this.token) {
        headers.Authorization = `Bearer ${this.token}`;
      }

      const response = await this.fetchImpl(url, { headers });
      this.recordRateLimitWindow(bucket, response.headers);

      if (allowNotFound && response.status === 404) {
        return null;
      }

      if (response.status === 403 || response.status === 429) {
        const message = await this.safeReadErrorMessage(response);
        if (attempt >= this.maxRetries) {
          throw new GitHubRateLimitError(
            `GitHub rate limit exceeded (${response.status}) on ${path}: ${message}`,
            response.status,
          );
        }
        const delayMs = this.computeRetryDelayMs(response.headers, attempt);
        await this.sleep(delayMs);
        continue;
      }

      if (response.status >= 500 && response.status < 600) {
        const message = await this.safeReadErrorMessage(response);
        if (attempt >= this.maxRetries) {
          throw new GitHubApiError(
            `GitHub server error (${response.status}) on ${path}: ${message}`,
            response.status,
          );
        }
        const delayMs = Math.min(this.baseBackoffMs * Math.pow(2, attempt), this.maxRetryDelayMs);
        await this.sleep(delayMs);
        continue;
      }

      if (!response.ok) {
        const message = await this.safeReadErrorMessage(response);
        throw new GitHubApiError(
          `GitHub API error (${response.status}) on ${path}: ${message}`,
          response.status,
        );
      }

      const payload: unknown = await response.json();
      return schema.parse(payload);
    }

    throw new GitHubApiError(`GitHub API request exhausted retries for ${path}`, 500);
  }

  private async safeReadErrorMessage(response: Response): Promise<string> {
    try {
      const text = await response.text();
      return text.slice(0, 300);
    } catch {
      return response.statusText || "unknown error";
    }
  }

  private buildSearchPath(
    endpoint: string,
    query: string,
    defaults: { perPage: number; sort: string },
    options: { perPage?: number; page?: number; sort?: string; order?: "desc" | "asc" },
  ): string {
    const perPage = Math.min(100, Math.max(1, options.perPage ?? defaults.perPage));
    const page = Math.max(1, options.page ?? 1);
    const params = new URLSearchParams({
      q: query,
      sort: options.sort ?? defaults.sort,
      order: options.order ?? "desc",
      per_page: String(perPage),
      page: String(page),
    });
    return `${endpoint}?${params.toString()}`;
  }

  async searchRepositories(
    query: string,
    options: {
      perPage?: number;
      page?: number;
      sort?: "stars" | "forks" | "updated";
      order?: "desc" | "asc";
    } = {},
  ): Promise<GitHubRepoRecord[]> {
    const path = this.buildSearchPath(
      "/search/repositories",
      query,
      { perPage: 50, sort: "stars" },
      options,
    );
    const data = await this.requestJson(path, "search", GitHubSearchReposResponseSchema);

    if (!data) return [];

    return data.items.map((item) => ({
      githubId: item.id,
      ownerHandle: item.owner.login,
      ownerGithubId: item.owner.id,
      ownerAccountType: item.owner.type,
      ownerAvatarUrl: normalizeOptionalString(item.owner.avatar_url),
      ownerHtmlUrl: item.owner.html_url,
      name: item.name,
      fullName: item.full_name,
      htmlUrl: item.html_url,
      homepageUrl: normalizeOptionalString(item.homepage),
      description: normalizeOptionalString(item.description),
      primaryLanguage: normalizeOptionalString(item.language),
      licenseSpdx: normalizeLicenseSpdx(item.license),
      topics: item.topics.map((topic) => topic.trim()).filter(Boolean),
      stars: item.stargazers_count,
      forks: item.forks_count,
      openIssues: item.open_issues_count,
      isArchived: item.archived,
      githubCreatedAt: item.created_at,
      githubPushedAt: item.pushed_at,
    }));
  }

  async searchUsers(
    query: string,
    options: {
      perPage?: number;
      page?: number;
      sort?: "followers" | "repositories" | "joined";
      order?: "desc" | "asc";
    } = {},
  ): Promise<GitHubUserSummary[]> {
    const path = this.buildSearchPath(
      "/search/users",
      query,
      { perPage: 100, sort: "followers" },
      options,
    );
    const data = await this.requestJson(path, "search", GitHubSearchUsersResponseSchema);

    if (!data) return [];

    return data.items.map((item) => ({
      githubId: item.id,
      handle: item.login,
      accountType: item.type,
      avatarUrl: normalizeOptionalString(item.avatar_url),
      htmlUrl: item.html_url,
    }));
  }

  async getUserProfile(handle: string): Promise<GitHubProfileRecord | null> {
    const trimmed = handle.trim();
    if (!trimmed || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(trimmed)) return null;

    const data = await this.requestJson(
      `/users/${encodeURIComponent(trimmed)}`,
      "core",
      GitHubUserProfileSchema,
      true,
    );

    if (!data) return null;

    return {
      githubId: data.id,
      handle: data.login,
      displayName: normalizeOptionalString(data.name),
      accountType: data.type,
      avatarUrl: normalizeOptionalString(data.avatar_url),
      bio: normalizeOptionalString(data.bio),
      company: normalizeOptionalString(data.company),
      location: normalizeOptionalString(data.location),
      followers: data.followers,
      publicRepos: data.public_repos,
      htmlUrl: data.html_url,
    };
  }

  async enrichProfiles(handles: readonly string[]): Promise<GitHubProfileRecord[]> {
    const seen = new Set<string>();
    const profiles: GitHubProfileRecord[] = [];

    for (const rawHandle of handles) {
      const handle = rawHandle.trim();
      const lower = handle.toLowerCase();
      if (!handle || seen.has(lower)) {
        continue;
      }
      seen.add(lower);

      const profile = await this.getUserProfile(handle);
      if (profile) {
        profiles.push(profile);
      }
    }

    return profiles;
  }

  async fetchTopFollowedProfiles(
    options: {
      query?: string;
      limit?: number;
      perPage?: number;
    } = {},
  ): Promise<GitHubProfileRecord[]> {
    const query = options.query ?? "followers:>1000";
    const limit = Math.max(1, options.limit ?? 200);
    const perPage = Math.min(100, Math.max(1, options.perPage ?? 100));

    const discoveredHandles: string[] = [];
    const totalPages = Math.ceil(limit / perPage);

    for (let page = 1; page <= totalPages; page += 1) {
      const items = await this.searchUsers(query, {
        perPage,
        page,
        sort: "followers",
        order: "desc",
      });
      for (const item of items) {
        discoveredHandles.push(item.handle);
        if (discoveredHandles.length >= limit) {
          break;
        }
      }
      if (items.length < perPage || discoveredHandles.length >= limit) {
        break;
      }
    }

    return this.enrichProfiles(discoveredHandles.slice(0, limit));
  }
}
