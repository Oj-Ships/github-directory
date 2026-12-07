import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

function toSqlParams(values: unknown[]): SQLInputValue[] {
  return values.map((value) => {
    if (value === undefined) return null;
    if (typeof value === "boolean") return value ? 1 : 0;
    return value as SQLInputValue;
  });
}

function makeMeta(changes = 0, lastRowId = 0) {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: changes,
    last_row_id: lastRowId,
    changed_db: changes > 0,
    changes,
  };
}

class MemoryD1Statement {
  private readonly sqlite: DatabaseSync;
  private readonly query: string;
  private readonly params: SQLInputValue[];
  private readonly onQuery?: () => void;

  constructor(
    sqlite: DatabaseSync,
    query: string,
    params: SQLInputValue[] = [],
    onQuery?: () => void,
  ) {
    this.sqlite = sqlite;
    this.query = query;
    this.params = params;
    this.onQuery = onQuery;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new MemoryD1Statement(
      this.sqlite,
      this.query,
      toSqlParams(values),
      this.onQuery,
    ) as unknown as D1PreparedStatement;
  }

  async first<T = unknown>(colName?: string): Promise<T | null> {
    this.onQuery?.();
    const stmt = this.sqlite.prepare(this.query);
    const row = stmt.get(...this.params) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (colName !== undefined) {
      return (row[colName] as T | undefined) ?? null;
    }
    return { ...row } as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.onQuery?.();
    const stmt = this.sqlite.prepare(this.query);
    const info = stmt.run(...this.params);
    return {
      results: [],
      success: true,
      meta: makeMeta(Number(info.changes), Number(info.lastInsertRowid)),
    };
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.onQuery?.();
    const stmt = this.sqlite.prepare(this.query);
    const rows = stmt.all(...this.params).map((row) => ({ ...row })) as T[];
    return {
      results: rows,
      success: true,
      meta: makeMeta(),
    };
  }

  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[]> {
    this.onQuery?.();
    const stmt = this.sqlite.prepare(this.query);
    const rows = stmt.all(...this.params) as Record<string, unknown>[];
    if (rows.length === 0) return [];
    const cols = Object.keys(rows[0]!);
    const values = rows.map((row) => cols.map((col) => row[col])) as T[];
    if (options?.columnNames) {
      return [cols as unknown as T, ...values];
    }
    return values;
  }
}

export interface TestD1Harness {
  d1: D1Database;
  sqlite: DatabaseSync;
  getQueryCount: () => number;
  resetQueryCount: () => void;
}

export function createTestD1Harness(): TestD1Harness {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");

  let queryCount = 0;
  const track = () => {
    queryCount += 1;
  };

  const migrationsDir = path.resolve(process.cwd(), "drizzle/migrations");
  if (fs.existsSync(migrationsDir)) {
    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of files) {
      const sqlContent = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      const statements = sqlContent
        .split("--> statement-breakpoint")
        .map((chunk) => chunk.trim())
        .filter(Boolean);
      for (const statement of statements) {
        sqlite.exec(statement);
      }
    }
  }

  const d1: D1Database = {
    prepare(query: string) {
      return new MemoryD1Statement(sqlite, query, [], track) as unknown as D1PreparedStatement;
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const statement of statements) {
        results.push(await statement.all<T>());
      }
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      track();
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession() {
      return d1 as unknown as D1DatabaseSession;
    },
  };

  return {
    d1,
    sqlite,
    getQueryCount: () => queryCount,
    resetQueryCount: () => {
      queryCount = 0;
    },
  };
}
