import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable(
  "profiles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    githubId: integer("github_id").notNull(),
    handle: text("handle").notNull(),
    handleLower: text("handle_lower").notNull(),
    displayName: text("display_name"),
    accountType: text("account_type", { enum: ["User", "Organization"] }).notNull(),
    avatarUrl: text("avatar_url"),
    bio: text("bio"),
    company: text("company"),
    location: text("location"),
    followers: integer("followers").notNull().default(0),
    publicRepos: integer("public_repos").notNull().default(0),
    trackedStarsSum: integer("tracked_stars_sum").notNull().default(0),
    trackedReposCount: integer("tracked_repos_count").notNull().default(0),
    htmlUrl: text("html_url").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("profiles_github_id_uidx").on(table.githubId),
    uniqueIndex("profiles_handle_lower_uidx").on(table.handleLower),
    index("profiles_tracked_stars_idx").on(table.trackedStarsSum),
    index("profiles_followers_idx").on(table.followers),
  ],
);

export const repositories = sqliteTable(
  "repositories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    githubId: integer("github_id").notNull(),
    ownerHandle: text("owner_handle").notNull(),
    name: text("name").notNull(),
    fullName: text("full_name").notNull(),
    fullNameLower: text("full_name_lower").notNull(),
    htmlUrl: text("html_url").notNull(),
    homepageUrl: text("homepage_url"),
    description: text("description"),
    primaryLanguage: text("primary_language"),
    languageSlug: text("language_slug"),
    licenseSpdx: text("license_spdx"),
    topicsJson: text("topics_json").notNull().default("[]"),
    stars: integer("stars").notNull().default(0),
    forks: integer("forks").notNull().default(0),
    openIssues: integer("open_issues").notNull().default(0),
    isArchived: integer("is_archived", { mode: "boolean" }).notNull().default(false),
    githubCreatedAt: text("github_created_at").notNull(),
    githubPushedAt: text("github_pushed_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("repositories_github_id_uidx").on(table.githubId),
    uniqueIndex("repositories_full_name_lower_uidx").on(table.fullNameLower),
    index("repositories_stars_idx").on(table.stars),
    index("repositories_language_slug_idx").on(table.languageSlug),
    index("repositories_owner_handle_idx").on(table.ownerHandle),
  ],
);

export const categories = sqliteTable("categories", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const repositoryCategories = sqliteTable(
  "repository_categories",
  {
    repositoryId: integer("repository_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    categorySlug: text("category_slug")
      .notNull()
      .references(() => categories.slug, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.repositoryId, table.categorySlug] }),
    index("repo_categories_slug_idx").on(table.categorySlug),
  ],
);

export const snapshots = sqliteTable(
  "snapshots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    repositoryId: integer("repository_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    snapshotDate: text("snapshot_date").notNull(),
    stars: integer("stars").notNull(),
    forks: integer("forks").notNull(),
  },
  (table) => [
    uniqueIndex("snapshots_repo_date_uidx").on(table.repositoryId, table.snapshotDate),
    index("snapshots_date_idx").on(table.snapshotDate),
  ],
);

export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
  status: text("status", { enum: ["running", "succeeded", "failed"] }).notNull(),
  reposUpserted: integer("repos_upserted").notNull().default(0),
  profilesUpserted: integer("profiles_upserted").notNull().default(0),
  snapshotsWritten: integer("snapshots_written").notNull().default(0),
  errorMessage: text("error_message"),
});
