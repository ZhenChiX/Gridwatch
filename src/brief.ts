import { places } from "./places.ts";
import {
  keys,
  utilities,
  fmt,
  stamp,
  sum,
  type Key,
  type Snapshot,
} from "./model.ts";
import { expired } from "./collector.ts";

type Place = (typeof places)[number];
export const locations = [...places].sort(([a], [b]) => a.localeCompare(b));
export const ranges = [1, 2, 3] as const;
export type Miles = (typeof ranges)[number];
export const briefHash = (name: string, miles: Miles) =>
  "#brief/" + encodeURIComponent(name) + "/" + miles;
export function readBrief(hash: string, archive: boolean) {
  const [, part, radius] = hash.split("/");
  let name = "";
  try {
    name = decodeURIComponent(part ?? "");
  } catch {
    /* malformed public link */
  }
  const origin = locations.find((p) => p[0] === name);
  const miles = ranges.find((r) => String(r) === radius);
  return {
    origin:
      origin ??
      locations.find((p) => p[0] === (archive ? "Pinehurst" : "Seattle"))!,
    miles: miles ?? 1,
    invalid:
      hash !== "#brief" && (!origin || !miles || hash.split("/").length !== 3),
  };
}
// Great-circle distance and initial bearing place the reference points on a local north-up diagram.
export function offset([, lat, lon]: Place, [, otherLat, otherLon]: Place) {
  const rad = Math.PI / 180,
    a = lat * rad,
    b = otherLat * rad,
    dl = (otherLon - lon) * rad;
  const h =
    Math.sin((b - a) / 2) ** 2 +
    Math.cos(a) * Math.cos(b) * Math.sin(dl / 2) ** 2;
  const miles = 3958.76 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  const bearing = Math.atan2(
    Math.sin(dl) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(dl),
  );
  return { miles, x: miles * Math.sin(bearing), y: -miles * Math.cos(bearing) };
}
export function createBrief(
  snapshot: Snapshot,
  available: Key[],
  archive: boolean,
  origin: Place,
  radius: Miles,
  now: number,
) {
  const stale =
    !archive && !!snapshot.checked && expired(snapshot.checked, now);
  const feeds = keys.filter(
    (k) => snapshot.checked && !stale && available.includes(k),
  );
  const points = locations
    .map((p) => ({ name: p[0], ...offset(origin, p) }))
    .filter((p) => p.miles <= radius)
    .sort((a, b) => a.miles - b.miles || a.name.localeCompare(b.name));
  const within = new Set(points.map((p) => p.name));
  const rows = snapshot.rows.filter(
    (r) => feeds.includes(r.key) && within.has(r.place),
  );
  const totals = feeds.length ? sum(rows) : null;
  const area = points.map((p) => ({
    ...p,
    counts: totals ? sum(rows.filter((r) => r.place === p.name)) : null,
  }));
  const providers = keys.map((key) => ({
    key,
    counts: feeds.includes(key) ? sum(rows.filter((r) => r.key === key)) : null,
  }));
  return {
    area,
    providers,
    totals,
    stale,
    checked: snapshot.checked,
    archive,
    radius,
    name: origin[0],
    feeds,
  };
}
export type BriefData = ReturnType<typeof createBrief>;
export const reporting = {
  scl: "https://seattle.gov/city-light/outages",
  sno: "https://reportoutage.snopud.com/reportoutage/searchaddress",
  tpu: "https://www.mytpu.org/outages-safety/power-outages/",
  pse: "https://www.pse.com/outage",
};
export const scopeNote =
  "Distances are between approximate place labels. Outages may fall outside the circle. A zero cannot confirm power at an address.";
export function headline(b: BriefData, status: string) {
  return (
    (b.archive
      ? "ARCHIVE · Historical example"
      : b.stale
        ? "STALE · Totals withheld"
        : status) + (b.checked ? " · " + stamp(b.checked) : "")
  );
}
export function plainBrief(b: BriefData, status: string) {
  const lines = [
    "Gridwatch · Independent outage brief",
    headline(b, status),
    b.name +
      " · " +
      b.radius +
      " mi around the place label · " +
      b.area.length +
      " labels included",
    b.totals
      ? fmt(b.totals.reports) +
        " reports · " +
        fmt(b.totals.affected) +
        " estimated affected customers"
      : "Counts unavailable. Check your utility directly.",
    b.feeds.length +
      " of 3 feeds reporting. All available feeds included. PSE excluded.",
    scopeNote,
  ];
  if (b.totals)
    for (const p of b.area)
      lines.push(
        p.name +
          " · " +
          fmt(p.counts!.reports) +
          " reports · " +
          fmt(p.counts!.affected) +
          " est. affected",
      );
  lines.push("Official outage pages");
  for (const { key, counts } of b.providers)
    lines.push(
      utilities[key].name +
        " · " +
        (counts ? fmt(counts.reports) + " reports" : "unavailable") +
        " · " +
        reporting[key],
    );
  return [
    ...lines,
    "Puget Sound Energy · link only · " + reporting.pse,
    "Stay away from downed lines. For immediate danger call 911.",
  ].join("\n");
}
