import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";
import { checkPayload } from "../src/live.ts";

const calls = [];
// Every outgoing request is intercepted locally, including unrecognized URLs.
const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    scriptPath: "artifacts/worker/index.js",
    compatibilityDate: "2026-12-01",
    d1Databases: ["DB"],
    bindings: { COLLECTION_ENABLED: "true" },
    outboundService(req) {
      const url = new URL(req.url);
      calls.push(url.hostname);
      if (url.pathname.endsWith(".mvt"))
        return new Response("busy", { status: 429 });
      if (url.hostname === "aviationweather.gov") return Response.json([]);
      const features =
        url.hostname === "utility.arcgis.com"
          ? [
              {
                properties: {
                  ID: 341,
                  LATITUDE: 47.61,
                  LONGITUDE: -122.33,
                  NUM_PEOPLE: 19,
                  CAUSE: "Test",
                },
              },
            ]
          : [];
      return Response.json({ type: "FeatureCollection", features });
    },
  }),
);
try {
  const db = await mf.getD1Database("DB");
  const sql = await readFile("worker/migrations/0001_summary.sql", "utf8");
  for (const s of sql.split(";")) if (s.trim()) await db.prepare(s).run();
  const worker = await mf.getWorker();
  const url = "https://example.test/latest.json";
  assert.equal((await mf.dispatchFetch(url)).status, 503);
  assert.equal((await mf.dispatchFetch(url, { method: "POST" })).status, 405);
  assert.equal(
    (await mf.dispatchFetch("https://example.test/refresh")).status,
    404,
  );
  assert.equal(calls.length, 0);
  await Promise.all([worker.scheduled(), worker.scheduled()]);
  assert.equal(calls.length, 4);
  const res = await mf.dispatchFetch(url);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*");
  const file = checkPayload(await res.json());
  assert.equal(file.feeds.scl.rows[0].affected, 19);
  assert.equal(file.feeds.sno.issue.status, 429);
  assert.equal(file.feeds.tpu.state, "ok");
  assert.equal(file.feeds.tpu.rows.length, 0);
  await worker.scheduled();
  assert.equal(calls.length, 4);
  file.checked -= 900000;
  await db
    .prepare("UPDATE summary SET checked=?,body=? WHERE id=1")
    .bind(file.checked, JSON.stringify(file))
    .run();
  await worker.scheduled();
  assert.equal(calls.length, 7);
  const restored = checkPayload(await (await mf.dispatchFetch(url)).json());
  assert.equal(restored.history.length, 1);
  assert.equal(restored.feeds.sno.paused, true);
  console.log(
    "PASS local scheduled Worker, D1, API, lease, history, 429 and cooldown",
  );
} finally {
  await mf.dispose();
}
