import type { Snapshot } from "@/src/domain/types";

interface SnapshotHistoryTableProps {
  snapshots: Snapshot[];
}

function formatDelta(delta: number | null): string {
  if (delta === null) return "—";
  if (delta > 0) return `+${delta.toLocaleString("en-US")}`;
  return delta.toLocaleString("en-US");
}

export function SnapshotHistoryTable({ snapshots }: SnapshotHistoryTableProps) {
  if (snapshots.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
        No daily Snapshot rows have been recorded for this Repository yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-3">
              Snapshot Date (UTC)
            </th>
            <th scope="col" className="px-4 py-3">
              Stars
            </th>
            <th scope="col" className="px-4 py-3">
              Forks
            </th>
            <th scope="col" className="px-4 py-3">
              Daily Star Delta
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 tabular-nums text-slate-800">
          {snapshots.map((snap, index) => {
            const previous = snapshots[index + 1];
            const delta = previous ? snap.stars - previous.stars : null;
            return (
              <tr key={snap.id}>
                <td className="px-4 py-2.5 font-medium text-slate-900">{snap.snapshotDate}</td>
                <td className="px-4 py-2.5">{snap.stars.toLocaleString("en-US")}</td>
                <td className="px-4 py-2.5">{snap.forks.toLocaleString("en-US")}</td>
                <td className="px-4 py-2.5 font-medium text-emerald-700">{formatDelta(delta)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
