import { describe, expect, it } from "vitest";
import { classifyRepository } from "@/src/ingest/classifier";

describe("classifyRepository", () => {
  it("matches categories by topics case-insensitively", () => {
    const categories = classifyRepository({
      name: "awesome-tools",
      description: null,
      topics: ["MCP", "Model-Context-Protocol", "Tool-Use"],
      stars: 250,
    });

    expect(categories).toEqual(["ai-skills-mcp"]);
  });

  it("matches categories by keywords in repository name and description", () => {
    const fromName = classifyRepository({
      name: "fast-mcp-server",
      description: null,
      topics: [],
      stars: 300,
    });
    expect(fromName).toEqual(["ai-skills-mcp"]);

    const fromDescription = classifyRepository({
      name: "orbit",
      description: "A privacy-first, self-hosted alternative for team notes and dashboards.",
      topics: [],
      stars: 1500,
    });
    expect(fromDescription).toEqual(["open-source-apps"]);
  });

  it("enforces rule minStars thresholds", () => {
    const belowThreshold = classifyRepository({
      name: "tiny-mcp",
      description: "MCP server starter",
      topics: ["mcp", "mcp-server"],
      stars: 149,
    });
    expect(belowThreshold).toEqual([]);

    const atThreshold = classifyRepository({
      name: "tiny-mcp",
      description: "MCP server starter",
      topics: ["mcp", "mcp-server"],
      stars: 150,
    });
    expect(atThreshold).toEqual(["ai-skills-mcp"]);
  });

  it("assigns multiple categories ordered by TaxonomyRule sortOrder", () => {
    const categories = classifyRepository({
      name: "agent-studio",
      description: "Multi-agent framework with MCP server tools and self-hosted UI",
      topics: ["mcp", "ai-agents", "self-hosted", "react"],
      stars: 5000,
    });

    expect(categories).toEqual([
      "ai-skills-mcp",
      "ai-agents",
      "open-source-apps",
      "web-frameworks",
    ]);
  });

  it("supports explicit sourceCategorySlugs fallback while respecting minStars", () => {
    const classicRepo = classifyRepository(
      {
        name: "cpython",
        description: "The Python programming language",
        topics: ["python"],
        stars: 65000,
      },
      { sourceCategorySlugs: ["all-time-classics"] },
    );
    expect(classicRepo).toEqual(["all-time-classics"]);

    const tooSmallForClassic = classifyRepository(
      {
        name: "small-repo",
        description: "Not 50k yet",
        topics: [],
        stars: 1200,
      },
      { sourceCategorySlugs: ["all-time-classics"] },
    );
    expect(tooSmallForClassic).toEqual([]);
  });

  it("returns empty array when no rules match", () => {
    const categories = classifyRepository({
      name: "hello-world",
      description: "Simple greeting demo",
      topics: ["demo"],
      stars: 50,
    });

    expect(categories).toEqual([]);
  });
});
