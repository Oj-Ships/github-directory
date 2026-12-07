import { afterEach, describe, expect, it } from "vitest";
import type { Repository } from "@/src/domain/types";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildPaginatedPath,
  buildSoftwareApplicationJsonLd,
  canonicalUrl,
  decodeRouteSegment,
  getSiteUrl,
  parsePageParam,
  safeJsonLd,
} from "@/src/lib/seo";

const SAMPLE_REPO: Repository = {
  id: 1,
  githubId: 2002,
  ownerHandle: "vercel",
  name: "next.js",
  fullName: "vercel/next.js",
  htmlUrl: "https://github.com/vercel/next.js",
  homepageUrl: "https://nextjs.org",
  description: "The React Framework <script>alert('xss')</script> for web apps.",
  primaryLanguage: "TypeScript",
  languageSlug: "typescript",
  licenseSpdx: "MIT",
  topics: ["react", "nextjs"],
  stars: 132000,
  forks: 28200,
  openIssues: 2900,
  isArchived: false,
  githubCreatedAt: "2016-10-05T00:00:00.000Z",
  githubPushedAt: "2026-12-06T02:00:00.000Z",
  updatedAt: "2026-12-06T02:00:00.000Z",
};

describe("SEO utilities", () => {
  const originalSiteUrl = process.env.SITE_URL;

  afterEach(() => {
    if (originalSiteUrl === undefined) {
      delete process.env.SITE_URL;
    } else {
      process.env.SITE_URL = originalSiteUrl;
    }
  });

  it("resolves site URL and builds canonical URLs", () => {
    delete process.env.SITE_URL;
    expect(getSiteUrl()).toBe("https://gitpulse.dev");
    expect(canonicalUrl("/")).toBe("https://gitpulse.dev/");
    expect(canonicalUrl("/category/ai-skills-mcp")).toBe(
      "https://gitpulse.dev/category/ai-skills-mcp",
    );
    expect(canonicalUrl("language/typescript")).toBe(
      "https://gitpulse.dev/language/typescript",
    );

    process.env.SITE_URL = "https://example.org///";
    expect(getSiteUrl()).toBe("https://example.org");
    expect(canonicalUrl("/repo/vercel/next.js")).toBe(
      "https://example.org/repo/vercel/next.js",
    );
  });

  it("escapes < as \\u003c in safeJsonLd to prevent script breakout XSS", () => {
    const payload = {
      name: "test",
      description: "Breakout </script><script>alert(1)</script>",
    };
    const serialized = safeJsonLd(payload);

    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script>");
    expect(JSON.parse(serialized)).toEqual(payload);
  });

  it("builds BreadcrumbList JSON-LD with 1-based positions and canonical item URLs", () => {
    delete process.env.SITE_URL;
    const jsonLd = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "AI Agents", path: "/category/ai-agents" },
    ]);

    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@type"]).toBe("BreadcrumbList");
    expect(jsonLd.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://gitpulse.dev/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "AI Agents",
        item: "https://gitpulse.dev/category/ai-agents",
      },
    ]);
  });

  it("builds CollectionPage JSON-LD with ItemList entries", () => {
    delete process.env.SITE_URL;
    const jsonLd = buildCollectionPageJsonLd({
      name: "Top Web Frameworks Repositories",
      description: "Frontend UI libraries and frameworks.",
      path: "/category/web-frameworks",
      items: [SAMPLE_REPO],
      totalCount: 1,
    });

    expect(jsonLd["@type"]).toBe("CollectionPage");
    expect(jsonLd.url).toBe("https://gitpulse.dev/category/web-frameworks");
    expect(jsonLd.mainEntity["@type"]).toBe("ItemList");
    expect(jsonLd.mainEntity.numberOfItems).toBe(1);
    expect(jsonLd.mainEntity.itemListElement[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      name: "vercel/next.js",
      url: "https://gitpulse.dev/repo/vercel/next.js",
    });
  });

  it("builds SoftwareApplication JSON-LD safely even with null metadata", () => {
    delete process.env.SITE_URL;
    const jsonLd = buildSoftwareApplicationJsonLd(SAMPLE_REPO);
    const serialized = safeJsonLd(jsonLd);

    expect(jsonLd["@type"]).toBe("SoftwareApplication");
    expect(jsonLd.name).toBe("vercel/next.js");
    expect(jsonLd.sameAs).toBe("https://github.com/vercel/next.js");
    expect(serialized).not.toContain("<");

    const minimalRepo: Repository = {
      ...SAMPLE_REPO,
      description: null,
      primaryLanguage: null,
      languageSlug: null,
      licenseSpdx: null,
      homepageUrl: null,
      topics: [],
    };
    const minimalJsonLd = buildSoftwareApplicationJsonLd(minimalRepo);
    expect(minimalJsonLd.description).toContain("vercel/next.js");
    expect(minimalJsonLd.programmingLanguage).toBeUndefined();
    expect(minimalJsonLd.license).toBeUndefined();
  });

  it("decodes route segments and parses pagination params safely", () => {
    expect(decodeRouteSegment("next.js")).toBe("next.js");
    expect(decodeRouteSegment("c%2B%2B")).toBe("c++");
    expect(decodeRouteSegment("%E0%A4%A")).toBeNull();
    expect(decodeRouteSegment("   ")).toBeNull();

    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam("-3")).toBe(1);
    expect(parsePageParam("2.9")).toBe(2);
    expect(buildPaginatedPath("/category/ai-agents", 1)).toBe("/category/ai-agents");
    expect(buildPaginatedPath("/category/ai-agents", 3)).toBe("/category/ai-agents?page=3");
  });
});
