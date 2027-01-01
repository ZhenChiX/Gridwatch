import test from "node:test";
import assert from "node:assert/strict";
import {
  briefHash,
  createBrief,
  readBrief,
  plainBrief,
  offset,
  locations,
  ranges,
} from "../src/brief.ts";
import { keys, sum } from "../src/model.ts";
import sample from "../src/snapshot.json" with { type: "json" };
const pine = locations.find(([n]) => n === "Pinehurst");
const now = Date.now();
test("Pinehurst grouped label and one-mile summary stay distinct", () => {
  const b = createBrief(sample, keys, true, pine, 1, now);
  assert.deepEqual(
    b.area.map((p) => p.name),
    ["Pinehurst", "Northgate", "Haller Lake"],
  );
  assert.deepEqual(b.area[0].counts, { reports: 10, affected: 310 });
  assert.deepEqual(b.totals, { reports: 39, affected: 449 });
  assert.match(plainBrief(b, "Archive"), /ARCHIVE/);
  assert.match(plainBrief(b, "Archive"), /PSE excluded/);
});
test("Every printable radius reconciles by place and by provider", () => {
  for (const place of locations)
    for (const r of ranges) {
      const b = createBrief(sample, keys, true, place, r, now);
      assert.equal(b.area[0].name, place[0]);
      assert.ok(b.area.length <= 10);
      assert.deepEqual(sum(b.area.map((p) => p.counts)), b.totals);
      assert.deepEqual(sum(b.providers.map((p) => p.counts)), b.totals);
      assert.deepEqual(readBrief(briefHash(place[0], r), true), {
        origin: place,
        miles: r,
        invalid: false,
      });
    }
});
test("Withhold stale and missing data. A valid empty set can show zero.", () => {
  const stale = createBrief(
    sample,
    keys,
    false,
    pine,
    1,
    sample.checked + 45 * 60000,
  );
  assert.equal(stale.totals, null);
  assert.match(plainBrief(stale, "Checked"), /STALE/);
  assert.doesNotMatch(plainBrief(stale, "Checked"), /449|310/);
  const missing = createBrief(sample, [], true, pine, 1, now);
  assert.equal(missing.area[0].counts, null);
  const partial = createBrief(sample, ["tpu"], true, pine, 1, now);
  assert.deepEqual(partial.totals, { reports: 0, affected: 0 });
  assert.equal(partial.providers.find((p) => p.key === "scl").counts, null);
});
test("Bearing places north up and east right. Malformed link keeps a safe default.", () => {
  const a = ["origin", 0, 0],
    n = offset(a, ["n", 1, 0]),
    e = offset(a, ["e", 0, 1]);
  assert.ok(n.y < 0 && e.x > 0 && Math.abs(n.miles - 69.093) < 0.01);
  assert.equal(readBrief("#brief/%FF/123", false).invalid, true);
});
