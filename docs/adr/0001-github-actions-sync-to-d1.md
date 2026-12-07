# ADR 0001: Daily GitHub Actions Sync to Cloudflare D1

## Context
`gitpulse` targets `$0/month` hosting on Cloudflare Workers (`vinext` / Next.js App Router) with Cloudflare D1 (SQLite) and Drizzle ORM, serving SEO-indexed directory pages from a single daily update. Cloudflare Workers Free plan enforces a 10 ms CPU time cap and a 50-subrequest cap per invocation, including Cron Triggers.

## Decision
Run the daily `Sync Run` as a scheduled GitHub Actions workflow (`0 2 * * *`) executing a TypeScript ingestion script against the official GitHub API, then write batched upserts into Cloudflare D1 via Wrangler / D1 REST API. Keep the Cloudflare Worker strictly read-only for SSR/ISR page rendering.

## Alternatives Rejected
- **Cloudflare Worker Cron Trigger (Free Plan):** Hits the 50-subrequest and 10 ms CPU limits once ingestion paginates across 6-8 category queries and upserts hundreds of repositories and snapshots.
- **Cloudflare Workers Paid Plan ($5/mo):** Unlocks higher CPU and subrequest limits, but adds fixed monthly cost for a job that only runs once per day.
- **Next.js Static Export Rebuild:** Zero runtime DB, but build times grow linearly with repository/profile pages and block server-side filtering or future dynamic delta queries.

## Consequences
- Hosting and daily ingestion remain `$0/month` within Cloudflare Free and GitHub Actions Free quotas.
- Ingestion scripts must be idempotent per day (`UNIQUE(repo_id, snapshot_date)`) so retries never duplicate snapshots.
- Cloudflare Worker routes perform only lightweight D1 reads (1-3 queries per page render) and never call the GitHub API at request time.
