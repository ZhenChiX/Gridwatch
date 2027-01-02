import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";
import { randomUUID } from "node:crypto";
const secret = randomUUID();
const origin = "https://example.test";
for (const enabled of [false, true]) {
  let calls = 0;
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      scriptPath: "artifacts/dashboard/worker.js",
      compatibilityDate: "2026-12-01",
      d1Databases: ["DB"],
      bindings: enabled
        ? { COLLECTION_ENABLED: true }
        : { COLLECTION_ENABLED: "false", MANUAL_REFRESH_KEY: secret },
      outboundService(req) {
        calls++;
        if (req.url.includes("aviationweather")) return Response.json([]);
        if (req.url.includes(".mvt"))
          return new Response("busy", { status: 429 });
        return Response.json({ type: "FeatureCollection", features: [] });
      },
    }),
  );
  try {
    const db = await mf.getD1Database("DB");
    for (const stmt of (
      await readFile("artifacts/dashboard/schema.sql", "utf8")
    ).split(";"))
      if (stmt.trim()) await db.prepare(stmt).run();
    const read = async (path) => (await mf.dispatchFetch(origin + path)).json();
    const run = (key, from = origin) =>
      mf.dispatchFetch(origin + "/manual", {
        method: "POST",
        body: new URLSearchParams({ key }).toString(),
        headers: {
          Origin: from,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });
    assert.equal(
      (await read("/api/v1/health")).collection,
      enabled ? "enabled" : "standby",
    );
    const form = await mf.dispatchFetch(origin + "/manual");
    assert.equal(form.status, enabled ? 403 : 200);
    assert.ok(!(await form.text()).includes(secret));
    if (enabled) {
      assert.equal((await run(secret)).status, 403);
      assert.equal(calls, 0);
      continue;
    }
    await (await mf.getWorker()).scheduled();
    assert.equal((await run("bad")).status, 403);
    assert.equal((await run(secret, "https://wrong.test")).status, 403);
    assert.equal(calls, 0);
    const res = await run(secret);
    assert.equal(res.status, 200, await res.text());
    assert.equal(calls, 4);
    assert.equal((await run(secret)).status, 409);
    assert.equal(calls, 4);
    assert.equal((await read("/api/v1/history")).items.length, 1);
    assert.equal((await read("/api/v1/health")).collection, "standby");
  } finally {
    await mf.dispose();
  }
}
console.log(
  "PASS manual collection, standby, disabled without key, rejected invalid and cross-origin requests, cooldown, snapshot, boolean flag",
);
