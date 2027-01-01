import { Clock3, RefreshCw, Activity } from "lucide-react";
import { describe } from "./failure";
import { keys, stamp, type Key } from "./model";
import type { useReports } from "./useReports";

export type Health = ReturnType<typeof useReports>["health"];

export function CheckAgain({ health }: { health: Health }) {
  return (
    <button
      className="retryFile"
      onClick={health.retry}
      disabled={health.blocked}
    >
      <RefreshCw aria-hidden />
      {health.loading
        ? "Checking…"
        : health.blocked
          ? "Check paused"
          : "Check again"}
    </button>
  );
}
export function lastResult(health: Health, key: Key) {
  const feed = health.feeds?.[key];
  if (!feed) return health.loading ? "Checking" : "Unknown";
  if (feed.issue)
    return (
      describe(feed.issue) +
      (feed.issue.retryAt && feed.issue.retryAt > health.clock
        ? " · paused until " + stamp(feed.issue.retryAt)
        : "")
    );
  if (feed.state === "unavailable") return "Unavailable";
  return "Reported at last check";
}
export function CollectionHealth({
  health,
  checked,
}: {
  health: Health;
  checked: number;
}) {
  const { feeds, issue, attempt, stale, age, clock, retryAfter } = health;
  const count = keys.filter((k) => feeds?.[k].state === "ok").length;
  return (
    <section className="collectionHealth" aria-label="Update diagnostics">
      <strong>
        <Clock3 aria-hidden />
        {stale
          ? "Gridwatch update delayed"
          : !checked
            ? "Gridwatch file"
            : "Last Gridwatch collection"}
      </strong>
      {checked > 0 && (
        <div>
          {stamp(checked)} · {age}
        </div>
      )}
      {feeds && <div>{count} of 3 feeds reported at that collection.</div>}
      {stale && (
        <div>
          Totals expire after 45 minutes. A delay here cannot tell us whether a
          utility map is online.
        </div>
      )}
      <div className="deliveryState" role="status">
        {attempt > 0 && (
          <>
            Page check · {stamp(attempt)}
            <br />
          </>
        )}
        {health.loading
          ? "Looking for an update…"
          : issue
            ? "Shared file · " +
              describe(issue) +
              "." +
              (checked && !stale
                ? " Keeping the last verified data until it expires."
                : "")
            : stale
              ? "File received. No newer collection found."
              : "Shared file received and validated."}
        {retryAfter > clock && (
          <div>Next check available after {stamp(retryAfter)}.</div>
        )}
      </div>
      <div className="healthActions">
        <CheckAgain health={health} />
        <a href="#status">
          <Activity className="linkArrow" aria-hidden /> System status
        </a>
      </div>
    </section>
  );
}
