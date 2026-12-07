import type { Category, TaxonomyRule } from "./types";

const SPECIAL_LANGUAGE_SLUGS: Record<string, string> = {
  "c++": "cpp",
  "c#": "csharp",
  "f#": "fsharp",
  "objective-c": "objective-c",
  "jupyter notebook": "jupyter-notebook",
};

export function normalizeLanguageSlug(language: string): string {
  const trimmed = language.trim().toLowerCase();
  const mapped = SPECIAL_LANGUAGE_SLUGS[trimmed];
  if (mapped) {
    return mapped;
  }
  return trimmed
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const TAXONOMY_RULES: readonly TaxonomyRule[] = [
  {
    categorySlug: "ai-skills-mcp",
    name: "AI Skills & MCP",
    description:
      "Agent skills, Model Context Protocol (MCP) servers, tool integrations, and prompt skill packs for coding and AI assistants.",
    sortOrder: 1,
    searchQueries: [
      "topic:mcp stars:>200",
      "topic:model-context-protocol stars:>150",
      '"agent skills" OR "claude skills" stars:>150',
    ],
    matchTopics: [
      "mcp",
      "mcp-server",
      "model-context-protocol",
      "agent-skills",
      "claude-skills",
      "ai-skills",
      "cursor-rules",
      "tool-use",
    ],
    matchKeywords: [
      "model context protocol",
      "mcp server",
      "agent skill",
      "claude skill",
      "coding agent skill",
    ],
    minStars: 150,
  },
  {
    categorySlug: "ai-agents",
    name: "AI Agents & Orchestration",
    description:
      "Autonomous agents, multi-agent workflows, LLM orchestration frameworks, and local AI coding assistants.",
    sortOrder: 2,
    searchQueries: [
      "topic:ai-agents stars:>1000",
      "topic:llm-agent stars:>1000",
      "topic:rag stars:>2000",
    ],
    matchTopics: [
      "ai-agent",
      "ai-agents",
      "autonomous-agents",
      "multi-agent",
      "llm-agent",
      "langchain",
      "rag",
      "llm",
    ],
    matchKeywords: [
      "ai agent",
      "multi-agent",
      "agentic",
      "autonomous agent",
      "llm framework",
    ],
    minStars: 500,
  },
  {
    categorySlug: "developer-tools",
    name: "Developer Tools & CLIs",
    description:
      "Terminal utilities, build tools, debuggers, API clients, and workflow enhancers built for software engineers.",
    sortOrder: 3,
    searchQueries: [
      "topic:cli stars:>5000",
      "topic:developer-tools stars:>3000",
      "topic:devtools stars:>2000",
    ],
    matchTopics: [
      "cli",
      "devtools",
      "developer-tools",
      "terminal",
      "tui",
      "linter",
      "formatter",
      "debugger",
      "git",
    ],
    matchKeywords: [
      "command line",
      "cli tool",
      "developer tool",
      "terminal ui",
      "api client",
    ],
    minStars: 1000,
  },
  {
    categorySlug: "open-source-apps",
    name: "Open Source Apps",
    description:
      "Self-hosted alternatives, productivity suites, dashboards, and full end-user open source software products.",
    sortOrder: 4,
    searchQueries: [
      "topic:self-hosted stars:>5000",
      "topic:open-source-alternative stars:>2000",
    ],
    matchTopics: [
      "self-hosted",
      "selfhosted",
      "open-source",
      "open-source-alternative",
      "foss",
      "productivity",
      "dashboard",
      "cms",
    ],
    matchKeywords: [
      "self-hosted",
      "open source alternative",
      "open-source alternative",
      "privacy-first",
    ],
    minStars: 1000,
  },
  {
    categorySlug: "web-frameworks",
    name: "Web Frameworks & UI",
    description:
      "Frontend UI libraries, full-stack web frameworks, component kits, and design systems.",
    sortOrder: 5,
    searchQueries: [
      "topic:react stars:>15000",
      "topic:nextjs stars:>5000",
      "topic:ui-components stars:>5000",
    ],
    matchTopics: [
      "react",
      "nextjs",
      "vue",
      "svelte",
      "astro",
      "tailwindcss",
      "ui",
      "ui-components",
      "web-framework",
      "typescript",
    ],
    matchKeywords: [
      "react framework",
      "ui library",
      "component library",
      "web framework",
      "design system",
    ],
    minStars: 2000,
  },
  {
    categorySlug: "data-and-infra",
    name: "Data, Databases & Infra",
    description:
      "Databases, vector engines, container runtimes, observability stacks, and cloud infrastructure tools.",
    sortOrder: 6,
    searchQueries: [
      "topic:database stars:>10000",
      "topic:kubernetes stars:>8000",
      "topic:vector-database stars:>2000",
    ],
    matchTopics: [
      "database",
      "sqlite",
      "postgres",
      "vector-database",
      "kubernetes",
      "docker",
      "terraform",
      "observability",
      "monitoring",
    ],
    matchKeywords: [
      "distributed database",
      "sql engine",
      "vector search",
      "observability",
      "orchestration",
    ],
    minStars: 2000,
  },
  {
    categorySlug: "security-privacy",
    name: "Security & Privacy",
    description:
      "Vulnerability scanners, secret detection, zero-trust networking, cryptography, and defensive security tools.",
    sortOrder: 7,
    searchQueries: [
      "topic:security stars:>5000",
      "topic:cybersecurity stars:>4000",
    ],
    matchTopics: [
      "security",
      "cybersecurity",
      "infosec",
      "appsec",
      "pentesting",
      "vulnerability-scanner",
      "cryptography",
      "privacy",
    ],
    matchKeywords: [
      "security scanner",
      "vulnerability",
      "secret detection",
      "zero trust",
      "penetration testing",
    ],
    minStars: 1000,
  },
  {
    categorySlug: "all-time-classics",
    name: "All-Time Open Source Legends",
    description:
      "The highest-starred foundational repositories, learning resources, runtimes, and languages across GitHub.",
    sortOrder: 8,
    searchQueries: ["stars:>50000"],
    matchTopics: ["awesome", "linux", "programming-language", "compiler"],
    matchKeywords: [],
    minStars: 50000,
  },
] as const;

export const CATEGORIES: readonly Category[] = TAXONOMY_RULES.map((rule) => ({
  slug: rule.categorySlug,
  name: rule.name,
  description: rule.description,
  sortOrder: rule.sortOrder,
}));

export function getCategoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find((category) => category.slug === slug);
}
