import test from "node:test";
import assert from "node:assert/strict";
import {
  street,
  city,
  layerQuery,
  limit,
  validateLayer,
  counts,
  TooDense,
} from "../src/layerCatalog.ts";
import { revise, labExport } from "../src/reviewLab.ts";

const bbox = "-122.4,47.64,-122.3,47.68";
const point = (code) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [-122.37, 47.65] },
  properties: { HAS_STREETLIGHT: code },
});
const collection = (...features) => ({ type: "FeatureCollection", features });

test("street queries always have a WGS84 extent and limited fields", () => {
  for (const id of street) {
    assert.throws(() => layerQuery(id), /extent/);
    const q = new URL(layerQuery(id, bbox)).searchParams;
    assert.equal(q.get("geometry"), bbox);
    assert.equal(q.get("inSR"), "4326");
    assert.equal(q.get("outSR"), "4326");
    assert.equal(q.get("resultRecordCount"), String(limit));
    assert.ok(!q.get("outFields").includes("*"));
  }
  for (const id of city)
    assert.equal(new URL(layerQuery(id)).searchParams.has("geometry"), false);
});
test("unknown categories remain in counts and valid empty collections remain empty", () => {
  const data = validateLayer(
    "poles",
    collection(...["YES", "NO", null, "new", "YES", "constructor"].map(point)),
  );
  assert.deepEqual(counts("poles", data), { YES: 2, NO: 1, unknown: 3 });
  assert.deepEqual(counts("lines", validateLayer("lines", collection())), {});
});
test("truncated, invalid or changed responses cannot become totals", () => {
  for (const partial of [
    { ...collection(), exceededTransferLimit: true },
    { ...collection(), properties: { exceededTransferLimit: true } },
    collection(...Array(limit).fill(point("NO"))),
  ])
    assert.throws(() => validateLayer("poles", partial), TooDense);
  for (const bad of [
    { error: { code: 403 } },
    null,
    collection({ ...point("YES"), properties: {} }),
    collection({
      ...point("YES"),
      geometry: { type: "Point", coordinates: [47, -122] },
    }),
  ])
    assert.throws(() => validateLayer("poles", bad));
  assert.throws(() => validateLayer("lines", collection(point("YES"))));
});
test("practice edits require evidence, retain history and restore the null baseline", () => {
  const at = "2026-12-31T12:00:00Z";
  assert.throws(() => revise([], "F01", "accept", at));
  assert.throws(() => revise([], "D02", "rollback", at));
  const hold = revise([], "F01", "hold", at);
  const accepted = revise(hold, "D02", "accept", at);
  assert.equal(labExport(hold).height, null);
  assert.equal(labExport(accepted).height, 40);
  assert.throws(() => revise(accepted, "D02", "accept", at));
  const restored = labExport(revise(accepted, "D02", "rollback", at));
  assert.equal(restored.geometryChanged, false);
  assert.equal(restored.height, null);
  assert.equal(restored.history[2].oldHeight, 40);
  assert.equal(restored.history.length, 3);
});
