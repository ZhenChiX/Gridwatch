import { interval, type Live } from "./collector.ts";
import { workerUrl } from "./delivery.ts";
import { request, decode } from "./failure.ts";
import { day, observation } from "./history.ts";
import { checkPayload } from "./live.ts";
import { sum } from "./model.ts";

export type Point = {
  checked: number;
  reporting: number;
  reports: number | null;
  affected: number | null;
};
export type Measure = "affected" | "reports";
export function summarizeFrame(frame: Live): Point {
  const { checked, available, rows } = observation(frame);
  return {
    checked,
    reporting: available.length,
    ...(available.length ? sum(rows) : { affected: null, reports: null }),
  };
}

export function differences(points: Point[], metric: Measure) {
  return points.map((p, i) => {
    const prev = points[i - 1];
    const gap = !!prev && p.checked - prev.checked >= 2 * interval;
    const a = prev?.[metric],
      b = p[metric];
    const delta =
      prev?.reporting === 3 &&
      p.reporting === 3 &&
      !gap &&
      a != null &&
      b != null
        ? b - a
        : null;
    const sharp =
      delta !== null &&
      Math.abs(delta) >= 25 &&
      Math.max(a!, b!) >= 3 * Math.min(a!, b!);
    return { ...p, gap, delta, sharp };
  });
}

const zone = "America/Los_Angeles";
const dateFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: zone,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
export const pacificDay = (time: number) => dateFmt.format(time);
export const timeLabel = (time: number) => timeFmt.format(time);
// Pacific midnight can be UTC-7 or UTC-8. Resolve both boundaries independently.
export function bounds(date: string, now = Date.now()) {
  const utc = Date.parse(date + "T00:00:00Z");
  if (
    !Number.isFinite(utc) ||
    new Date(utc).toISOString().slice(0, 10) !== date
  )
    throw Error("Invalid date");
  function midnight(t: number) {
    const seven = t + 7 * 3600000;
    return pacificDay(seven) === new Date(t).toISOString().slice(0, 10)
      ? seven
      : seven + 3600000;
  }
  const from = midnight(utc),
    to = Math.min(now + 1, midnight(utc + day));
  if (from < 0 || from >= to) throw Error("Date out of range");
  return { from, to };
}
export function parsePage(
  data: { items: Point[]; nextTo: number | null },
  from: number,
  to: number,
) {
  if (!Array.isArray(data?.items) || data.items.length > 96)
    throw Error("Bad history");
  let ceiling = to;
  for (const p of data.items) {
    if (
      !Number.isSafeInteger(p?.checked) ||
      p.checked < from ||
      p.checked >= ceiling ||
      !Number.isInteger(p.reporting) ||
      p.reporting < 0 ||
      p.reporting > 3 ||
      ![p.affected, p.reports].every((v) =>
        p.reporting
          ? v !== null && Number.isSafeInteger(v) && v >= 0
          : v === null,
      )
    )
      throw Error("Invalid snapshot index");
    ceiling = p.checked;
  }
  if (
    data.nextTo !== null &&
    (data.items.length !== 96 || data.nextTo !== ceiling)
  )
    throw Error("Invalid cursor");
  return data;
}
export async function readDay(date: string) {
  const { from, to } = bounds(date);
  const list: Point[] = [];
  let cursor = to;
  // A 25-hour Pacific day has 100 nominal slots. Allow one extra page.
  for (let n = 0; n < 2; n++) {
    const res = await request(
      new URL(`/api/v1/history?from=${from}&to=${cursor}&limit=96`, workerUrl)
        .href,
    );
    const page = await decode(async () =>
      parsePage(await res.json(), from, cursor),
    );
    list.push(...page.items);
    if (page.nextTo === null) return list.reverse();
    cursor = page.nextTo;
  }
  throw Error("History exceeds daily budget");
}
export function verifyFrame(value: unknown, p: Point) {
  const frame = checkPayload(value),
    totals = summarizeFrame(frame);
  if (
    frame.checked !== p.checked ||
    totals.reporting !== p.reporting ||
    totals.affected !== p.affected ||
    totals.reports !== p.reports
  )
    throw Error("Snapshot mismatch");
  return frame;
}
export async function readFrame(p: Point) {
  const res = await request(
    new URL("/api/v1/snapshots/" + p.checked, workerUrl).href,
  );
  return decode(async () => verifyFrame(await res.json(), p));
}
