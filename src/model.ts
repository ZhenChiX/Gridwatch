import { places } from "./places.ts";
export const utilities = {
  scl: {
    name: "Seattle City Light",
    color: "#2d68ec",
    url: "https://www.seattle.gov/city-light/outages",
    fid: 22,
  },
  sno: {
    name: "Snohomish PUD",
    color: "#149b90",
    url: "https://outagemap.snopud.com/",
    fid: 11,
  },
  tpu: {
    name: "Tacoma Power",
    color: "#8859da",
    url: "https://www.mytpu.org/outages-safety/",
    fid: 38,
  },
  pse: {
    name: "Puget Sound Energy",
    color: "#8796ac",
    url: "https://www.pse.com/outage",
    fid: 62,
  },
};
export const keys = ["scl", "sno", "tpu"] as const;
export type Key = (typeof keys)[number];
export type Row = {
  key: Key;
  place: string;
  cause: string;
  affected: number;
  reports: number;
};
export type Snapshot = {
  checked: number;
  sources: Record<Key, number>;
  rows: Row[];
};
export type Area = {
  name: string;
  lat: number;
  lng: number;
  rows: Row[];
  reports: number;
  affected: number;
};
const locations = new Map(places.map((p) => [p[0], p]));
export function validate(data: unknown): asserts data is Snapshot {
  const d = data as Snapshot;
  if (!Number.isSafeInteger(d?.checked) || !Array.isArray(d.rows))
    throw Error("Invalid capture");
  for (const key of keys) {
    const t = d.sources?.[key];
    if (
      !Number.isSafeInteger(t) ||
      t > d.checked + 300000 ||
      t < d.checked - 3600000
    )
      throw Error("Source outside capture window");
  }
  const seen = new Set<string>();
  for (const r of d.rows) {
    const label = JSON.stringify([r.key, r.place, r.cause]);
    if (
      !keys.includes(r.key) ||
      !locations.has(r.place) ||
      typeof r.cause !== "string" ||
      !r.cause.trim() ||
      !Number.isSafeInteger(r.affected) ||
      r.affected < 0 ||
      !Number.isSafeInteger(r.reports) ||
      r.reports < 1 ||
      seen.has(label)
    )
      throw Error("Invalid or duplicate group");
    seen.add(label);
  }
}
export const sum = (rows: Pick<Row, "affected" | "reports">[]) =>
  rows.reduce(
    (a, r) => ({
      affected: a.affected + r.affected,
      reports: a.reports + r.reports,
    }),
    { affected: 0, reports: 0 },
  );
export function groupByPlace(rows: Row[]): Area[] {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    if (!groups.has(r.place)) groups.set(r.place, []);
    groups.get(r.place)!.push(r);
  }
  return Array.from(groups, ([name, items]) => {
    const [, lat, lng] = locations.get(name)!;
    return { name, lat, lng, rows: items, ...sum(items) };
  }).sort((a, b) => b.affected - a.affected || a.name.localeCompare(b.name));
}
export const colors = ["#fac444", "#ff9135", "#ee5047", "#ad3987"];
export const grade = (n: number) =>
  n < 10 ? 0 : n < 100 ? 1 : n < 500 ? 2 : 3;
export const fmt = (n: number) => n.toLocaleString("en-US");
export const stamp = (t: number) =>
  new Date(t).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }) + " PT";
export function csv(rows: Row[]) {
  const quote = (v: string) =>
    '"' + (/^[=+@\-\s]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"';
  return (
    [
      "utility,near_place,reported_cause,reports,estimated_affected",
      ...rows.map((r) =>
        [
          quote(utilities[r.key].name),
          quote(r.place),
          quote(r.cause),
          r.reports,
          r.affected,
        ].join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}
