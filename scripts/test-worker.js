import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";
import { checkPayload } from "../src/live.ts";

const calls = [];
let allFail = false;
const sample = JSON.parse(await readFile("src/sample-later.json", "utf8"));
// Every outgoing request is intercepted locally, including unrecognized URLs.
const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    scriptPath: "artifacts/dashboard/worker.js",
    compatibilityDate: "2026-12-01",
    d1Databases: ["DB"],
    bindings: { COLLECTION_ENABLED: "true" },
    outboundService(req) {
      const url = new URL(req.url);
      calls.push(url.hostname);
      if (allFail) return new Response("error", { status: 500 });
      if (url.pathname.endsWith(".mvt"))
        return new Response("busy", { status: 429 });
      if (url.hostname === "aviationweather.gov")
        return Response.json([
          {
            icaoId: "KSEA",
            lat: 47.45,
            lon: -122.31,
            obsTime: Math.floor(Date.now() / 1000),
            wspd: 6,
          },
        ]);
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
  const sql = await readFile("artifacts/dashboard/schema.sql", "utf8");
  for (const s of sql.split(";")) if (s.trim()) await db.prepare(s).run();
  const json = async (path) =>
    (await mf.dispatchFetch("https://example.test" + path)).json();
  const worker = await mf.getWorker();
  const url = "https://example.test/latest.json";
  assert.equal((await mf.dispatchFetch(url)).status, 503);
  assert.equal((await mf.dispatchFetch(url, { method: "POST" })).status, 405);
  assert.equal(
    (await mf.dispatchFetch("https://example.test/refresh")).status,
    404,
  );
  assert.equal((await json("/api/v1/health")).status, "empty");
  assert.equal((await json("/api/v1/history")).items.length, 0);
  await db
    .prepare("UPDATE summary SET checked=?,body=? WHERE id=1")
    .bind(sample.checked, JSON.stringify(sample))
    .run();
  for (const s of sql.split(";")) if (s.trim()) await db.prepare(s).run();
  assert.equal((await json("/api/v1/health")).status, "unarchived");
  assert.deepEqual(await json("/latest.json"), sample);
  const earlier = Date.now() - 900000;
  const old = earlier - 740 * 86400000;
  await db
    .prepare("INSERT INTO snapshots VALUES (?,3,0,0,?)")
    .bind(
      earlier - 740 * 86400000,
      JSON.stringify({ checked: earlier - 740 * 86400000 }),
    )
    .run();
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
  assert.deepEqual(file.history, []);
  const { history, ...flat } = file;
  assert.deepEqual(await json("/api/v1/snapshots/" + file.checked), flat);
  const state = await json("/api/v1/health");
  assert.equal(state.status, "partial");
  assert.equal(state.automaticDeletion, false);
  assert.equal(state.maxQueryDays, 30);
  assert.equal((await json("/api/v1/snapshots/" + old)).checked, old);
  const oldRange = await json(
    "/api/v1/history?from=" + old + "&to=" + (old + 900000),
  );
  assert.equal(oldRange.items[0].checked, old);
  assert.equal(
    (await mf.dispatchFetch("https://example.test/api/v1/history?from=" + old))
      .status,
    400,
  );
  assert.equal(state.lastSnapshot, file.checked);
  assert.equal(state.collection, "enabled");
  assert.equal(
    (await db.prepare("SELECT count(*) AS n FROM snapshots").first()).n,
    2,
  );
  assert.equal(
    (await db.prepare("SELECT count(*) AS n FROM collection_logs").first()).n,
    3,
  );
  assert.equal(
    (await db.prepare("SELECT * FROM outage_groups").first()).affected,
    19,
  );
  assert.equal(
    (await db.prepare("SELECT * FROM weather_observations").first()).knots,
    6,
  );
  // Move the simulated clock back by one interval in both durable rows.
  file.checked = earlier;
  flat.checked = earlier;
  await db
    .prepare("UPDATE snapshots SET checked=?,body=? WHERE checked=?")
    .bind(earlier, JSON.stringify(flat), state.lastSnapshot)
    .run();
  await db
    .prepare("UPDATE summary SET checked=?,body=? WHERE id=1")
    .bind(file.checked, JSON.stringify(file))
    .run();
  await worker.scheduled();
  assert.equal(calls.length, 7);
  const restored = checkPayload(await (await mf.dispatchFetch(url)).json());
  assert.equal(restored.history.length, 1);
  assert.equal(restored.feeds.sno.paused, true);
  assert.deepEqual(restored.history[0], flat);
  const first = await json("/api/v1/history?limit=1");
  assert.equal(first.items[0].reporting, 2);
  assert.equal(first.items[0].affected, 19);
  assert.equal(first.nextTo, restored.checked);
  const page = await json("/api/v1/history?to=" + first.nextTo);
  assert.deepEqual(
    page.items.map((e) => e.checked),
    [earlier],
  );
  assert.equal(page.nextTo, null);
  assert.equal(
    (await mf.dispatchFetch("https://example.test/api/v1/history?limit=100"))
      .status,
    400,
  );
  assert.equal(
    (await mf.dispatchFetch("https://example.test/api/v1/snapshots/1")).status,
    404,
  );
  assert.equal(calls.length, 7);
  // Keep earlier records in D1 even when the latest payload reaches its limit.
  const batch = [];
  for (let n = 2; n <= 95; n++) {
    const checked = earlier - (n - 1) * 890000;
    batch.push(
      db
        .prepare("INSERT INTO snapshots VALUES (?,3,0,0,?)")
        .bind(checked, JSON.stringify({ ...flat, checked })),
    );
  }
  await db.batch(batch);
  await db
    .prepare("UPDATE summary SET checked=?,body=? WHERE id=1")
    .bind(earlier, JSON.stringify(flat))
    .run();
  await worker.scheduled();
  const window = await json("/latest.json");
  assert.equal(window.history.length, 95);
  assert.ok(
    window.history.every(
      (f, i) =>
        !f.history && (i === 0 || f.checked > window.history[i - 1].checked),
    ),
  );
  assert.equal((await json("/api/v1/snapshots/" + old)).checked, old);
  allFail = true;
  // Recreate an overdue publication, then confirm failure is recorded, never zero.
  await db.prepare("DELETE FROM snapshots").run();
  await db.prepare("UPDATE summary SET checked=0,body=null WHERE id=1").run();
  try {
    await worker.scheduled();
  } catch (e) {
    assert.match(e.message, /All feeds unavailable/);
  }
  const failed = (await json("/api/v1/history")).items[0];
  assert.equal(failed.reports, null);
  assert.equal(failed.reporting, 0);
  assert.equal((await json("/api/v1/health")).status, "unavailable");
  console.log(
    "PASS dashboard Worker, D1 migration, sample isolation, multi-year reads, history paging, health, 429 and failed feeds",
  );
} finally {
  await mf.dispose();
}
