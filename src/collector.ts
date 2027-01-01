import {
  decode,
  describe,
  failure,
  request,
  RequestError,
  responseError,
  type Failure,
} from "./failure.ts";
import { nearest } from "./places.ts";
import { keys, type Key, type Row } from "./model.ts";

export type Feed = {
  state: "ok" | "unavailable";
  modified: number | null;
  rows: Row[];
  issue?: Failure;
  elapsedMs?: number;
  paused?: true;
};
export type Live = {
  checked: number;
  wind?: import("./weather.ts").Wind[];
  feeds: Record<Key, Feed>;
};
export const unavailable = (): Feed => ({
  state: "unavailable",
  modified: null,
  rows: [],
});
export const interval = 15 * 60 * 1000;
export const expired = (checked: number, now: number) =>
  !Number.isSafeInteger(checked) ||
  checked > now + 300000 ||
  now - checked >= 3 * interval;

const urls = {
  scl: "https://utility.arcgis.com/usrsvcs/servers/e80eb047c2a14bd38111e3ab195afae0/rest/services/secure/SDOT_ActiveITS_SCLOutage/FeatureServer/0",
  tpu: "https://services8.arcgis.com/WmwtIvhWFFy9A5go/arcgis/rest/services/Tacoma_Power_Current_Outages/FeatureServer/2",
};
type Report = {
  id: unknown;
  lat: number;
  lng: number;
  n: number;
  cause: unknown;
  updated?: number;
};
export function summarize(key: Key, reports: Report[]): Feed {
  const groups = new Map<string, Row>();
  const seen = new Set<string>();
  let newest = 0;
  for (const { id, lat, lng, n, cause, updated } of reports) {
    if (
      (typeof id !== "string" && !Number.isSafeInteger(id)) ||
      !id ||
      !Number.isSafeInteger(n) ||
      n < 0 ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      !(lat > 46 && lat < 50 && lng > -124 && lng < -120)
    )
      throw new RequestError({ kind: "invalid" });
    if (seen.has(String(id))) continue;
    seen.add(String(id));
    const place = nearest({ lat, lng });
    const reason =
      typeof cause === "string" && cause.trim()
        ? cause.trim().slice(0, 120)
        : "Unspecified";
    const label = JSON.stringify([place, reason]);
    const row = groups.get(label) ?? {
      key,
      place,
      cause: reason,
      affected: 0,
      reports: 0,
    };
    row.reports++;
    row.affected += n;
    groups.set(label, row);
    if (updated && Number.isSafeInteger(updated))
      newest = Math.max(newest, updated);
  }
  return { state: "ok", modified: newest || null, rows: [...groups.values()] };
}

export async function arc(key: "scl" | "tpu"): Promise<Feed> {
  const params = new URLSearchParams({
    where: "1=1",
    outFields:
      key === "scl"
        ? "ID,LATITUDE,LONGITUDE,NUM_PEOPLE,CAUSE,LAST_UPDATED_TIME"
        : "OutageID,CustAffected,Outage_Cause_Details",
    returnGeometry: String(key === "tpu"),
    outSR: "4326",
    f: "geojson",
  });
  const response = await request(urls[key] + "/query?" + params);
  return decode(async () => {
    const data = await response.json();
    if (data.error) {
      const code = data.error.code;
      if (Number.isInteger(code) && code >= 400 && code <= 599)
        throw responseError(code, response.headers.get("Retry-After"));
      throw new RequestError({ kind: "invalid" });
    }
    if (data.type !== "FeatureCollection" || !Array.isArray(data.features))
      throw new RequestError({ kind: "invalid" });
    if (data.exceededTransferLimit || data.properties?.exceededTransferLimit)
      throw new RequestError({ kind: "incomplete" });
    const reports: Report[] = [];
    for (const { properties: p, geometry: g } of data.features) {
      reports.push(
        key === "scl"
          ? {
              id: p.ID,
              lat: p.LATITUDE,
              lng: p.LONGITUDE,
              n: p.NUM_PEOPLE,
              cause: p.CAUSE,
              updated: p.LAST_UPDATED_TIME,
            }
          : {
              id: p.OutageID,
              lat: g.coordinates[1],
              lng: g.coordinates[0],
              n: p.CustAffected,
              cause: p.Outage_Cause_Details,
            },
      );
    }
    return summarize(key, reports);
  });
}
export async function collect(
  read: (key: Key) => Promise<Feed>,
  previous?: Live,
): Promise<Live> {
  const feeds = {} as Record<Key, Feed>;
  await Promise.all(
    keys.map(async (key) => {
      const last = previous?.feeds[key].issue;
      if (last?.retryAt && last.retryAt > Date.now()) {
        feeds[key] = { ...unavailable(), issue: last, paused: true };
        console.warn(
          key,
          "cooldown until",
          new Date(last.retryAt).toISOString(),
        );
        return;
      }
      const started = performance.now();
      try {
        const feed = await read(key);
        if (
          feed.modified !== null &&
          (!Number.isSafeInteger(feed.modified) ||
            feed.modified <= 0 ||
            feed.modified > Date.now() + 300000)
        )
          throw new RequestError({ kind: "invalid" });
        feeds[key] = { ...feed };
      } catch (error) {
        const issue = failure(error);
        console.warn(key, describe(issue));
        feeds[key] = { ...unavailable(), issue };
      }
      feeds[key].elapsedMs = Math.round(performance.now() - started);
    }),
  );
  return { checked: Date.now(), feeds };
}
