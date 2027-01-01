import { interval, expired, type Live, type Feed } from "./collector.ts";
import { prior, day, type WindowFile } from "./history.ts";
import { describe } from "./failure.ts";
import { keys, sum } from "./model.ts";

export function feedLabel(feed: Feed) {
  if (feed.paused) return "Paused";
  if (feed.issue) return describe(feed.issue);
  return feed.state === "ok" ? "OK" : "Unavailable";
}
export const minute = 60000;
export function condition(file: Live, now: number) {
  if (expired(file.checked, now)) return "Expired";
  const n = keys.filter((k) => file.feeds[k].state === "ok").length;
  if (!n) return "Feeds unavailable";
  if (now - file.checked >= 2 * interval) return "Overdue";
  return n === keys.length ? "Current" : "Partial coverage";
}
export function monitor(file: WindowFile | null, now: number) {
  const frames = file
    ? [...prior(file), file].filter((f) => f.checked > now - day)
    : [];
  const slots = Array.from({ length: 96 }, () => ({ total: 0, failures: 0 }));
  const records = frames
    .map((frame, i) => {
      const prev = frames[i - 1];
      const gap = prev ? frame.checked - prev.checked : null;
      const count = keys.filter((k) => frame.feeds[k].state === "ok").length;
      const slot =
        slots[95 - Math.max(0, Math.floor((now - frame.checked) / interval))];
      slot.total++;
      if (count < 3) slot.failures++;
      const events: string[] = [];
      if (gap && gap >= 2 * interval) events.push("Collection gap");
      for (const k of keys) {
        const f = frame.feeds[k],
          before = prev?.feeds[k];
        const name = k.toUpperCase();
        if (f.state !== "ok") events.push(name + " · " + feedLabel(f));
        else if (before?.state === "unavailable")
          events.push(name + " recovered");
        else if (before && gap && gap < 2 * interval) {
          const a = sum(before.rows).reports,
            b = sum(f.rows).reports;
          if (Math.abs(a - b) >= 25 && Math.max(a, b) >= 3 * Math.min(a, b))
            events.push(name + " · sharp " + (b > a ? "rise" : "drop"));
        }
      }
      return { frame, count, gap, events };
    })
    .reverse();
  return {
    records,
    slots,
    largest: records.reduce((max, r) => Math.max(max, r.gap ?? 0), 0),
  };
}

export function logCsv(records: ReturnType<typeof monitor>["records"]) {
  const header = [
    "collected_utc",
    "gap_seconds",
    "feeds_ok",
    ...keys.flatMap((k) => [k, k + "_ms", k + "_retry_utc"]),
    "notes",
  ];
  return [
    header,
    ...records.map(({ frame, count, gap, events }) => [
      new Date(frame.checked).toISOString(),
      gap === null ? "" : Math.round(gap / 1000),
      count,
      ...keys.flatMap((k) => {
        const f = frame.feeds[k];
        return [
          feedLabel(f),
          f.elapsedMs ?? "",
          f.issue?.retryAt ? new Date(f.issue.retryAt).toISOString() : "",
        ];
      }),
      events.join(" / "),
    ]),
  ]
    .map((line) => line.join(","))
    .join("\r\n");
}
