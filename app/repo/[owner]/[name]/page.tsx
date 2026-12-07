import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AlertCircle, Calendar, ExternalLink, GitFork, Globe, Scale, Star } from "lucide-react";
import { Header } from "@/src/components/Header";
import { JsonLdScript } from "@/src/components/JsonLdScript";
import { RepoCard } from "@/src/components/RepoCard";
import { SnapshotHistoryTable } from "@/src/components/SnapshotHistoryTable";
import { SnapshotTrendNotice } from "@/src/components/SnapshotTrendNotice";
import { getWorkerDb } from "@/src/db/client";
import { getRepositoryDetail } from "@/src/db/repo-queries";
import { formatCompactCount, formatUtcDate } from "@/src/domain/format";
import type { Category, Repository } from "@/src/domain/types";
import {
  buildBreadcrumbJsonLd,
  buildSoftwareApplicationJsonLd,
  canonicalUrl,
  decodeRouteSegment,
  isSafeHttpUrl,
} from "@/src/lib/seo";

export const dynamic = "force-dynamic";

interface RepoDetailPageProps {
  params: Promise<{ owner: string; name: string }>;
}

const loadRepositoryDetail = cache(async (owner: string, name: string) => {
  const db = await getWorkerDb();
  return getRepositoryDetail(db, owner, name);
});

function RepositorySummaryCard({
  repository,
  categories,
}: {
  repository: Repository;
  categories: Category[];
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <a
              href={`/profile/${encodeURIComponent(repository.ownerHandle)}`}
              className="font-medium hover:text-slate-950 hover:underline"
            >
              {repository.ownerHandle}
            </a>
            {repository.isArchived && (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                Archived
              </span>
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            {repository.fullName}
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-slate-600">
            {repository.description ?? "No repository description provided on GitHub."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSafeHttpUrl(repository.htmlUrl) && (
            <a
              href={repository.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              <span>View on GitHub</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
          {isSafeHttpUrl(repository.homepageUrl) && (
            <a
              href={repository.homepageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <Globe className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Homepage</span>
            </a>
          )}
        </div>
      </header>

      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg bg-amber-50 p-3">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            Stars
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-amber-950">
            {repository.stars.toLocaleString("en-US")}{" "}
            <span className="text-xs font-medium text-amber-800">
              ({formatCompactCount(repository.stars)})
            </span>
          </dd>
        </div>

        <div className="rounded-lg bg-slate-100 p-3">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <GitFork className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Forks
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {repository.forks.toLocaleString("en-US")}
          </dd>
        </div>

        <div className="rounded-lg bg-slate-100 p-3">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <AlertCircle className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Open Issues
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {repository.openIssues.toLocaleString("en-US")}
          </dd>
        </div>

        <div className="rounded-lg bg-slate-100 p-3">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Scale className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            License
          </dt>
          <dd className="mt-1 text-lg font-semibold text-slate-900">
            {repository.licenseSpdx ?? "Unspecified"}
          </dd>
        </div>
      </dl>

      <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Primary Language
          </dt>
          <dd className="mt-1 font-medium text-slate-900">
            {repository.primaryLanguage && repository.languageSlug ? (
              <a
                href={`/language/${encodeURIComponent(repository.languageSlug)}`}
                className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                {repository.primaryLanguage}
              </a>
            ) : (
              <span className="text-slate-500">Unspecified</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
            GitHub Created
          </dt>
          <dd className="mt-1 inline-flex items-center gap-1.5 font-medium text-slate-900">
            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {formatUtcDate(repository.githubCreatedAt)}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Last Pushed
          </dt>
          <dd className="mt-1 inline-flex items-center gap-1.5 font-medium text-slate-900">
            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {formatUtcDate(repository.githubPushedAt)}
          </dd>
        </div>
      </dl>

      {(categories.length > 0 || repository.topics.length > 0) && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          {categories.map((cat) => (
            <a
              key={cat.slug}
              href={`/category/${encodeURIComponent(cat.slug)}`}
              className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              {cat.name}
            </a>
          ))}
          {repository.topics.map((topic) => (
            <span
              key={topic}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              #{topic}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

export async function generateMetadata({ params }: RepoDetailPageProps): Promise<Metadata> {
  const { owner: rawOwner, name: rawName } = await params;
  const owner = decodeRouteSegment(rawOwner);
  const name = decodeRouteSegment(rawName);
  if (!owner || !name) {
    return { title: "Repository Not Found" };
  }

  const detail = await loadRepositoryDetail(owner, name);
  if (!detail) {
    return { title: "Repository Not Found" };
  }

  const { repository } = detail;
  const canonicalPath = `/repo/${encodeURIComponent(repository.ownerHandle)}/${encodeURIComponent(repository.name)}`;
  const starsText = repository.stars.toLocaleString("en-US");
  const title = `${repository.fullName} — ${starsText} Stars on GitHub`;
  const description =
    repository.description ??
    `Metadata, daily Snapshot history, and open source metrics for ${repository.fullName} (${starsText} stars).`;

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

export default async function RepoDetailPage({ params }: RepoDetailPageProps) {
  const { owner: rawOwner, name: rawName } = await params;
  const owner = decodeRouteSegment(rawOwner);
  const name = decodeRouteSegment(rawName);
  if (!owner || !name) {
    notFound();
  }

  const detail = await loadRepositoryDetail(owner, name);
  if (!detail) {
    notFound();
  }

  const { repository, categories, snapshots, relatedRepositories } = detail;
  const canonicalPath = `/repo/${encodeURIComponent(repository.ownerHandle)}/${encodeURIComponent(repository.name)}`;
  const primaryCategory = categories[0];

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    primaryCategory
      ? [
          { name: "Home", path: "/" },
          {
            name: primaryCategory.name,
            path: `/category/${encodeURIComponent(primaryCategory.slug)}`,
          },
          { name: repository.fullName, path: canonicalPath },
        ]
      : [
          { name: "Home", path: "/" },
          { name: repository.fullName, path: canonicalPath },
        ],
  );
  const softwareJsonLd = buildSoftwareApplicationJsonLd(repository);

  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd} />
      <JsonLdScript data={softwareJsonLd} />
      <Header currentPath="/repo" />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <a href="/" className="hover:text-slate-950 hover:underline">
                Home
              </a>
            </li>
            {primaryCategory && (
              <>
                <li aria-hidden="true">/</li>
                <li>
                  <a
                    href={`/category/${encodeURIComponent(primaryCategory.slug)}`}
                    className="hover:text-slate-950 hover:underline"
                  >
                    {primaryCategory.name}
                  </a>
                </li>
              </>
            )}
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-slate-900">
              {repository.fullName}
            </li>
          </ol>
        </nav>

        <RepositorySummaryCard repository={repository} categories={categories} />

        <section aria-labelledby="snapshot-history-heading" className="space-y-4">
          <h2 id="snapshot-history-heading" className="text-xl font-bold text-slate-950">
            Daily Snapshot History
          </h2>
          <SnapshotTrendNotice snapshotCount={snapshots.length} />
          <SnapshotHistoryTable snapshots={snapshots} />
        </section>

        {relatedRepositories.length > 0 && (
          <section aria-labelledby="related-repositories-heading" className="space-y-4">
            <h2 id="related-repositories-heading" className="text-xl font-bold text-slate-950">
              Related Repositories
            </h2>
            <div className="grid gap-4">
              {relatedRepositories.map((related, index) => (
                <RepoCard key={related.id} repo={related} rank={index + 1} />
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
