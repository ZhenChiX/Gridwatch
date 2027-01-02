import { nearWind } from "./weather.ts";
import canopy from "./canopy.json" with { type: "json" };
import { groupByPlace, sum, utilities, type Key, type Row } from "./model.ts";
import type { Observation } from "./history.ts";
export type District = (typeof canopy)[number];
export const districts = canopy;
// Even-odd crossings, including interior holes. Inputs are gazetteer points, not incident locations.
function inside(ring: number[][], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}
export function districtAt(x: number, y: number) {
  return districts.find((d) =>
    d.polygons.some(
      ([outer, ...holes]) =>
        inside(outer, x, y) && !holes.some((r) => inside(r, x, y)),
    ),
  );
}
export function category(cause: string) {
  switch (cause.trim().toLowerCase()) {
    case "tree/vegetation":
    case "tree in line":
    case "tree":
    case "vegetation":
      return "Vegetation";
    case "storm related damage":
    case "wind":
    case "weather":
    case "lightning":
      return "Weather";
    case "equipment failure":
      return "Equipment";
    case "planned outage":
      return "Planned";
    case "current outage":
    case "investigating":
    case "pending investigation":
    case "unknown":
    case "unspecified":
      return "Unresolved";
    default:
      return "Other label";
  }
}
export function compare(
  observations: Observation[],
  selected: Key[],
  cause = "All",
) {
  const frames = selected.length
    ? observations
        .filter((f) => selected.every((k) => f.available.includes(k)))
        .map((f) => {
          const rows = f.rows.filter(
            (r) =>
              selected.includes(r.key) &&
              (cause === "All" || category(r.cause) === cause),
          );
          return {
            checked: f.checked,
            wind: f.wind,
            areas: groupByPlace(rows),
            ...sum(rows),
          };
        })
    : [];
  const names = new Set(frames.flatMap((f) => f.areas.map((a) => a.name)));
  const places = Array.from(names, (name) => {
    const matches = frames.map((f) => f.areas.find((a) => a.name === name));
    const hits = matches.filter((a) => a !== undefined);
    const { lat, lng } = hits[0];
    const peak = Math.max(...hits.map((a) => a.affected));
    const peakFrame = frames[matches.findIndex((m) => m?.affected === peak)];
    const last = matches.at(-1)?.affected ?? 0;
    const causes = [
      ...new Set(hits.flatMap((a) => a.rows.map((r) => r.cause))),
    ].sort();
    return {
      name,
      lat,
      lng,
      peakTime: peakFrame.checked,
      wind: nearWind(lat, lng, peakFrame.wind),
      dist: districtAt(lng, lat),
      hits: hits.length,
      peak,
      last,
      causes,
      delta: frames.length > 1 ? last - (matches[0]?.affected ?? 0) : null,
      series: matches.map((m) => m?.affected ?? 0),
    };
  }).sort(
    (a, b) =>
      b.hits - a.hits || b.peak - a.peak || a.name.localeCompare(b.name),
  );
  return { frames, places };
}
export function reviewGeo(
  rows: Row[],
  checked: number,
  mode: "archive" | "live" | "replay",
  flags: Record<string, string>,
) {
  return {
    type: "FeatureCollection",
    features: groupByPlace(rows).map((a) => {
      const d = districtAt(a.lng, a.lat);
      return {
        type: "Feature",
        geometry: { type: "Point", coordinates: [a.lng, a.lat] },
        properties: {
          place: a.name,
          geometry_role: "approximate place label",
          checked_utc: new Date(checked).toISOString(),
          mode,
          utilities: [
            ...new Set(a.rows.map((r) => utilities[r.key].name)),
          ].join(" | "),
          causes: [...new Set(a.rows.map((r) => r.cause))].join(" | "),
          reports: a.reports,
          estimated_affected: a.affected,
          district_2016: d?.id ?? null,
          canopy_pct_2021: d?.after ?? null,
          context_source: d
            ? "Seattle / UVM a3601075d98f431dae346c57342d1d39"
            : null,
          review: flags[a.name] ?? "Unreviewed",
        },
      };
    }),
  };
}
import mix from "./line-mix.json" with { type: "json" };
export const lineDate = mix.checked;
export function lineShare(id: number) {
  const d = mix.districts.find((r) => r.id === id);
  if (!d) throw Error("Missing district summary");
  return { ...d, pct: (100 * d.overhead) / (d.overhead + d.underground) };
}
