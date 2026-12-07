import { beforeEach, describe, expect, it } from "vitest";
import { generateMetadata as generateHomeMetadata } from "@/app/page";
import { generateMetadata as generateCategoryMetadata } from "@/app/category/[slug]/page";
import { generateMetadata as generateProfilesMetadata } from "@/app/profiles/page";
import { generateMetadata as generateSearchMetadata } from "@/app/search/page";
import robots from "@/app/robots";
import { generateSitemaps } from "@/app/sitemap";
import { createDb } from "@/src/db/client";
import { seedDatabase } from "@/src/db/seed";
import { getSitemapEntriesForSegment, searchDirectory } from "@/src/db/search-queries";
import { createTestD1Harness, type TestD1Harness } from "@/src/db/__tests__/d1-test-harness";
import {
  buildProfileDirectoryJsonLd,
  buildProfilePageJsonLd,
  buildSearchResultsJsonLd,
  isSafeHttpUrl,
  safeJsonLd,
} from "@/src/lib/seo";

describe("Slice 5 search, segmented sitemaps, robots, and route SEO metadata", () => {
  let harness: TestD1Harness;

  beforeEach(async () => {
    harness = createTestD1Harness();
    const db = createDb(harness.d1);
    await seedDatabase(db);
    harness.resetQueryCount();
  });

  it("searches repositories and profiles safely within 3 D1 queries", async () => {
    const db = createDb(harness.d1);
    const mcpResult = await searchDirectory(db, "mcp");
    expect(
      mcpResult.repositories.some((repo) => repo.fullName === "modelcontextprotocol/servers"),
    ).toBe(true);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);

    harness.resetQueryCount();
    const vercelResult = await searchDirectory(db, "vercel");
    expect(vercelResult.repositories.some((repo) => repo.fullName === "vercel/next.js")).toBe(
      true,
    );
    expect(vercelResult.profiles.some((profile) => profile.handle === "vercel")).toBe(true);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("escapes SQL LIKE wildcards and clamps long queries", async () => {
    const db = createDb(harness.d1);
    const wildcardResult = await searchDirectory(db, "%_");
    expect(wildcardResult.repositories).toHaveLength(0);
    expect(wildcardResult.profiles).toHaveLength(0);

    const longQuery = "a".repeat(250);
    const clampedResult = await searchDirectory(db, longQuery);
    expect(clampedResult.query.length).toBeLessThanOrEqual(100);
  });

  it("generates segmented sitemaps for core, repos, and profiles within 3 D1 queries each", async () => {
    const segments = generateSitemaps().map((entry) => entry.id);
    expect(segments).toEqual(["core", "repos", "profiles"]);

    const db = createDb(harness.d1);

    const coreUrls = (await getSitemapEntriesForSegment(db, "core")).map((entry) => entry.url);
    expect(coreUrls.some((url) => url.endsWith("/"))).toBe(true);
    expect(coreUrls.some((url) => url.endsWith("/profiles"))).toBe(true);
    expect(coreUrls.some((url) => url.endsWith("/category/ai-skills-mcp"))).toBe(true);
    expect(coreUrls.some((url) => url.endsWith("/language/typescript"))).toBe(true);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);

    harness.resetQueryCount();
    const repoUrls = (await getSitemapEntriesForSegment(db, "repos")).map((entry) => entry.url);
    expect(repoUrls.some((url) => url.endsWith("/repo/vercel/next.js"))).toBe(true);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);

    harness.resetQueryCount();
    const profileUrls = (await getSitemapEntriesForSegment(db, "profiles")).map((entry) => entry.url);
    expect(profileUrls.some((url) => url.endsWith("/profile/sindresorhus"))).toBe(true);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("returns robots config referencing all segmented sitemaps", () => {
    const config = robots();
    expect(config.sitemap).toEqual([
      expect.stringMatching(/\/sitemap\/core\.xml$/),
      expect.stringMatching(/\/sitemap\/repos\.xml$/),
      expect.stringMatching(/\/sitemap\/profiles\.xml$/),
    ]);
    expect(config.rules).toBeDefined();
  });

  it("generates canonical, OpenGraph, and robots metadata across core routes", async () => {
    const homeMeta = await generateHomeMetadata({
      searchParams: Promise.resolve({ category: " ai-skills-mcp " }),
    });
    expect(homeMeta.alternates?.canonical).toBe("/category/ai-skills-mcp");
    expect(homeMeta.openGraph?.url).toMatch(/\/category\/ai-skills-mcp$/);

    const categoryMeta = await generateCategoryMetadata({
      params: Promise.resolve({ slug: "ai-agents" }),
      searchParams: Promise.resolve({}),
    });
    expect(categoryMeta.alternates?.canonical).toBe("/category/ai-agents");
    expect(categoryMeta.openGraph?.url).toMatch(/\/category\/ai-agents$/);

    const profilesMeta = await generateProfilesMetadata({
      searchParams: Promise.resolve({ sort: "followers" }),
    });
    expect(profilesMeta.alternates?.canonical).toBe("/profiles");
    expect(profilesMeta.openGraph?.url).toMatch(/\/profiles$/);

    const searchQueryMeta = await generateSearchMetadata({
      searchParams: Promise.resolve({ q: "mcp" }),
    });
    expect(searchQueryMeta.robots).toEqual({ index: false, follow: true });
    expect(searchQueryMeta.openGraph?.url).toMatch(/\/search$/);
  });

  it("escapes XSS payloads in ProfilePage/SearchResultsPage JSON-LD and blocks non-HTTP URLs", () => {
    const maliciousJson = safeJsonLd(
      buildProfilePageJsonLd(
        {
          id: 1,
          githubId: 1,
          handle: "evil",
          displayName: "</script><script>alert(1)</script>",
          accountType: "User",
          avatarUrl: null,
          bio: "</script>",
          company: null,
          location: null,
          followers: 10,
          publicRepos: 1,
          trackedStarsSum: 100,
          trackedReposCount: 1,
          htmlUrl: "https://github.com/evil",
          updatedAt: "2026-12-06T00:00:00.000Z",
        },
        [],
      ),
    );
    expect(maliciousJson).not.toContain("</script>");
    expect(maliciousJson).toContain("\\u003c/script>");

    expect(safeJsonLd(buildProfileDirectoryJsonLd([], 0, "/profiles"))).toContain("CollectionPage");
    expect(safeJsonLd(buildSearchResultsJsonLd("<script>"))).not.toContain("<script>");
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("https://github.com/vercel")).toBe(true);
  });
});
