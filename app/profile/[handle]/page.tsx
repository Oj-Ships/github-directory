import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Building2, ExternalLink, FolderGit2, MapPin, Star, Users } from "lucide-react";
import { Header } from "@/src/components/Header";
import { JsonLdScript } from "@/src/components/JsonLdScript";
import { AccountTypeBadge, ProfileAvatar } from "@/src/components/ProfileCard";
import { RepoCard } from "@/src/components/RepoCard";
import { getWorkerDb } from "@/src/db/client";
import { getProfileDetail } from "@/src/db/profile-queries";
import type { Profile } from "@/src/domain/types";
import {
  buildBreadcrumbJsonLd,
  buildProfilePageJsonLd,
  canonicalUrl,
  decodeRouteSegment,
  isSafeHttpUrl,
} from "@/src/lib/seo";

export const dynamic = "force-dynamic";

interface ProfileDetailPageProps {
  params: Promise<{ handle: string }>;
}

const getCachedProfileDetail = cache(async (handle: string) => {
  const db = await getWorkerDb();
  return getProfileDetail(db, handle);
});

function ProfileOverviewCard({ profile }: { profile: Profile }) {
  const displayName = profile.displayName ?? `@${profile.handle}`;

  return (
    <section
      aria-label="Profile overview"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4 sm:gap-5">
          <ProfileAvatar avatarUrl={profile.avatarUrl} displayName={displayName} size={80} />

          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                {displayName}
              </h1>
              <AccountTypeBadge accountType={profile.accountType} />
            </div>

            <p className="text-sm font-medium text-slate-500">@{profile.handle}</p>

            {profile.bio && (
              <p className="max-w-2xl text-sm leading-relaxed text-slate-700">{profile.bio}</p>
            )}

            {(profile.company || profile.location) && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
                {profile.company && (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {profile.company}
                  </span>
                )}
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {profile.location}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {isSafeHttpUrl(profile.htmlUrl) && (
          <a
            href={profile.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <span>View on GitHub</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-4">
        <div className="rounded-xl bg-amber-50/70 p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            Tracked Stars
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-slate-950">
            {profile.trackedStarsSum.toLocaleString("en-US")}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Users className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            GitHub Followers
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-slate-950">
            {profile.followers.toLocaleString("en-US")}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <FolderGit2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Tracked Repositories
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-slate-950">
            {profile.trackedReposCount.toLocaleString("en-US")}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-xs font-medium text-slate-600">Public GitHub Repositories</dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-slate-950">
            {profile.publicRepos.toLocaleString("en-US")}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export async function generateMetadata({ params }: ProfileDetailPageProps): Promise<Metadata> {
  const { handle: rawHandle } = await params;
  const handle = decodeRouteSegment(rawHandle);
  if (!handle) {
    return { title: "Profile Not Found" };
  }

  const detail = await getCachedProfileDetail(handle);
  if (!detail) {
    return { title: "Profile Not Found" };
  }

  const { profile } = detail;
  const displayName = profile.displayName ?? `@${profile.handle}`;
  const title = `${displayName} (@${profile.handle}) — GitHub Profile & Repositories`;
  const description =
    profile.bio ??
    `Explore ${displayName} (@${profile.handle}) on GitPulse: ${profile.trackedReposCount} tracked repositories, ${profile.trackedStarsSum.toLocaleString("en-US")} tracked stars, and ${profile.followers.toLocaleString("en-US")} GitHub followers.`;
  const canonicalPath = `/profile/${encodeURIComponent(profile.handle)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "profile",
      title,
      description,
      url: canonicalUrl(canonicalPath),
      images: isSafeHttpUrl(profile.avatarUrl) ? [profile.avatarUrl] : undefined,
    },
  };
}

export default async function ProfileDetailPage({ params }: ProfileDetailPageProps) {
  const { handle: rawHandle } = await params;
  const handle = decodeRouteSegment(rawHandle);
  if (!handle) {
    notFound();
  }

  const detail = await getCachedProfileDetail(handle);
  if (!detail) {
    notFound();
  }

  const { profile, repositories } = detail;
  const displayName = profile.displayName ?? `@${profile.handle}`;
  const canonicalPath = `/profile/${encodeURIComponent(profile.handle)}`;

  return (
    <>
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Profiles", path: "/profiles" },
          { name: displayName, path: canonicalPath },
        ])}
      />
      <JsonLdScript data={buildProfilePageJsonLd(profile, repositories)} />
      <Header currentPath="/profiles" />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <a href="/" className="hover:text-slate-950 hover:underline">
                Home
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <a href="/profiles" className="hover:text-slate-950 hover:underline">
                Profiles
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-slate-900">
              @{profile.handle}
            </li>
          </ol>
        </nav>

        <ProfileOverviewCard profile={profile} />

        <section aria-label="Tracked repositories" className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-slate-950">
            Tracked Repositories ({repositories.length})
          </h2>

          {repositories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm text-slate-600">
                No tracked repositories are currently indexed for @{profile.handle}.
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {repositories.map((repo, index) => (
                <RepoCard key={repo.id} repo={repo} rank={index + 1} />
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
