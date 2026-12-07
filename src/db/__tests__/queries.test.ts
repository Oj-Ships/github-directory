import { beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/src/db/client";
import { getLanguageFacets, listRepositories } from "@/src/db/queries";
import { seedDatabase } from "@/src/db/seed";
import { createTestD1Harness, type TestD1Harness } from "./d1-test-harness";

describe("Repository leaderboard queries", () => {
  let harness: TestD1Harness;

  beforeEach(async () => {
    harness = createTestD1Harness();
    const db = createDb(harness.d1);
    await seedDatabase(db);
    harness.resetQueryCount();
  });

  it("returns all-time most starred repositories sorted descending within query budget", async () => {
    const db = createDb(harness.d1);
    const result = await listRepositories(db, { page: 1, pageSize: 10 });

    expect(result.items.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < result.items.length; i += 1) {
      expect(result.items[i - 1]!.stars).toBeGreaterThanOrEqual(result.items[i]!.stars);
    }
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("filters repositories by category slug and primary language slug", async () => {
    const db = createDb(harness.d1);
    const aiSkills = await listRepositories(db, { category: "ai-skills-mcp" });
    expect(aiSkills.items.length).toBeGreaterThanOrEqual(1);
    expect(
      aiSkills.items.every((repo) =>
        repo.categories?.some((cat) => cat.slug === "ai-skills-mcp"),
      ),
    ).toBe(true);

    const tsRepos = await listRepositories(db, { language: "typescript" });
    expect(tsRepos.items.length).toBeGreaterThanOrEqual(1);
    expect(tsRepos.items.every((repo) => repo.languageSlug === "typescript")).toBe(true);
  });

  it("returns ranked language facets from stored repositories", async () => {
    const db = createDb(harness.d1);
    const facets = await getLanguageFacets(db, 10);

    expect(facets.length).toBeGreaterThanOrEqual(2);
    expect(facets[0]!.repoCount).toBeGreaterThanOrEqual(facets[1]!.repoCount);
  });
});
