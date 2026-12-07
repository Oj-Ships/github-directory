import type { Metadata } from "next";
import { Header } from "@/src/components/Header";
import { JsonLdScript } from "@/src/components/JsonLdScript";
import { LeaderboardFilters } from "@/src/components/LeaderboardFilters";
import { PaginationNav } from "@/src/components/PaginationNav";
import { RepoCard } from "@/src/components/RepoCard";
import { getWorkerDb } from "@/src/db/client";
import { getLanguageFacets, listRepositories } from "@/src/db/queries";
import { getCategoryBySlug } from "@/src/domain/taxonomy";
import { buildCollectionPageJsonLd, canonicalUrl, parsePageParam } from "@/src/lib/seo";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{
    category?: string;
    language?: string;
    page?: string;
  }>;
}

function buildHomeHref(page: number, category?: string, language?: string): string {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (language) params.set("language", language);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export async function generateMetadata({ searchParams }: HomePageProps): Promise<Metadata> {
  const params = await searchParams;
  const categorySlug = params.category?.trim() || undefined;
  const activeCategory = categorySlug ? getCategoryBySlug(categorySlug) : undefined;
  const title = activeCategory
    ? `Top ${activeCategory.name} Repositories on GitHub`
    : "Most Starred GitHub Repositories (All-Time Leaderboard)";
  const description = activeCategory
    ? activeCategory.description
    : "Browse the most starred open source GitHub repositories across AI skills, MCP servers, AI agents, developer tools, and web frameworks.";
  const canonicalPath = activeCategory ? `/category/${activeCategory.slug}` : "/";

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonicalUrl(canonicalPath),
    },
  };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const category = params.category?.trim() || undefined;
  const language = params.language?.trim() || undefined;
  const page = parsePageParam(params.page);

  const db = await getWorkerDb();
  const [leaderboard, languages] = await Promise.all([
    listRepositories(db, { category, language, page, pageSize: 25 }),
    getLanguageFacets(db, 10),
  ]);

  const activeCategory = category ? getCategoryBySlug(category) : undefined;
  const startRank = (leaderboard.page - 1) * leaderboard.pageSize;
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: activeCategory
      ? `Top ${activeCategory.name} Repositories`
      : "Most Starred GitHub Repositories",
    description: activeCategory
      ? activeCategory.description
      : "Curated all-time star rankings across AI skills, MCP servers, developer tools, and open source infrastructure.",
    path: activeCategory ? `/category/${activeCategory.slug}` : "/",
    items: leaderboard.items,
    totalCount: leaderboard.totalCount,
    startPosition: startRank + 1,
  });

  return (
    <>
      <JsonLdScript data={collectionJsonLd} />
      <Header currentPath="/" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            {activeCategory
              ? `Top ${activeCategory.name} Repositories`
              : "Most Starred GitHub Repositories"}
          </h1>
          <p className="max-w-3xl text-base text-slate-600">
            {activeCategory
              ? activeCategory.description
              : "Curated all-time star rankings across AI skills, MCP servers, developer tools, and open source infrastructure, updated daily from official GitHub APIs."}
          </p>
        </section>

        <LeaderboardFilters
          activeCategory={category}
          activeLanguage={language}
          languages={languages}
        />

        {leaderboard.items.length === 0 ? (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="text-lg font-semibold text-slate-900">No repositories found</h2>
            <p className="mt-1 text-sm text-slate-600">
              Try clearing active filters or run the daily sync pipeline to populate D1.
            </p>
          </section>
        ) : (
          <section aria-label="Repository leaderboard" className="space-y-4">
            <div className="grid gap-4">
              {leaderboard.items.map((repo, index) => (
                <RepoCard key={repo.id} repo={repo} rank={startRank + index + 1} />
              ))}
            </div>

            <PaginationNav
              page={leaderboard.page}
              pageSize={leaderboard.pageSize}
              itemCount={leaderboard.items.length}
              totalCount={leaderboard.totalCount}
              hasNextPage={leaderboard.hasNextPage}
              entityLabel="repositories"
              prevHref={
                leaderboard.page > 1
                  ? buildHomeHref(leaderboard.page - 1, category, language)
                  : null
              }
              nextHref={
                leaderboard.hasNextPage
                  ? buildHomeHref(leaderboard.page + 1, category, language)
                  : null
              }
            />
          </section>
        )}
      </main>
    </>
  );
}
