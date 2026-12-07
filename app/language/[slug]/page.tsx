import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Header } from "@/src/components/Header";
import { JsonLdScript } from "@/src/components/JsonLdScript";
import { PaginationNav } from "@/src/components/PaginationNav";
import { RepoCard } from "@/src/components/RepoCard";
import { getWorkerDb } from "@/src/db/client";
import { getLanguageOverview } from "@/src/db/repo-queries";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildPaginatedPath,
  canonicalUrl,
  decodeRouteSegment,
  parsePageParam,
} from "@/src/lib/seo";

export const dynamic = "force-dynamic";

interface LanguagePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

const loadLanguageOverview = cache(async (slug: string, page: number) => {
  const db = await getWorkerDb();
  return getLanguageOverview(db, slug, { page, pageSize: 25 });
});

export async function generateMetadata({
  params,
  searchParams,
}: LanguagePageProps): Promise<Metadata> {
  const [{ slug: rawSlug }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const slug = decodeRouteSegment(rawSlug);
  if (!slug) {
    return { title: "Language Not Found" };
  }

  const page = parsePageParam(resolvedSearchParams.page);
  const overview = await loadLanguageOverview(slug, page);
  if (!overview) {
    return { title: "Language Not Found" };
  }

  const canonicalPath = `/language/${encodeURIComponent(overview.languageSlug)}`;
  const title = `Top ${overview.languageName} Repositories on GitHub`;
  const description = `Explore the ${overview.totalCount.toLocaleString("en-US")} most starred ${overview.languageName} open source repositories tracked on GitPulse.`;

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

export default async function LanguagePage({ params, searchParams }: LanguagePageProps) {
  const [{ slug: rawSlug }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const slug = decodeRouteSegment(rawSlug);
  if (!slug) {
    notFound();
  }

  const page = parsePageParam(resolvedSearchParams.page);
  const overview = await loadLanguageOverview(slug, page);
  if (!overview) {
    notFound();
  }

  const basePath = `/language/${encodeURIComponent(overview.languageSlug)}`;
  const startRank = (overview.page - 1) * overview.pageSize;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: overview.languageName, path: basePath },
  ]);
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: `Top ${overview.languageName} Repositories`,
    description: `All-time most starred ${overview.languageName} repositories tracked on GitPulse.`,
    path: basePath,
    items: overview.repositories,
    totalCount: overview.totalCount,
    startPosition: startRank + 1,
  });

  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd} />
      <JsonLdScript data={collectionJsonLd} />
      <Header currentPath="/language" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <a href="/" className="hover:text-slate-950 hover:underline">
                Home
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-slate-900">
              {overview.languageName}
            </li>
          </ol>
        </nav>

        <section className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Top {overview.languageName} Repositories
          </h1>
          <p className="max-w-3xl text-base text-slate-600">
            All-time most starred {overview.languageName} repositories across{" "}
            {overview.totalCount.toLocaleString("en-US")} tracked GitHub repositories, ranked from
            official GitHub metadata.
          </p>
        </section>

        {overview.repositories.length === 0 ? (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="text-lg font-semibold text-slate-900">No repositories on this page</h2>
            <p className="mt-1 text-sm text-slate-600">
              <a href={basePath} className="font-medium text-emerald-700 hover:underline">
                Return to page 1
              </a>{" "}
              for {overview.languageName} repositories.
            </p>
          </section>
        ) : (
          <section aria-label="Language leaderboard" className="space-y-4">
            <div className="grid gap-4">
              {overview.repositories.map((repo, index) => (
                <RepoCard key={repo.id} repo={repo} rank={startRank + index + 1} />
              ))}
            </div>

            <PaginationNav
              page={overview.page}
              pageSize={overview.pageSize}
              itemCount={overview.repositories.length}
              totalCount={overview.totalCount}
              hasNextPage={overview.hasNextPage}
              entityLabel="repositories"
              prevHref={
                overview.page > 1 ? buildPaginatedPath(basePath, overview.page - 1) : null
              }
              nextHref={
                overview.hasNextPage ? buildPaginatedPath(basePath, overview.page + 1) : null
              }
            />
          </section>
        )}
      </main>
    </>
  );
}
