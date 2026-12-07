import { ExternalLink, GitFork, Scale, Star } from "lucide-react";
import { formatCompactCount } from "@/src/domain/format";
import type { Repository } from "@/src/domain/types";
import { isSafeHttpUrl } from "@/src/lib/seo";

interface RepoCardProps {
  repo: Repository;
  rank: number;
}

export function RepoCard({ repo, rank }: RepoCardProps) {
  const detailHref = `/repo/${encodeURIComponent(repo.ownerHandle)}/${encodeURIComponent(repo.name)}`;
  const ownerHref = `/profile/${encodeURIComponent(repo.ownerHandle)}`;

  return (
    <article className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700">
              #{rank}
            </span>
            <a href={ownerHref} className="font-medium text-slate-600 hover:text-slate-950 hover:underline">
              {repo.ownerHandle}
            </a>
            {repo.isArchived && (
              <span className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                Archived
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-slate-950">
            <a href={detailHref} className="hover:text-emerald-700 hover:underline">
              {repo.fullName}
            </a>
          </h2>
        </div>

        <div className="flex items-center gap-3 text-sm font-semibold tabular-nums">
          <span
            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-amber-900"
            title={`${repo.stars.toLocaleString("en-US")} stars`}
          >
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
            <span>{formatCompactCount(repo.stars)}</span>
          </span>
          <span
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700"
            title={`${repo.forks.toLocaleString("en-US")} forks`}
          >
            <GitFork className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>{formatCompactCount(repo.forks)}</span>
          </span>
        </div>
      </header>

      <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
        {repo.description ?? "No repository description provided on GitHub."}
      </p>

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          {repo.primaryLanguage && repo.languageSlug && (
            <a
              href={`/language/${encodeURIComponent(repo.languageSlug)}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-800 hover:border-slate-300"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              {repo.primaryLanguage}
            </a>
          )}
          {repo.licenseSpdx && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              {repo.licenseSpdx}
            </span>
          )}
          {repo.categories?.map((cat) => (
            <a
              key={cat.slug}
              href={`/category/${encodeURIComponent(cat.slug)}`}
              className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 hover:bg-emerald-100"
            >
              {cat.name}
            </a>
          ))}
        </div>

        {isSafeHttpUrl(repo.htmlUrl) && (
          <a
            href={repo.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-950"
          >
            <span>GitHub</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </footer>
    </article>
  );
}
