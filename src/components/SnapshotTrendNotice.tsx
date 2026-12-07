import { Clock } from "lucide-react";

interface SnapshotTrendNoticeProps {
  snapshotCount: number;
}

export function SnapshotTrendNotice({ snapshotCount }: SnapshotTrendNoticeProps) {
  return (
    <aside
      aria-label="Velocity Window notice"
      className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950"
    >
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-medium">
          Daily Snapshot tracking active ({snapshotCount}{" "}
          {snapshotCount === 1 ? "day" : "days"} recorded)
        </p>
        <p className="text-sky-900">
          Each daily Sync Run records a point-in-time Snapshot of stars and forks. As
          multi-day history accumulates, these rows will power 1d, 7d, 30d, and 365d
          Velocity Window deltas.
        </p>
      </div>
    </aside>
  );
}
