import { beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/src/db/client";
import { getLanguageOverview, getRepositoryDetail } from "@/src/db/repo-queries";
import { seedDatabase } from "@/src/db/seed";
import { createTestD1Harness, type TestD1Harness } from "./d1-test-harness";

describe("Repository detail and language overview queries", () => {
  let harness: TestD1Harness;

  beforeEach(async () => {
    harness = createTestD1Harness();
    const db = createDb(harness.d1);
    await seedDatabase(db);
    harness.resetQueryCount();
  });

  it("fetches repository detail, categories, snapshots, and related repositories within <= 3 D1 queries", async () => {
    const db = createDb(harness.d1);
    const detail = await getRepositoryDetail(db, "VERCEL", "Next.js");

    expect(detail).not.toBeNull();
    if (!detail) return;
    expect(detail.repository.fullName).toBe("vercel/next.js");
    expect(detail.categories.some((cat) => cat.slug === "web-frameworks")).toBe(true);
    expect(detail.snapshots.length).toBeGreaterThanOrEqual(2);
    const [latestSnapshot, previousSnapshot] = detail.snapshots;
    expect(latestSnapshot).toBeDefined();
    expect(previousSnapshot).toBeDefined();
    if (latestSnapshot && previousSnapshot) {
      expect(latestSnapshot.snapshotDate >= previousSnapshot.snapshotDate).toBe(true);
    }
    expect(detail.relatedRepositories.length).toBeGreaterThanOrEqual(1);
    expect(detail.relatedRepositories.every((repo) => repo.fullName !== "vercel/next.js")).toBe(
      true,
    );
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("returns null for unknown repositories within <= 3 D1 queries", async () => {
    const db = createDb(harness.d1);
    const detail = await getRepositoryDetail(db, "nonexistent", "missing-repo");

    expect(detail).toBeNull();
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("fetches language overview and sorted repositories within <= 3 D1 queries", async () => {
    const db = createDb(harness.d1);
    const overview = await getLanguageOverview(db, "typescript");

    expect(overview).not.toBeNull();
    expect(overview?.languageSlug).toBe("typescript");
    expect(overview?.languageName).toBe("TypeScript");
    expect(overview?.totalCount).toBeGreaterThanOrEqual(3);
    expect(overview?.repositories.every((repo) => repo.languageSlug === "typescript")).toBe(true);
    for (let i = 1; i < (overview?.repositories.length ?? 0); i += 1) {
      expect(overview!.repositories[i - 1]!.stars).toBeGreaterThanOrEqual(
        overview!.repositories[i]!.stars,
      );
    }
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("returns null for unknown language slugs within <= 3 D1 queries", async () => {
    const db = createDb(harness.d1);
    const overview = await getLanguageOverview(db, "brainfuck-unknown");

    expect(overview).toBeNull();
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("handles paginated language overview queries within <= 3 D1 queries", async () => {
    const db = createDb(harness.d1);
    const page2 = await getLanguageOverview(db, "typescript", { page: 2, pageSize: 2 });

    expect(page2).not.toBeNull();
    expect(page2?.page).toBe(2);
    expect(page2?.repositories.length).toBeGreaterThanOrEqual(1);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);

    harness.resetQueryCount();
    const outOfRange = await getLanguageOverview(db, "typescript", { page: 99, pageSize: 25 });
    expect(outOfRange).not.toBeNull();
    expect(outOfRange?.repositories).toEqual([]);
    expect(outOfRange?.totalCount).toBeGreaterThanOrEqual(3);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });
});
