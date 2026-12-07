# GitPulse v1 Specification

## Goal & Non-Goals
- **Goal:** Build `gitpulse`, an SEO-first public GitHub directory on Cloudflare Workers (`vinext` + Cloudflare D1 + Drizzle ORM) displaying all-time most starred `Repository` rankings, curated `Category` leaderboards (AI Skills, AI Agents, Developer Tools, Open Source Apps, etc.), and public `Profile` leaderboards, updated once daily via a GitHub Actions `Sync Run` while recording daily `Snapshot` rows for future `1d / 7d / 30d / 365d` `Velocity Window` calculations.
- **Non-Goals:** No HTML scraping of `github.com/trending`, no user login/authentication, no user-submitted repositories, no LLM summarization in v1, no full README mirroring, and no live `1d / 7d / 30d / 365d` trending UI tabs until multi-day `Snapshot` history accrues.

## Contracts & Edge Cases
- **Canonical Entities (per [GLOSSARY.md](file:///Users/oj/Projects/SAAS/gitpulse/GLOSSARY.md)):**
  - `VelocityWindow`: `'all-time'` in v1 (schema & query interfaces accept `'all-time' | '1d' | '7d' | '30d' | '365d'`).
  - `Repository`: `{ id: number; githubId: number; ownerHandle: string; name: string; fullName: string; htmlUrl: string; homepageUrl: string | null; description: string | null; primaryLanguage: string | null; licenseSpdx: string | null; topics: string[]; stars: number; forks: number; openIssues: number; isArchived: boolean; githubCreatedAt: string; githubPushedAt: string; updatedAt: string }`.
  - `Profile`: `{ id: number; githubId: number; handle: string; displayName: string | null; accountType: 'User' | 'Organization'; avatarUrl: string | null; bio: string | null; company: string | null; location: string | null; followers: number; publicRepos: number; trackedStarsSum: number; trackedReposCount: number; htmlUrl: string; updatedAt: string }`.
  - `Snapshot`: `{ id: number; repositoryId: number; snapshotDate: string; stars: number; forks: number }` with `UNIQUE(repository_id, snapshot_date)`.
  - `Category`: `{ slug: string; name: string; description: string; sortOrder: number }` mapped via `TaxonomyRule` (`{ categorySlug: string; searchQueries: string[]; matchTopics: string[]; matchKeywords: string[]; minStars: number }`).
  - `SyncRun`: `{ id: number; startedAt: string; finishedAt: string | null; status: 'running' | 'succeeded' | 'failed'; reposUpserted: number; profilesUpserted: number; snapshotsWritten: number; errorMessage: string | null }`.
- **Failure Modes & Trust Boundaries:**
  - **GitHub Rate Limits (`403` / `429`):** Ingestion client must inspect `X-RateLimit-Remaining` and `X-RateLimit-Reset`, throttle Search requests (`<= 25/min`), and pause/retry with bounded backoff before failing the `Sync Run`.
  - **Partial Sync Failure:** Upserts and `Snapshot` writes batch idempotently per page/chunk; a failed `Sync Run` records `status = 'failed'` without corrupting existing committed rows.
  - **Missing Metadata:** Null `description`, `licenseSpdx`, `primaryLanguage`, or `avatarUrl` must render clean defaults without crashing SSR or `JSON-LD` serialization.
  - **Unknown Route Slugs & Search Bounds:** Unknown `/category/[slug]`, `/language/[slug]`, `/repo/[owner]/[name]`, or `/profile/[handle]` return HTTP `404` (`notFound()`). `/search` clamps query length (`<= 100` chars) and page size (`<= 50`) using parameterized SQL.
  - **JSON-LD & XSS Safety:** Untrusted GitHub strings (`description`, `bio`, `displayName`) must be serialized safely inside `<script type="application/ld+json">` (escaping `<` as `\u003c`).

## Three-Tier Boundaries
- **Always:** Enforce strict TypeScript (`tsc --noEmit`), validate GitHub API responses with Zod at the ingestion boundary, run `Sync Run` idempotently per UTC day, keep Worker routes read-only (`<= 3` D1 queries/request), and verify every slice with Vitest behavior tests.
- **Ask First:** Adding npm dependencies beyond baseline (`vinext`, `next`, `react`, `react-dom`, `drizzle-orm`, `drizzle-kit`, `zod`, `lucide-react`, `tailwindcss`, `vitest`, `@cloudflare/workers-types`, `wrangler`), altering D1 table schemas after Slice 1, adding LLM classification, or changing GitHub Actions secrets/permissions.
- **Never:** Scrape `github.com` HTML, store user accounts/cookies, commit `.env` or GitHub PATs, bypass TypeScript/ESLint rules (`any`, `@ts-ignore`, `eslint-disable`), or skip/relax failing tests.

## Acceptance Criteria
1. Daily `Sync Run` script fetches ~500-1,500 top starred `Repository` records across 6-8 `Category` rules plus ~200 `Profile` records from official GitHub APIs and persists them idempotently into D1 along with today's `Snapshot`.
2. SSR routes (`/`, `/category/[slug]`, `/language/[slug]`, `/repo/[owner]/[name]`, `/profiles`, `/profile/[handle]`, `/search`) render complete HTML with unique `<title>`, `<meta name="description">`, canonical URL, OpenGraph tags, and valid `JSON-LD`.
3. `/sitemap.xml` (and segmented sitemaps via `generateSitemaps`) and `/robots.txt` list all canonical pages dynamically from D1.
4. `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` all pass with exit code 0 after the final edit.

## Vertical Slices (Disjoint File Ownership)

1. **Slice 1 (App Foundation, D1 Schema & Home Leaderboard Tracer Bullet):**
   - **Owns:** `package.json`, `tsconfig.json`, `wrangler.jsonc`, `drizzle.config.ts`, `vitest.config.ts`, `eslint.config.mjs`, `vite.config.ts`, `drizzle/migrations/**`, `src/domain/types.ts`, `src/domain/taxonomy.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/db/queries.ts`, `src/db/seed.ts`, `src/db/__tests__/queries.test.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/components/Header.tsx`, `src/components/RepoCard.tsx`, `src/components/LeaderboardFilters.tsx`.
   - **Delivers:** Bootstrapped `vinext` + D1 + Drizzle project, D1 migrations, 8 curated `Taxonomy Rule` categories, local SQLite seed harness, and `/` all-time most starred `Repository` leaderboard with category/language filtering and pagination.
   - **Verify:** `npx tsc --noEmit && npm run lint && npm test && npm run build`

2. **Slice 2 (Daily GitHub API `Sync Run` & D1 Batch Ingestion):**
   - **Owns:** `src/ingest/github-client.ts`, `src/ingest/classifier.ts`, `src/ingest/d1-writer.ts`, `src/ingest/sync.ts`, `src/ingest/__tests__/classifier.test.ts`, `src/ingest/__tests__/sync.test.ts`, `.github/workflows/daily-sync.yml`.
   - **Delivers:** Zod-validated GitHub REST/GraphQL client with Search rate-limit handling, deterministic `Taxonomy Rule` matcher, idempotent D1 batch SQL generator/runner (local & remote via `wrangler d1 execute`), `SyncRun` audit logging, and scheduled GitHub Actions workflow (`0 2 * * *`).
   - **Verify:** `npx tsc --noEmit && npm run lint && npm test -- src/ingest`

3. **Slice 3 (Category, Language & Repository SEO Detail Pages):**
   - **Owns:** `src/lib/seo.ts`, `src/lib/__tests__/seo.test.ts`, `src/components/BreadcrumbJsonLd.tsx`, `src/components/SnapshotTrendNotice.tsx`, `src/app/category/[slug]/page.tsx`, `src/app/language/[slug]/page.tsx`, `src/app/repo/[owner]/[name]/page.tsx`.
   - **Delivers:** Dedicated SSR SEO pages for categories, languages, and individual `Repository` pages with `generateMetadata`, safe `JSON-LD` (`SoftwareApplication` + `BreadcrumbList`), `Snapshot` history list, related repositories in the same `Category`, and clean 404 handling.
   - **Verify:** `npx tsc --noEmit && npm run lint && npm test -- src/lib && npm run build`

4. **Slice 4 (`Profile` Leaderboards & Public Profile Pages):**
   - **Owns:** `src/db/profile-queries.ts`, `src/db/__tests__/profile-queries.test.ts`, `src/components/ProfileCard.tsx`, `src/app/profiles/page.tsx`, `src/app/profile/[handle]/page.tsx`.
   - **Delivers:** `/profiles` leaderboard (switchable between Top Creators/Orgs aggregated by tracked stars and Most-Followed GitHub `Profile` entries) and `/profile/[handle]` public detail pages with `JSON-LD` (`Person` / `Organization`) and authored tracked repositories.
   - **Verify:** `npx tsc --noEmit && npm run lint && npm test -- src/db/__tests__/profile-queries.test.ts && npm run build`

5. **Slice 5 (Dynamic Sitemaps, Robots, Search & End-to-End SEO Verification):**
   - **Owns:** `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/search/page.tsx`, `src/components/SearchBar.tsx`, `src/app/__tests__/seo-routes.test.ts`.
   - **Delivers:** Dynamic `sitemap.xml` (`generateSitemaps` segmented by type), `robots.txt`, `/search` parameterized D1 search page, and automated verification of metadata, canonical URLs, XSS-safe `JSON-LD`, and `<= 3` D1 queries per request.
   - **Verify:** `npx tsc --noEmit && npm run lint && npm test && npm run build`
