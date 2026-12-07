import type { Metadata } from "next";
import { Header } from "@/src/components/Header";
import { JsonLdScript } from "@/src/components/JsonLdScript";
import { ProfileCard } from "@/src/components/ProfileCard";
import { RepoCard } from "@/src/components/RepoCard";
import { SearchBar } from "@/src/components/SearchBar";
import { getWorkerDb } from "@/src/db/client";
import { searchDirectory } from "@/src/db/search-queries";
import { buildSearchResultsJsonLd, canonicalUrl } from "@/src/lib/seo";

export const dynamic = "force-dynamic";

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 100) ?? "";
  const title = query ? `Search results for "${query}"` : "Search GitHub Repositories & Profiles";
  const description =
    "Search tracked open source GitHub repositories, AI skills, developer tools, topics, and creator profiles on GitPulse.";

  return {
    title,
    description,
    alternates: {
      canonical: "/search",
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonicalUrl("/search"),
    },
    robots: query
      ? {
          index: false,
          follow: true,
        }
      : {
          index: true,
          follow: true,
        },
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const rawQuery = params.q ?? "";
  const db = await getWorkerDb();
  const results = await searchDirectory(db, rawQuery, 25);

  return (
    <>
      <JsonLdScript data={buildSearchResultsJsonLd(results.query)} />
      <Header currentPath="/search" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Search GitPulse Directory
          </h1>
          <p className="text-base text-slate-600">
            Find repositories, topics, and public GitHub profiles indexed in D1.
          </p>
        </section>

        <SearchBar defaultValue={results.query} />

        {!results.query ? (
          <section className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Enter a keyword, topic (such as <code>mcp</code> or <code>ai-agents</code>), or GitHub
            handle above.
          </section>
        ) : (
          <div className="space-y-8">
            <section aria-label="Matching repositories" className="space-y-4">
              <h2 className="text-xl font-semibold text-slate-950">
                Repositories ({results.repositories.length})
              </h2>
              {results.repositories.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
                  No repositories matched &ldquo;{results.query}&rdquo;.
                </p>
              ) : (
                <div className="grid gap-4">
                  {results.repositories.map((repo, index) => (
                    <RepoCard key={repo.id} repo={repo} rank={index + 1} />
                  ))}
                </div>
              )}
            </section>

            <section aria-label="Matching profiles" className="space-y-4">
              <h2 className="text-xl font-semibold text-slate-950">
                Profiles ({results.profiles.length})
              </h2>
              {results.profiles.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
                  No profiles matched &ldquo;{results.query}&rdquo;.
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {results.profiles.map((profile, index) => (
                    <ProfileCard key={profile.id} profile={profile} rank={index + 1} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  );
}
