import { collectFile } from "./collect.js";
import { interval } from "../src/collector.ts";

// A single conditional write claims a run across isolates. A failed run leaves
// the last publication intact and its claim expires before the next slot.
export async function refresh(db) {
  const now = Date.now();
  const claim = await db
    .prepare(
      "UPDATE summary SET lease=? WHERE id=1 AND lease<? AND checked<=? RETURNING body",
    )
    .bind(now, now - 120000, now - interval + 60000)
    .first();
  if (!claim) {
    console.log("Collection skipped during cooldown or active lease");
    return;
  }
  const file = await collectFile(claim.body ?? undefined);
  const result = await db
    .prepare(
      "UPDATE summary SET checked=?, body=?, lease=0 WHERE id=1 AND lease=? AND checked<?",
    )
    .bind(file.checked, JSON.stringify(file), now, file.checked)
    .run();
  if (result.meta.changes !== 1) throw Error("Publication superseded");
  if (!Object.values(file.feeds).some((f) => f.state === "ok"))
    throw Error("All feeds unavailable. Diagnostics published.");
}

export default {
  async scheduled(_event, env) {
    if (env.COLLECTION_ENABLED === "true") await refresh(env.DB);
  },
  async fetch(req, env) {
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (new URL(req.url).pathname !== "/latest.json")
      return Response.json({ error: "Not found" }, { status: 404, headers });
    if (req.method !== "GET")
      return Response.json(
        { error: "GET only" },
        { status: 405, headers: { ...headers, Allow: "GET" } },
      );
    try {
      const row = await env.DB.prepare(
        "SELECT body FROM summary WHERE id=1",
      ).first();
      if (row?.body) return new Response(row.body, { headers });
    } catch {
      console.error("Summary read failed");
    }
    return Response.json(
      { error: "No summary available" },
      { status: 503, headers },
    );
  },
};
