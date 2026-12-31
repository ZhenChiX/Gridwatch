// Convert a local normalized capture to display-only counts. No network requests.
import { readFileSync } from "node:fs";
import { nearest } from "../src/places.ts";
import { validate } from "../src/model.ts";
const input = JSON.parse(readFileSync(process.argv[2], "utf8"));
const groups = new Map();
const sources = {};
for (const key of ["scl", "sno", "tpu"]) {
  const feed = input.feeds[key];
  if (feed?.state !== "recent")
    throw Error("Expected all three feeds to be recent at capture");
  sources[key] = feed.modified;
  const seen = new Set();
  for (const r of feed.rows) {
    if (
      !r.id ||
      !Number.isInteger(r.n) ||
      r.n < 0 ||
      !Number.isFinite(r.lat) ||
      !Number.isFinite(r.lng)
    )
      throw Error("Invalid incident");
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const place = nearest(r);
    const cause = r.cause || "Unspecified";
    const id = JSON.stringify([key, place, cause]);
    const group = groups.get(id) ?? {
      key,
      place,
      cause,
      reports: 0,
      affected: 0,
    };
    group.reports++;
    group.affected += r.n;
    groups.set(id, group);
  }
}
const snapshot = {
  checked: input.checked,
  sources,
  rows: [...groups.values()],
};
validate(snapshot);
console.log(JSON.stringify(snapshot, null, 2));
