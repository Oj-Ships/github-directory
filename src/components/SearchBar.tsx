import { Search } from "lucide-react";

interface SearchBarProps {
  defaultValue?: string;
}

export function SearchBar({ defaultValue = "" }: SearchBarProps) {
  return (
    <search>
      <form
        action="/search"
        method="GET"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
      >
        <label htmlFor="directory-search-input" className="sr-only">
          Search repositories, topics, or GitHub handles
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="directory-search-input"
            name="q"
            type="search"
            defaultValue={defaultValue}
            maxLength={100}
            placeholder="Search repositories, descriptions, topics, or handles (e.g. mcp, rust, vercel)"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Search Directory
        </button>
      </form>
    </search>
  );
}
