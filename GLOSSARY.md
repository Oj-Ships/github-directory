# Domain Glossary

Canonical ubiquitous language for `gitpulse`. Use these exact terms across code, tests, UI copy, and specs.

- **Repository**: A public GitHub project tracked in `gitpulse` with its canonical URL, short description, star and fork counts, primary language, license, and topic tags. **Avoid:** *project, package, codebase, listing*.
- **Snapshot**: A daily point-in-time recording of a repository's star and fork counts used to derive future growth deltas. **Avoid:** *metric-log, history-row, tick, sample*.
- **Velocity Window**: A ranking horizon (`all-time`, and future `1d`, `7d`, `30d`, `365d`) over which repository popularity or star growth is evaluated. **Avoid:** *timeframe, period, range, bucket*.
- **Category**: A curated directory grouping (such as AI Skills, AI Agents, Developer Tools, or Open Source Apps) assigned deterministically via taxonomy rules. **Avoid:** *tag-group, vertical, track, niche*.
- **Profile**: A public GitHub developer or organization entry ranked by aggregated stars across tracked repositories or GitHub followers, identified by its public handle with zero user authentication. **Avoid:** *login, user-account, member, author-card*.
- **Taxonomy Rule**: A deterministic configuration pairing GitHub Search queries, topic slugs, and keyword patterns to assign repositories into categories. **Avoid:** *classifier, prompt, filter-preset, labeler*.
- **Sync Run**: A scheduled daily ingestion execution that fetches public metadata from the official GitHub API and persists repository updates and daily snapshots. **Avoid:** *scrape, crawl, webhook-job, import*.
