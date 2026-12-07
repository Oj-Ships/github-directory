# ADR 0002: Official GitHub API Sourcing with Daily Snapshots

## Context
GitHub provides no official REST or GraphQL endpoint for `github.com/trending`, and its HTML trending page omits a `yearly` view and custom categories such as AI skills or developer tools. `gitpulse` needs reliable daily automation, category leaderboards, and creator profiles in v1, with a clean path to `1d / 7d / 30d / 365d` trending windows later.

## Decision
Source all v1 repository and profile metadata exclusively from official GitHub REST/GraphQL APIs (all-time most starred, category search queries, and top developer profiles), categorize via deterministic `Taxonomy Rule` mappings (zero LLM cost), and record a daily `Snapshot` per tracked repository from day 1. Defer `1d / 7d / 30d / 365d` star-delta views until snapshot history accumulates.

## Alternatives Rejected
- **HTML Scraping `github.com/trending`:** Matches GitHub's native daily/weekly/monthly list, but breaks on markup changes, lacks yearly trending or custom categories, and risks IP blocking.
- **GH Archive / BigQuery Event Ingestion:** Provides exact historical star timestamps immediately, but introduces multi-gigabyte event ETL and external query costs.
- **LLM Classification on Ingest:** Improves fuzzy categorization, but adds per-repo API costs and non-deterministic category assignments.

## Consequences
- Zero brittle HTML scraping; ingestion relies strictly on authenticated GitHub API rate limits (30 Search req/min, 5,000 GraphQL pts/hr).
- Future `1d / 7d / 30d / 365d` velocity rankings will be pure SQL queries over `Snapshot` history with no schema migration or scraper rewrite.
- Category coverage depends on curated `Taxonomy Rule` queries and topic/keyword matching, which must be maintained in versioned config.
