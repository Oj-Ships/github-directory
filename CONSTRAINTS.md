# Project Constraints

- **Type Safety:** `npx tsc --noEmit` must exit 0; zero `any`, `@ts-ignore`, `@ts-expect-error`, or `eslint-disable`.
- **Workers Free Plan Budget:** Read-only SSR routes must issue at most 3 D1 queries per request and perform zero GitHub API calls at request time.
- **No HTML Scraping:** All ingestion in `src/ingest/**` must use official GitHub REST or GraphQL APIs only.
- **Public Read-Only Surface:** Zero user accounts, cookies, sessions, or `localStorage` auth tokens; `Profile` handles are public GitHub identifiers only.
- **Idempotent Ingestion:** Daily `Snapshot` writes must enforce `UNIQUE(repository_id, snapshot_date)` so repeated `Sync Run` executions on the same UTC date never duplicate rows.
- **Parameterized Queries Only:** Use Drizzle query builders or bound parameters; never interpolate user search strings into raw SQL.
- **Tests:** Behavior tests via public module and query contracts using Vitest with an in-memory/local SQLite D1 harness; zero `.skip` or deleted assertions.
- **Verification Order (Cheapest First):** `npx tsc --noEmit` -> `npm run lint` -> `npm test` -> `npm run build`.
