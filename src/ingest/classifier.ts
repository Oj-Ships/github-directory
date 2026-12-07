import { TAXONOMY_RULES } from "@/src/domain/taxonomy";
import type { TaxonomyRule } from "@/src/domain/types";

export interface ClassifiableRepository {
  name: string;
  description: string | null;
  topics: readonly string[];
  stars: number;
}

export interface ClassifyOptions {
  rules?: readonly TaxonomyRule[];
  sourceCategorySlugs?: readonly string[];
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeWithSpaces(value: string): string {
  return normalizeText(value).replace(/[-_]+/g, " ");
}

export function matchesTaxonomyRule(
  repo: ClassifiableRepository,
  rule: TaxonomyRule,
): boolean {
  if (repo.stars < rule.minStars) {
    return false;
  }

  const repoTopics = new Set(repo.topics.map(normalizeText).filter(Boolean));
  for (const topic of rule.matchTopics) {
    if (repoTopics.has(normalizeText(topic))) {
      return true;
    }
  }

  if (rule.matchKeywords.length === 0) {
    return false;
  }

  const rawHaystack = `${repo.name} ${repo.description ?? ""}`.toLowerCase();
  const spacedHaystack = rawHaystack.replace(/[-_]+/g, " ");

  for (const keyword of rule.matchKeywords) {
    const rawKeyword = normalizeText(keyword);
    if (!rawKeyword) continue;
    const spacedKeyword = normalizeWithSpaces(keyword);
    if (rawHaystack.includes(rawKeyword) || spacedHaystack.includes(spacedKeyword)) {
      return true;
    }
  }

  return false;
}

export function classifyRepository(
  repo: ClassifiableRepository,
  options: ClassifyOptions = {},
): string[] {
  const rules = [...(options.rules ?? TAXONOMY_RULES)].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
  const sourceSet = new Set(options.sourceCategorySlugs ?? []);
  const assigned: string[] = [];

  for (const rule of rules) {
    if (repo.stars < rule.minStars) {
      continue;
    }
    if (sourceSet.has(rule.categorySlug) || matchesTaxonomyRule(repo, rule)) {
      assigned.push(rule.categorySlug);
    }
  }

  return assigned;
}
