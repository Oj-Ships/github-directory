import type { Metadata } from "next";
import { Header } from "@/src/components/Header";
import { JsonLdScript } from "@/src/components/JsonLdScript";
import { PaginationNav } from "@/src/components/PaginationNav";
import { ProfileCard } from "@/src/components/ProfileCard";
import { getWorkerDb } from "@/src/db/client";
import { listProfiles, type ProfileSort } from "@/src/db/profile-queries";
import type { AccountType } from "@/src/domain/types";
import { buildProfileDirectoryJsonLd, canonicalUrl, parsePageParam } from "@/src/lib/seo";

export const dynamic = "force-dynamic";

interface ProfilesPageProps {
  searchParams: Promise<{
    sort?: string;
    type?: string;
    page?: string;
  }>;
}

function parseSort(raw?: string): ProfileSort {
  return raw === "followers" ? "followers" : "tracked-stars";
}

function parseAccountType(raw?: string): AccountType | undefined {
  if (raw === "User" || raw === "Organization") {
    return raw;
  }
  return undefined;
}

function buildProfilesHref({
  sort,
  accountType,
  page,
}: {
  sort: ProfileSort;
  accountType?: AccountType;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (sort !== "tracked-stars") {
    params.set("sort", sort);
  }
  if (accountType) {
    params.set("type", accountType);
  }
  if (page && page > 1) {
    params.set("page", String(page));
  }
  const qs = params.toString();
  return qs ? `/profiles?${qs}` : "/profiles";
}

export async function generateMetadata({ searchParams }: ProfilesPageProps): Promise<Metadata> {
  const params = await searchParams;
  const sort = parseSort(params.sort);
  const accountType = parseAccountType(params.type);

  const scopeLabel = accountType ? `${accountType} Profiles` : "Creators & Organizations";
  const title =
    sort === "followers"
      ? `Most Followed GitHub ${scopeLabel}`
      : `Top GitHub ${scopeLabel} by Tracked Stars`;

  const description =
    sort === "followers"
      ? "Discover the most followed open source developers and organizations on GitHub ranked alongside their tracked repository stars."
      : "Explore top open source creators and organizations ranked by aggregated stars across tracked GitHub repositories.";

  return {
    title,
    description,
    alternates: {
      canonical: "/profiles",
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonicalUrl("/profiles"),
    },
  };
}

export default async function ProfilesPage({ searchParams }: ProfilesPageProps) {
  const params = await searchParams;
  const sort = parseSort(params.sort);
  const accountType = parseAccountType(params.type);
  const page = parsePageParam(params.page);

  const db = await getWorkerDb();
  const leaderboard = await listProfiles(db, {
    sort,
    accountType,
    page,
    pageSize: 24,
  });

  const startRank = (leaderboard.page - 1) * leaderboard.pageSize;
  const directoryJsonLd = buildProfileDirectoryJsonLd(
    leaderboard.items,
    leaderboard.totalCount,
    "/profiles",
    startRank + 1,
  );

  return (
    <>
      <JsonLdScript data={directoryJsonLd} />
      <Header currentPath="/profiles" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Top GitHub Profiles &amp; Open Source Creators
          </h1>
          <p className="max-w-3xl text-base text-slate-600">
            Public developer and organization profiles ranked by aggregated stars across tracked
            repositories or GitHub follower count.
          </p>
        </section>

        <section
          aria-label="Profile leaderboard filters"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildProfilesHref({ sort: "tracked-stars", accountType })}
              aria-current={sort === "tracked-stars" ? "true" : undefined}
              className={
                sort === "tracked-stars"
                  ? "rounded-lg border border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              }
            >
              Top Creators &amp; Orgs (Tracked Stars)
            </a>
            <a
              href={buildProfilesHref({ sort: "followers", accountType })}
              aria-current={sort === "followers" ? "true" : undefined}
              className={
                sort === "followers"
                  ? "rounded-lg border border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              }
            >
              Most Followed on GitHub
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { label: "All", value: undefined },
                { label: "User", value: "User" },
                { label: "Organization", value: "Organization" },
              ] as const
            ).map((option) => {
              const isSelected = accountType === option.value;
              return (
                <a
                  key={option.label}
                  href={buildProfilesHref({ sort, accountType: option.value })}
                  aria-current={isSelected ? "true" : undefined}
                  className={
                    isSelected
                      ? "rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white"
                      : "rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                  }
                >
                  {option.label}
                </a>
              );
            })}
          </div>
        </section>

        {leaderboard.items.length === 0 ? (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="text-lg font-semibold text-slate-900">No profiles found</h2>
            <p className="mt-1 text-sm text-slate-600">
              Try clearing active filters or run the daily sync pipeline to populate D1.
            </p>
          </section>
        ) : (
          <section aria-label="Profile leaderboard" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {leaderboard.items.map((profile, index) => (
                <ProfileCard key={profile.id} profile={profile} rank={startRank + index + 1} />
              ))}
            </div>

            <PaginationNav
              page={leaderboard.page}
              pageSize={leaderboard.pageSize}
              itemCount={leaderboard.items.length}
              totalCount={leaderboard.totalCount}
              hasNextPage={leaderboard.hasNextPage}
              entityLabel="profiles"
              prevHref={
                leaderboard.page > 1
                  ? buildProfilesHref({ sort, accountType, page: leaderboard.page - 1 })
                  : null
              }
              nextHref={
                leaderboard.hasNextPage
                  ? buildProfilesHref({ sort, accountType, page: leaderboard.page + 1 })
                  : null
              }
            />
          </section>
        )}
      </main>
    </>
  );
}
