import { manual } from "./manual.js";
import { collectFile } from "./collect.js";
import { expired, interval } from "../src/collector.ts";
import { day } from "../src/history.ts";
import { keys, sum } from "../src/model.ts";

const queryWindow = 30 * day;
const warningBytes = 400_000_000;
function storage(meta) {
  const bytes = meta?.size_after;
  if (!Number.isFinite(bytes) || bytes <= 0)
    return { bytes: null, warning: null };
  return { bytes, warning: bytes >= warningBytes };
}
const ttl = 120000;

// Store one flat, independently readable observation. Only the public summary
// contains a rolling window. D1 batches roll back together on a SQL error.
async function refresh(db) {
  const start = Date.now();
  const claim = await db
    .prepare(
      `UPDATE summary SET lease=? WHERE id=1 AND lease<? AND checked<=?
     RETURNING json_remove(body,'$.history') AS body`,
    )
    .bind(start, start - ttl, start - interval + 60000)
    .first();
  if (!claim) {
    console.log("Collection skipped during cooldown or active lease");
    return;
  }
  const frame = await collectFile(claim.body ?? undefined, false);
  const { checked, feeds } = frame;
  const good = keys.filter((k) => feeds[k].state === "ok");
  const totals = good.length ? sum(good.flatMap((k) => feeds[k].rows)) : null;
  const body = JSON.stringify(frame);
  // Leave headroom below the D1 row limit, even in high-volume periods.
  // Never feed the manually inserted lab sample into historical analytics.
  const [saved, published] = await db.batch([
    db
      .prepare(
        `INSERT INTO snapshots(checked, reporting, reports, affected, body)
       SELECT ?, ?, ?, ?, ? FROM summary WHERE id=1 AND lease=? AND checked<?`,
      )
      .bind(
        checked,
        good.length,
        totals?.reports ?? null,
        totals?.affected ?? null,
        body,
        start,
        checked,
      ),
    db
      .prepare(
        `UPDATE summary SET checked=?1, lease=0,
       body=json_set(?2,'$.history',json((
         SELECT json_group_array(json(body)) FROM (
           SELECT body FROM (
             SELECT checked,body,
               sum(length(CAST(body AS BLOB))+1) OVER (ORDER BY checked DESC) AS bytes
             FROM snapshots WHERE checked>?3 AND checked<?1
             ORDER BY checked DESC LIMIT 95
           ) WHERE bytes<=1500000-length(CAST(?2 AS BLOB)) ORDER BY checked
         )
       )))
       WHERE id=1 AND lease=?4 AND checked<?1`,
      )
      .bind(checked, body, checked - day, start),
  ]);
  if (saved.meta.changes !== 1 || published.meta.changes !== 1)
    throw Error("Publication superseded");
  if (storage(published.meta).warning)
    console.warn(
      "Gridwatch D1 above 400 MB. Export and plan database capacity.",
    );
  console.log(JSON.stringify({ checked, reporting: good.length, ...totals }));
  if (!good.length)
    throw Error("All feeds unavailable. Diagnostics published.");
  return { checked, reporting: good.length };
}

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const json = (obj, status = 200) => Response.json(obj, { status, headers });
const mode = (env) =>
  env.COLLECTION_ENABLED === true ||
  (typeof env.COLLECTION_ENABLED === "string" &&
    env.COLLECTION_ENABLED.trim() === "true")
    ? "enabled"
    : "standby";
function number(params, name, fallback) {
  if (!params.has(name)) return fallback;
  const value = params.get(name);
  return /^\d{1,16}$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value)
    : NaN;
}

async function history(db, params) {
  const now = Date.now();
  const to = number(params, "to", now + 1);
  const from = number(params, "from", Math.max(0, to - day));
  const limit = number(params, "limit", 96);
  if (
    !(
      to > from &&
      to <= now + 300000 &&
      to - from <= queryWindow &&
      limit >= 1 &&
      limit <= 96
    )
  )
    return json(
      {
        error:
          "Use from < to in UTC milliseconds, at most 30 days and limit 1–96.",
      },
      400,
    );
  const { results } = await db
    .prepare(
      `SELECT checked, reporting, reports, affected FROM snapshots
     WHERE checked>=? AND checked<? ORDER BY checked DESC LIMIT ?`,
    )
    .bind(from, to, limit + 1)
    .all();
  const items = results.slice(0, limit);
  return json({
    from,
    to,
    intervalMs: interval,
    items,
    nextTo: results.length > limit ? items.at(-1).checked : null,
  });
}

async function health(env) {
  const {
    results: [row],
    meta,
  } = await env.DB.prepare(
    `SELECT s.checked, s.body IS NOT NULL AS hasBody,
     (SELECT max(checked) FROM snapshots) AS archived,
     (SELECT count(*) FROM sqlite_master WHERE type='view'
      AND name IN ('outage_groups','collection_logs','weather_observations')) AS views,
     json_extract(s.body,'$.feeds.scl.state') AS scl,
     json_extract(s.body,'$.feeds.sno.state') AS sno,
     json_extract(s.body,'$.feeds.tpu.state') AS tpu
     FROM summary s WHERE s.id=1`,
  ).all();
  if (!row || row.views !== 3)
    return json(
      { error: "Run both schema migrations", schemaReady: false },
      503,
    );
  const recorded = !!row.hasBody && row.archived === row.checked;
  return json({
    schemaReady: true,
    collection: mode(env),
    intervalMinutes: 15,
    maxQueryDays: 30,
    automaticDeletion: false,
    storage: storage(meta),
    status: !row.hasBody
      ? "empty"
      : !recorded
        ? "unarchived"
        : expired(row.checked, Date.now())
          ? "expired"
          : keys.every((k) => row[k] === "ok")
            ? "current"
            : keys.some((k) => row[k] === "ok")
              ? "partial"
              : "unavailable",
    checked: row.checked || null,
    lastSnapshot: row.archived,
    feeds: Object.fromEntries(keys.map((k) => [k, row[k]])),
  });
}

export default {
  async scheduled(_event, env) {
    if (mode(env) === "enabled") await refresh(env.DB);
  },
  async fetch(req, env) {
    const { pathname, searchParams } = new URL(req.url);
    if (pathname === "/manual") return manual(req, env, refresh, mode(env));
    if (req.method !== "GET")
      return Response.json(
        { error: "GET only" },
        { status: 405, headers: { ...headers, Allow: "GET" } },
      );
    if (pathname === "/")
      return json({
        service: "Gridwatch",
        latest: "/latest.json",
        health: "/api/v1/health",
        history: "/api/v1/history",
      });
    const id = pathname.match(/^\/api\/v1\/snapshots\/(\d{1,15})$/)?.[1];
    if (
      !id &&
      !["/api/v1/health", "/api/v1/history", "/latest.json"].includes(pathname)
    )
      return json({ error: "Not found" }, 404);
    if (!env.DB?.prepare) return json({ error: "D1 binding DB missing" }, 503);
    try {
      if (pathname === "/api/v1/health") return await health(env);
      if (pathname === "/api/v1/history")
        return await history(env.DB, searchParams);
      const row = id
        ? await env.DB.prepare("SELECT body FROM snapshots WHERE checked=?")
            .bind(Number(id))
            .first()
        : await env.DB.prepare("SELECT body FROM summary WHERE id=1").first();
      if (row?.body) return new Response(row.body, { headers });
      return id
        ? json({ error: "Snapshot unavailable" }, 404)
        : json({ error: "No summary available" }, 503);
    } catch {
      console.error(
        "Gridwatch D1 read failed. Verify binding, schema and quotas.",
      );
      return json({ error: "D1 read failed. Check DB and migrations." }, 503);
    }
  },
};
