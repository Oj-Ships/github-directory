CREATE TABLE `categories` (
	`slug` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`github_id` integer NOT NULL,
	`handle` text NOT NULL,
	`handle_lower` text NOT NULL,
	`display_name` text,
	`account_type` text NOT NULL,
	`avatar_url` text,
	`bio` text,
	`company` text,
	`location` text,
	`followers` integer DEFAULT 0 NOT NULL,
	`public_repos` integer DEFAULT 0 NOT NULL,
	`tracked_stars_sum` integer DEFAULT 0 NOT NULL,
	`tracked_repos_count` integer DEFAULT 0 NOT NULL,
	`html_url` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_github_id_uidx` ON `profiles` (`github_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_handle_lower_uidx` ON `profiles` (`handle_lower`);--> statement-breakpoint
CREATE INDEX `profiles_tracked_stars_idx` ON `profiles` (`tracked_stars_sum`);--> statement-breakpoint
CREATE INDEX `profiles_followers_idx` ON `profiles` (`followers`);--> statement-breakpoint
CREATE TABLE `repositories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`github_id` integer NOT NULL,
	`owner_handle` text NOT NULL,
	`name` text NOT NULL,
	`full_name` text NOT NULL,
	`full_name_lower` text NOT NULL,
	`html_url` text NOT NULL,
	`homepage_url` text,
	`description` text,
	`primary_language` text,
	`language_slug` text,
	`license_spdx` text,
	`topics_json` text DEFAULT '[]' NOT NULL,
	`stars` integer DEFAULT 0 NOT NULL,
	`forks` integer DEFAULT 0 NOT NULL,
	`open_issues` integer DEFAULT 0 NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`github_created_at` text NOT NULL,
	`github_pushed_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `repositories_github_id_uidx` ON `repositories` (`github_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `repositories_full_name_lower_uidx` ON `repositories` (`full_name_lower`);--> statement-breakpoint
CREATE INDEX `repositories_stars_idx` ON `repositories` (`stars`);--> statement-breakpoint
CREATE INDEX `repositories_language_slug_idx` ON `repositories` (`language_slug`);--> statement-breakpoint
CREATE INDEX `repositories_owner_handle_idx` ON `repositories` (`owner_handle`);--> statement-breakpoint
CREATE TABLE `repository_categories` (
	`repository_id` integer NOT NULL,
	`category_slug` text NOT NULL,
	PRIMARY KEY(`repository_id`, `category_slug`),
	FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_slug`) REFERENCES `categories`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `repo_categories_slug_idx` ON `repository_categories` (`category_slug`);--> statement-breakpoint
CREATE TABLE `snapshots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`repository_id` integer NOT NULL,
	`snapshot_date` text NOT NULL,
	`stars` integer NOT NULL,
	`forks` integer NOT NULL,
	FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `snapshots_repo_date_uidx` ON `snapshots` (`repository_id`,`snapshot_date`);--> statement-breakpoint
CREATE INDEX `snapshots_date_idx` ON `snapshots` (`snapshot_date`);--> statement-breakpoint
CREATE TABLE `sync_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text,
	`status` text NOT NULL,
	`repos_upserted` integer DEFAULT 0 NOT NULL,
	`profiles_upserted` integer DEFAULT 0 NOT NULL,
	`snapshots_written` integer DEFAULT 0 NOT NULL,
	`error_message` text
);
