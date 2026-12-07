import type { Profile, Repository } from "@/src/domain/types";

const DEFAULT_SITE_URL = "https://gitpulse.dev";

export function getSiteUrl(): string {
  const raw = process.env.SITE_URL?.trim();
  if (!raw) {
    return DEFAULT_SITE_URL;
  }
  return raw.replace(/\/+$/, "");
}

export function canonicalUrl(path: string): string {
  const base = getSiteUrl();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function isSafeHttpUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function decodeRouteSegment(raw: string): string | null {
  try {
    const decoded = decodeURIComponent(raw).trim();
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

export function parsePageParam(raw?: string): number {
  const parsed = Number(raw ?? "1");
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
}

export function buildPaginatedPath(basePath: string, page: number): string {
  const normalized = basePath.startsWith("/") ? basePath : `/${basePath}`;
  return page > 1 ? `${normalized}?page=${page}` : normalized;
}

export function safeJsonLd(data: unknown): string {
  const json = JSON.stringify(data) ?? "null";
  return json.replace(/</g, "\\u003c");
}

export interface BreadcrumbItem {
  name: string;
  path?: string;
  url?: string;
}

export interface BreadcrumbListJsonLd {
  "@context": "https://schema.org";
  "@type": "BreadcrumbList";
  itemListElement: Array<{
    "@type": "ListItem";
    position: number;
    name: string;
    item?: string;
  }>;
}

export function buildBreadcrumbJsonLd(items: readonly BreadcrumbItem[]): BreadcrumbListJsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((entry, index) => {
      const resolvedUrl =
        entry.url ?? (entry.path !== undefined ? canonicalUrl(entry.path) : undefined);
      return {
        "@type": "ListItem",
        position: index + 1,
        name: entry.name,
        ...(resolvedUrl !== undefined ? { item: resolvedUrl } : {}),
      };
    }),
  };
}

export interface CollectionPageJsonLdInput {
  name: string;
  description: string;
  path: string;
  items: readonly Pick<Repository, "ownerHandle" | "name" | "fullName">[];
  totalCount?: number;
  startPosition?: number;
}

export interface CollectionPageJsonLd {
  "@context": "https://schema.org";
  "@type": "CollectionPage";
  name: string;
  description: string;
  url: string;
  mainEntity: {
    "@type": "ItemList";
    numberOfItems?: number;
    itemListElement: Array<{
      "@type": "ListItem";
      position: number;
      name: string;
      url: string;
    }>;
  };
}

export function buildCollectionPageJsonLd(input: CollectionPageJsonLdInput): CollectionPageJsonLd {
  const start = input.startPosition ?? 1;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: canonicalUrl(input.path),
    mainEntity: {
      "@type": "ItemList",
      ...(input.totalCount !== undefined ? { numberOfItems: input.totalCount } : {}),
      itemListElement: input.items.map((repo, index) => ({
        "@type": "ListItem",
        position: start + index,
        name: repo.fullName,
        url: canonicalUrl(
          `/repo/${encodeURIComponent(repo.ownerHandle)}/${encodeURIComponent(repo.name)}`,
        ),
      })),
    },
  };
}

export interface SoftwareApplicationJsonLd {
  "@context": "https://schema.org";
  "@type": "SoftwareApplication";
  name: string;
  description: string;
  url: string;
  sameAs: string;
  applicationCategory: "DeveloperApplication";
  operatingSystem: "Cross-platform";
  author: {
    name: string;
    url: string;
  };
  programmingLanguage?: string;
  license?: string;
  keywords?: string;
  dateCreated: string;
  dateModified: string;
  interactionStatistic: Array<{
    "@type": "InteractionCounter";
    interactionType: string;
    userInteractionCount: number;
  }>;
}

export function buildSoftwareApplicationJsonLd(repo: Repository): SoftwareApplicationJsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: repo.fullName,
    description: repo.description ?? `${repo.fullName} open source repository on GitHub.`,
    url: canonicalUrl(
      `/repo/${encodeURIComponent(repo.ownerHandle)}/${encodeURIComponent(repo.name)}`,
    ),
    sameAs: repo.htmlUrl,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Cross-platform",
    author: {
      name: repo.ownerHandle,
      url: canonicalUrl(`/profile/${encodeURIComponent(repo.ownerHandle)}`),
    },
    ...(repo.primaryLanguage ? { programmingLanguage: repo.primaryLanguage } : {}),
    ...(repo.licenseSpdx ? { license: repo.licenseSpdx } : {}),
    ...(repo.topics.length > 0 ? { keywords: repo.topics.join(", ") } : {}),
    dateCreated: repo.githubCreatedAt,
    dateModified: repo.githubPushedAt,
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: repo.stars,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/ForkAction",
        userInteractionCount: repo.forks,
      },
    ],
  };
}

export function buildProfileDirectoryJsonLd(
  profiles: readonly Pick<Profile, "handle" | "displayName">[],
  totalCount: number,
  path: string,
  startPosition = 1,
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Top GitHub Profiles & Open Source Creators",
    description:
      "Public GitHub developer and organization profiles ranked by tracked repository stars and followers.",
    url: canonicalUrl(path),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: totalCount,
      itemListElement: profiles.map((profile, index) => ({
        "@type": "ListItem",
        position: startPosition + index,
        name: profile.displayName ?? `@${profile.handle}`,
        url: canonicalUrl(`/profile/${encodeURIComponent(profile.handle)}`),
      })),
    },
  };
}

export function buildProfilePageJsonLd(
  profile: Profile,
  repos: readonly Pick<Repository, "ownerHandle" | "name" | "fullName">[],
) {
  const displayTitle = profile.displayName ?? `@${profile.handle}`;
  const profileUrl = canonicalUrl(`/profile/${encodeURIComponent(profile.handle)}`);
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: profileUrl,
    mainEntity: {
      "@type": profile.accountType === "Organization" ? "Organization" : "Person",
      name: displayTitle,
      alternateName: `@${profile.handle}`,
      url: profileUrl,
      sameAs: profile.htmlUrl,
      ...(profile.bio ? { description: profile.bio } : {}),
      ...(profile.avatarUrl ? { image: profile.avatarUrl } : {}),
      interactionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/FollowAction",
        userInteractionCount: profile.followers,
      },
    },
    hasPart: repos.slice(0, 10).map((repo) => ({
      "@type": "SoftwareApplication",
      name: repo.fullName,
      url: canonicalUrl(
        `/repo/${encodeURIComponent(repo.ownerHandle)}/${encodeURIComponent(repo.name)}`,
      ),
    })),
  };
}

export function buildSearchResultsJsonLd(query: string) {
  return {
    "@context": "https://schema.org",
    "@type": "SearchResultsPage",
    name: query ? `Search results for ${query}` : "Search GitPulse Directory",
    url: canonicalUrl("/search"),
  };
}
