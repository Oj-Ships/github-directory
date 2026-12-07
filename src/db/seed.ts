import { CATEGORIES, normalizeLanguageSlug } from "@/src/domain/taxonomy";
import type { GitPulseDb } from "./client";
import {
  categories,
  profiles,
  repositories,
  repositoryCategories,
  snapshots,
  syncRuns,
} from "./schema";

interface SeedRepoInput {
  githubId: number;
  ownerHandle: string;
  name: string;
  description: string;
  primaryLanguage: string | null;
  licenseSpdx: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  categorySlugs: string[];
  homepageUrl?: string | null;
}

const SEED_PROFILES = [
  {
    githubId: 1001,
    handle: "modelcontextprotocol",
    displayName: "Model Context Protocol",
    accountType: "Organization" as const,
    avatarUrl: "https://avatars.githubusercontent.com/u/182288589?v=4",
    bio: "Open standard for connecting AI assistants to tools, data, and workflows.",
    company: null,
    location: "San Francisco, CA",
    followers: 18400,
    publicRepos: 24,
  },
  {
    githubId: 1002,
    handle: "vercel",
    displayName: "Vercel",
    accountType: "Organization" as const,
    avatarUrl: "https://avatars.githubusercontent.com/u/14985020?v=4",
    bio: "Develop. Preview. Ship. Creators of Next.js and AI SDK.",
    company: null,
    location: "San Francisco, CA",
    followers: 42000,
    publicRepos: 185,
  },
  {
    githubId: 1003,
    handle: "astral-sh",
    displayName: "Astral",
    accountType: "Organization" as const,
    avatarUrl: "https://avatars.githubusercontent.com/u/115962839?v=4",
    bio: "High-performance Python tooling written in Rust.",
    company: null,
    location: null,
    followers: 16200,
    publicRepos: 22,
  },
  {
    githubId: 1004,
    handle: "sindresorhus",
    displayName: "Sindre Sorhus",
    accountType: "User" as const,
    avatarUrl: "https://avatars.githubusercontent.com/u/170270?v=4",
    bio: "Full-time open-sourcerer creating developer tools and curated lists.",
    company: null,
    location: "Thailand",
    followers: 71000,
    publicRepos: 1100,
  },
  {
    githubId: 1005,
    handle: "langgenius",
    displayName: "LangGenius",
    accountType: "Organization" as const,
    avatarUrl: "https://avatars.githubusercontent.com/u/126733545?v=4",
    bio: "Builders of Dify open-source LLM app development platform.",
    company: null,
    location: null,
    followers: 14500,
    publicRepos: 38,
  },
  {
    githubId: 1006,
    handle: "supabase",
    displayName: "Supabase",
    accountType: "Organization" as const,
    avatarUrl: "https://avatars.githubusercontent.com/u/54469796?v=4",
    bio: "The open source Postgres development platform.",
    company: null,
    location: "Remote",
    followers: 39000,
    publicRepos: 210,
  },
];

const SEED_REPOS: SeedRepoInput[] = [
  {
    githubId: 2001,
    ownerHandle: "sindresorhus",
    name: "awesome",
    description: "Awesome lists about all kinds of interesting topics.",
    primaryLanguage: null,
    licenseSpdx: "CC0-1.0",
    topics: ["awesome", "lists", "resources", "open-source"],
    stars: 345000,
    forks: 28500,
    openIssues: 42,
    categorySlugs: ["all-time-classics", "open-source-apps"],
  },
  {
    githubId: 2002,
    ownerHandle: "vercel",
    name: "next.js",
    description: "The React Framework for full-stack web applications.",
    primaryLanguage: "TypeScript",
    licenseSpdx: "MIT",
    topics: ["react", "nextjs", "web-framework", "typescript"],
    stars: 132000,
    forks: 28200,
    openIssues: 2900,
    categorySlugs: ["web-frameworks", "all-time-classics"],
    homepageUrl: "https://nextjs.org",
  },
  {
    githubId: 2003,
    ownerHandle: "langgenius",
    name: "dify",
    description: "Production-ready platform for agentic AI workflows and RAG pipelines.",
    primaryLanguage: "TypeScript",
    licenseSpdx: "Apache-2.0",
    topics: ["ai-agents", "rag", "llm", "open-source"],
    stars: 96000,
    forks: 14300,
    openIssues: 420,
    categorySlugs: ["ai-agents", "open-source-apps"],
    homepageUrl: "https://dify.ai",
  },
  {
    githubId: 2004,
    ownerHandle: "supabase",
    name: "supabase",
    description: "The open source Firebase alternative built on Postgres.",
    primaryLanguage: "TypeScript",
    licenseSpdx: "Apache-2.0",
    topics: ["database", "postgres", "open-source", "self-hosted"],
    stars: 81000,
    forks: 8400,
    openIssues: 610,
    categorySlugs: ["data-and-infra", "open-source-apps"],
    homepageUrl: "https://supabase.com",
  },
  {
    githubId: 2005,
    ownerHandle: "modelcontextprotocol",
    name: "servers",
    description: "Reference Model Context Protocol (MCP) servers and agent skills.",
    primaryLanguage: "TypeScript",
    licenseSpdx: "MIT",
    topics: ["mcp", "mcp-server", "model-context-protocol", "agent-skills"],
    stars: 48500,
    forks: 5400,
    openIssues: 190,
    categorySlugs: ["ai-skills-mcp", "ai-agents"],
    homepageUrl: "https://modelcontextprotocol.io",
  },
  {
    githubId: 2006,
    ownerHandle: "astral-sh",
    name: "uv",
    description: "An extremely fast Python package and project manager, written in Rust.",
    primaryLanguage: "Rust",
    licenseSpdx: "MIT",
    topics: ["cli", "developer-tools", "devtools", "python"],
    stars: 47200,
    forks: 1380,
    openIssues: 840,
    categorySlugs: ["developer-tools"],
    homepageUrl: "https://docs.astral.sh/uv/",
  },
  {
    githubId: 2007,
    ownerHandle: "astral-sh",
    name: "ruff",
    description: "An extremely fast Python linter and code formatter, written in Rust.",
    primaryLanguage: "Rust",
    licenseSpdx: "MIT",
    topics: ["linter", "formatter", "cli", "devtools"],
    stars: 37500,
    forks: 1290,
    openIssues: 950,
    categorySlugs: ["developer-tools"],
    homepageUrl: "https://docs.astral.sh/ruff/",
  },
  {
    githubId: 2008,
    ownerHandle: "vercel",
    name: "ai",
    description: "The AI Toolkit for TypeScript with tool-calling and agent skill workflows.",
    primaryLanguage: "TypeScript",
    licenseSpdx: "Apache-2.0",
    topics: ["ai-agents", "tool-use", "typescript", "llm"],
    stars: 14200,
    forks: 2100,
    openIssues: 165,
    categorySlugs: ["ai-skills-mcp", "ai-agents", "web-frameworks"],
    homepageUrl: "https://sdk.vercel.ai",
  },
];

export async function seedDatabase(db: GitPulseDb): Promise<void> {
  const now = "2026-12-06T02:00:00.000Z";
  const today = "2026-12-06";
  const yesterday = "2026-12-05";

  for (const cat of CATEGORIES) {
    await db
      .insert(categories)
      .values({
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
      })
      .onConflictDoUpdate({
        target: categories.slug,
        set: {
          name: cat.name,
          description: cat.description,
          sortOrder: cat.sortOrder,
        },
      });
  }

  const starsByOwner = new Map<string, { stars: number; count: number }>();
  for (const repo of SEED_REPOS) {
    const key = repo.ownerHandle.toLowerCase();
    const current = starsByOwner.get(key) ?? { stars: 0, count: 0 };
    current.stars += repo.stars;
    current.count += 1;
    starsByOwner.set(key, current);
  }

  for (const profile of SEED_PROFILES) {
    const agg = starsByOwner.get(profile.handle.toLowerCase()) ?? { stars: 0, count: 0 };
    await db
      .insert(profiles)
      .values({
        githubId: profile.githubId,
        handle: profile.handle,
        handleLower: profile.handle.toLowerCase(),
        displayName: profile.displayName,
        accountType: profile.accountType,
        avatarUrl: profile.avatarUrl,
        bio: profile.bio,
        company: profile.company,
        location: profile.location,
        followers: profile.followers,
        publicRepos: profile.publicRepos,
        trackedStarsSum: agg.stars,
        trackedReposCount: agg.count,
        htmlUrl: `https://github.com/${profile.handle}`,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: profiles.githubId,
        set: {
          followers: profile.followers,
          trackedStarsSum: agg.stars,
          trackedReposCount: agg.count,
          updatedAt: now,
        },
      });
  }

  for (const repo of SEED_REPOS) {
    const fullName = `${repo.ownerHandle}/${repo.name}`;
    const languageSlug = repo.primaryLanguage
      ? normalizeLanguageSlug(repo.primaryLanguage)
      : null;

    const [inserted] = await db
      .insert(repositories)
      .values({
        githubId: repo.githubId,
        ownerHandle: repo.ownerHandle,
        name: repo.name,
        fullName,
        fullNameLower: fullName.toLowerCase(),
        htmlUrl: `https://github.com/${fullName}`,
        homepageUrl: repo.homepageUrl ?? null,
        description: repo.description,
        primaryLanguage: repo.primaryLanguage,
        languageSlug,
        licenseSpdx: repo.licenseSpdx,
        topicsJson: JSON.stringify(repo.topics),
        stars: repo.stars,
        forks: repo.forks,
        openIssues: repo.openIssues,
        isArchived: false,
        githubCreatedAt: "2022-01-15T00:00:00.000Z",
        githubPushedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: repositories.githubId,
        set: {
          stars: repo.stars,
          forks: repo.forks,
          updatedAt: now,
        },
      })
      .returning({ id: repositories.id });

    if (!inserted) continue;

    for (const categorySlug of repo.categorySlugs) {
      await db
        .insert(repositoryCategories)
        .values({
          repositoryId: inserted.id,
          categorySlug,
        })
        .onConflictDoNothing();
    }

    await db
      .insert(snapshots)
      .values([
        {
          repositoryId: inserted.id,
          snapshotDate: yesterday,
          stars: Math.max(0, repo.stars - 120),
          forks: Math.max(0, repo.forks - 10),
        },
        {
          repositoryId: inserted.id,
          snapshotDate: today,
          stars: repo.stars,
          forks: repo.forks,
        },
      ])
      .onConflictDoNothing();
  }

  await db.insert(syncRuns).values({
    startedAt: now,
    finishedAt: now,
    status: "succeeded",
    reposUpserted: SEED_REPOS.length,
    profilesUpserted: SEED_PROFILES.length,
    snapshotsWritten: SEED_REPOS.length * 2,
    errorMessage: null,
  });
}
