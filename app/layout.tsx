import type { Metadata } from "next";
import { getSiteUrl } from "@/src/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "GitPulse — Most Starred GitHub Repositories & Open Source Directory",
    template: "%s | GitPulse",
  },
  description:
    "Explore the highest-starred GitHub repositories, AI skills and MCP servers, developer tools, and open source profiles ranked daily from official GitHub metadata.",
  openGraph: {
    type: "website",
    siteName: "GitPulse",
    title: "GitPulse — Most Starred GitHub Repositories & Open Source Directory",
    description:
      "Curated GitHub repository leaderboards by category, language, and creator profile.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 antialiased">
        <div className="flex-1">{children}</div>
        <footer className="mt-16 border-t border-slate-200 bg-white py-8 text-sm text-slate-600">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
            <p>
              GitPulse indexes public GitHub repository metadata via official APIs and records daily
              star snapshots.
            </p>
            <nav aria-label="Footer" className="flex flex-wrap gap-4 font-medium">
              <a href="/" className="hover:text-slate-950">
                Top Repositories
              </a>
              <a href="/category/ai-skills-mcp" className="hover:text-slate-950">
                AI Skills &amp; MCP
              </a>
              <a href="/profiles" className="hover:text-slate-950">
                Profiles
              </a>
              <a href="/search" className="hover:text-slate-950">
                Search
              </a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
