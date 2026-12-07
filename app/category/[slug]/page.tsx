import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/src/components/Header";
import { JsonLdScript } from "@/src/components/JsonLdScript";
import { PaginationNav } from "@/src/components/PaginationNav";
import { RepoCard } from "@/src/components/RepoCard";
import { getWorkerDb } from "@/src/db/client";
import { listRepositories } from "@/src/db/queries";
import { CATEGORIES, getCategoryBySlug } from "@/src/domain/taxonomy";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildPaginatedPath,
  canonicalUrl,
  decodeRouteSegment,
  parsePageParam,
} from "@/src/lib/seo";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeRouteSegment(rawSlug);
  const category = slug ? getCategoryBySlug(slug) : undefined;
  if (!category) {
    return { title: "Category Not Found" };
  }

  const canonicalPath = `/category/${encodeURIComponent(category.slug)}`;
  const title = `Top ${category.name} Repositories on GitHub`;

  return {
    title,
    description: category.description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      title,
      description: category.description,
      url: canonicalUrl(canonicalPath),
    },
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ slug: rawSlug }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const slug = decodeRouteSegment(rawSlug);
  const category = slug ? getCategoryBySlug(slug) : undefined;
  if (!category) {
    notFound();
  }

  const page = parsePageParam(resolvedSearchParams.page);
  const db = await getWorkerDb();
  const leaderboard = await listRepositories(db, {
    category: category.slug,
    page,
    pageSize: 25,
  });

  const basePath = `/category/${encodeURIComponent(category.slug)}`;
  const startRank = (leaderboard.page - 1) * leaderboard.pageSize;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: category.name, path: basePath },
  ]);
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: `Top ${category.name} Repositories`,
    description: category.description,
    path: basePath,
    items: leaderboard.items,
    totalCount: leaderboard.totalCount,
    startPosition: startRank + 1,
  });

  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd} />
      <JsonLdScript data={collectionJsonLd} />
      <Header currentPath="/category" />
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
              {category.name}
            </li>
          </ol>
        </nav>

        <section className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Top {category.name} Repositories
          </h1>
          <p className="max-w-3xl text-base text-slate-600">{category.description}</p>
        </section>

        <nav
          aria-label="Category directory"
          className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4"
        >
          {CATEGORIES.map((item) => {
            const isActive = item.slug === category.slug;
            return (
              <a
                key={item.slug}
                href={`/category/${encodeURIComponent(item.slug)}`}
                aria-current={isActive ? "page" : undefined}
                className={
                  isActive
                    ? "rounded-lg border border-emerald-700 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                    : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                }
              >
                {item.name}
              </a>
            );
          })}
        </nav>

        {leaderboard.items.length === 0 ? (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="text-lg font-semibold text-slate-900">
              No repositories indexed in this Category yet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Run the daily Sync Run pipeline to populate repositories matching {category.name}.
            </p>
          </section>
        ) : (
          <section aria-label="Category leaderboard" className="space-y-4">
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
                leaderboard.page > 1 ? buildPaginatedPath(basePath, leaderboard.page - 1) : null
              }
              nextHref={
                leaderboard.hasNextPage ? buildPaginatedPath(basePath, leaderboard.page + 1) : null
              }
            />
          </section>
        )}
      </main>
    </>
  );
}
