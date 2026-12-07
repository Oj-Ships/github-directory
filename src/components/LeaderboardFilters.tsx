import { CATEGORIES } from "@/src/domain/taxonomy";
import type { LanguageFacet } from "@/src/domain/types";

interface LeaderboardFiltersProps {
  activeCategory?: string;
  activeLanguage?: string;
  languages: LanguageFacet[];
}

function buildFilterHref(category?: string, language?: string): string {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (language) params.set("language", language);
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export function LeaderboardFilters({
  activeCategory,
  activeLanguage,
  languages,
}: LeaderboardFiltersProps) {
  return (
    <section aria-label="Leaderboard filters" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Categories
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            Window: All-Time Stars (Daily snapshots active)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={buildFilterHref(undefined, activeLanguage)}
            aria-current={!activeCategory ? "true" : undefined}
            className={
              !activeCategory
                ? "rounded-lg border border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
            }
          >
            All Categories
          </a>
          {CATEGORIES.map((category) => {
            const isSelected = activeCategory === category.slug;
            return (
              <a
                key={category.slug}
                href={buildFilterHref(category.slug, activeLanguage)}
                aria-current={isSelected ? "true" : undefined}
                className={
                  isSelected
                    ? "rounded-lg border border-emerald-700 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                    : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                }
              >
                {category.name}
              </a>
            );
          })}
        </div>
      </div>

      {languages.length > 0 && (
        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Primary Language
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <a
              href={buildFilterHref(activeCategory, undefined)}
              className={
                !activeLanguage
                  ? "rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                  : "rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
              }
            >
              Any
            </a>
            {languages.map((lang) => {
              const isSelected = activeLanguage === lang.slug;
              return (
                <a
                  key={lang.slug}
                  href={buildFilterHref(activeCategory, lang.slug)}
                  className={
                    isSelected
                      ? "rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                      : "rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                  }
                >
                  {lang.name} ({lang.repoCount})
                </a>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
