interface PaginationNavProps {
  page: number;
  pageSize: number;
  itemCount: number;
  totalCount: number;
  hasNextPage: boolean;
  entityLabel: string;
  prevHref: string | null;
  nextHref: string | null;
}

export function PaginationNav({
  page,
  pageSize,
  itemCount,
  totalCount,
  hasNextPage,
  entityLabel,
  prevHref,
  nextHref,
}: PaginationNavProps) {
  const startRank = (page - 1) * pageSize;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          Showing {startRank + 1}–{startRank + itemCount} of{" "}
          {totalCount.toLocaleString("en-US")} tracked {entityLabel}
        </span>
        <span>Page {page}</span>
      </div>

      {(page > 1 || hasNextPage) && (
        <nav aria-label="Pagination" className="flex items-center justify-between pt-2">
          {page > 1 && prevHref ? (
            <a
              href={prevHref}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Previous
            </a>
          ) : (
            <span />
          )}
          {hasNextPage && nextHref && (
            <a
              href={nextHref}
              className="rounded-lg border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Next Page
            </a>
          )}
        </nav>
      )}
    </div>
  );
}
