import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { arc, collect, summarize, interval } from "../src/collector.ts";
import { readFile } from "node:fs/promises";
import { checkPayload } from "../src/live.ts";
import { decode, request, RequestError, describe } from "../src/failure.ts";
import { rolling } from "../src/history.ts";
import { winds, metarUrl } from "../src/weather.ts";
async function weather() {
  try {
    const res = await fetch(metarUrl, {
      headers: {
        "User-Agent": "Gridwatch/0.3 (https://github.com/ZhenChiX/Gridwatch)",
      },
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) return await res.json();
  } catch {
    console.warn("METAR service unavailable");
  }
  return [];
}
const sno =
  "https://outage-pmtiles-prod-cntr.whiteplant-5e2d905c.westus2.azurecontainerapps.io/incidents/7/20/44.mvt";
async function snohomish() {
  const response = await request(sno);
  return decode(async () => {
    const tile = new VectorTile(
      new PbfReader(new Uint8Array(await response.arrayBuffer())),
    );
    const layer = tile.layers.incidents;
    if (!layer) throw new RequestError({ kind: "incomplete" });
    return summarize(
      "sno",
      Array.from({ length: layer.length }, (_, i) => {
        const p = layer.feature(i).properties;
        const [w, s, e, n] = JSON.parse(p.IncidentBounds);
        return {
          id: p.IncidentId,
          n: p.CustomersImpacted,
          lng: (w + e) / 2,
          lat: (s + n) / 2,
          updated: Date.parse(p.Updated),
          cause: p.Cause,
        };
      }),
    );
  });
}
export async function collectFile(previous) {
  let old;
  if (previous !== undefined) {
    try {
      old = checkPayload(JSON.parse(previous));
      if (old.checked > Date.now() + 300000) throw Error("Future collection");
    } catch {
      console.warn(
        "::warning::Invalid previous summary. Starting a new observation window.",
      );
      old = undefined;
    }
  }
  const gap = old && Date.now() - old.checked;
  // Allow a minute of scheduling jitter. A cluster of delayed runs must not hit
  // upstreams repeatedly, even when none of the providers reported last time.
  if (old && gap < interval - 60000) {
    console.warn("Recent check already published. No upstream requests.");
    return old;
  }
  if (gap >= 3 * interval)
    console.warn(
      "::warning::Collection gap of " +
        Math.floor(gap / 60000) +
        " minutes before this run.",
    );
  const [data, raw] = await Promise.all([
    collect((key) => (key === "sno" ? snohomish() : arc(key)), old),
    weather(),
  ]);
  data.wind = winds(raw, data.checked, true);
  checkPayload(data);
  for (const [key, feed] of Object.entries(data.feeds)) {
    console.warn(
      feed.issue
        ? "::warning::" + key + " " + describe(feed.issue)
        : key + " OK",
    );
  }
  // Publish failures too. A failed check has no counts, but it records why
  // collection stopped and persists cooldowns across ephemeral runners.
  return old ? rolling(data, old) : data;
}

if (import.meta.main) {
  const previous = process.argv[2]
    ? await readFile(process.argv[2], "utf8")
    : undefined;
  console.log(JSON.stringify(await collectFile(previous)));
}
