import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type GitPulseDb = ReturnType<typeof createDb>;

export async function getWorkerDb(): Promise<GitPulseDb> {
  const { env } = await import("cloudflare:workers");
  return createDb(env.DB);
}
