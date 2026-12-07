export type VelocityWindow = "all-time" | "1d" | "7d" | "30d" | "365d";

export type AccountType = "User" | "Organization";

export type SyncStatus = "running" | "succeeded" | "failed";

export interface Repository {
  id: number;
  githubId: number;
  ownerHandle: string;
  name: string;
  fullName: string;
  htmlUrl: string;
  homepageUrl: string | null;
  description: string | null;
  primaryLanguage: string | null;
  languageSlug: string | null;
  licenseSpdx: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  isArchived: boolean;
  githubCreatedAt: string;
  githubPushedAt: string;
  updatedAt: string;
  categories?: Category[];
}

export interface Profile {
  id: number;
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
  trackedStarsSum: number;
  trackedReposCount: number;
  htmlUrl: string;
  updatedAt: string;
}

export interface Snapshot {
  id: number;
  repositoryId: number;
  snapshotDate: string;
  stars: number;
  forks: number;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface TaxonomyRule {
  categorySlug: string;
  name: string;
  description: string;
  sortOrder: number;
  searchQueries: string[];
  matchTopics: string[];
  matchKeywords: string[];
  minStars: number;
}

export interface SyncRun {
  id: number;
  startedAt: string;
  finishedAt: string | null;
  status: SyncStatus;
  reposUpserted: number;
  profilesUpserted: number;
  snapshotsWritten: number;
  errorMessage: string | null;
}

export interface LeaderboardQuery {
  category?: string;
  language?: string;
  window?: VelocityWindow;
  page?: number;
  pageSize?: number;
}

export interface LanguageFacet {
  name: string;
  slug: string;
  repoCount: number;
}

export interface LeaderboardResult {
  items: Repository[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}
