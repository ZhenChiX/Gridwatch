// Audit a fixed retrospective interval from a grouped Gridwatch file on stdin.
// The caller must verify completeness through the end using the data branch.
import { text } from "node:stream/consumers";
import { checkPayload } from "../src/live.ts";
import { prior, day } from "../src/history.ts";
import { interval } from "../src/collector.ts";
import { keys } from "../src/model.ts";

const end = Date.parse(process.argv[2]);
if (!Number.isFinite(end)) throw Error("Supply an ISO end time with timezone");
const file = checkPayload(JSON.parse(await text(process.stdin)));
const start = end - day;
const frames = [...prior(file), file].filter(
  (f) => f.checked >= start && f.checked < end,
);
if (frames[0]?.checked !== start)
  throw Error("Expected a check at the start of the audit window");
const gaps = frames.map((f, i) => (frames[i + 1]?.checked ?? end) - f.checked);
const active = frames.reduce(
  (n, f, i) =>
    n +
    (keys.every((k) => f.feeds[k].state === "ok")
      ? Math.min(gaps[i], 3 * interval)
      : 0),
  0,
);
const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
};
console.log(
  JSON.stringify(
    {
      start: new Date(start),
      end: new Date(end),
      checks: frames.length,
      target: day / interval,
      allFeeds: frames.filter((f) =>
        keys.every((k) => f.feeds[k].state === "ok"),
      ).length,
      longestBetweenChecksMinutes:
        frames.length > 1 ? Math.max(...gaps.slice(0, -1)) / 60000 : null,
      freshMinutes: active / 60000,
      freshPercent: (100 * active) / day,
      byProvider: Object.fromEntries(
        keys.map((k) => {
          const good = frames
            .map((f) => f.feeds[k])
            .filter((f) => f.state === "ok");
          return [
            k,
            {
              good: good.length,
              empty: good.filter((f) => f.rows.length === 0).length,
              medianMs: median(good.map((f) => f.elapsedMs)),
            },
          ];
        }),
      ),
    },
    null,
    2,
  ),
);
