import { Flame, Search } from "lucide-react";

interface HeaderProps {
  currentPath?: "/" | "/profiles" | "/search" | "/category" | "/language" | "/repo";
}

const NAV_ITEMS = [
  { href: "/", label: "Top Repositories", match: "/" as const },
  { href: "/category/ai-skills-mcp", label: "AI Skills & MCP", match: "/category" as const },
  { href: "/profiles", label: "Profiles", match: "/profiles" as const },
];

export function Header({ currentPath = "/" }: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-950"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-emerald-400">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>GitPulse</span>
          </a>

          <nav aria-label="Primary">
            <ul className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
              {NAV_ITEMS.map((item) => {
                const isActive = currentPath === item.match;
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={
                        isActive
                          ? "inline-flex items-center rounded-md border border-slate-900 bg-slate-900 px-3 py-1.5 text-white underline decoration-emerald-400 decoration-2 underline-offset-4"
                          : "inline-flex items-center rounded-md px-3 py-1.5 text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                      }
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <search>
          <form action="/search" method="GET" className="flex items-center gap-2">
            <label htmlFor="header-repo-search" className="sr-only">
              Search repositories and profiles
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="header-repo-search"
                name="q"
                type="search"
                maxLength={100}
                placeholder="Search repos, topics, handles..."
                className="w-56 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none sm:w-64"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Search
            </button>
          </form>
        </search>
      </div>
    </header>
  );
}
