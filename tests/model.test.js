import test from "node:test";
import assert from "node:assert/strict";
import data from "../src/snapshot.json" with { type: "json" };
import { sum, groupByPlace, csv, validate, grade, keys } from "../src/model.ts";
test("published counts match the three independent source totals", () => {
  validate(data);
  assert.deepEqual(
    keys.map((key) => sum(data.rows.filter((r) => r.key === key))),
    [
      { reports: 358, affected: 1286 },
      { reports: 40, affected: 158 },
      { reports: 55, affected: 194 },
    ],
  );
  assert.deepEqual(sum(data.rows), { reports: 453, affected: 1638 });
});
test("place aggregation preserves both counts for every utility selection", () => {
  for (let mask = 0; mask < 8; mask++) {
    const rows = data.rows.filter((r) => mask & (1 << keys.indexOf(r.key)));
    const areas = groupByPlace(rows);
    assert.deepEqual(sum(areas), sum(rows));
    assert.equal(areas.length, new Set(rows.map((r) => r.place)).size);
  }
});
test("reject duplicate groups, missing counts, and unknown utilities or places", () => {
  for (const patch of [
    { affected: null },
    { affected: -1 },
    { reports: 0 },
    { key: "pse" },
    { place: "Mars" },
    { cause: "" },
  ]) {
    const bad = structuredClone(data);
    Object.assign(bad.rows[0], patch);
    assert.throws(() => validate(bad));
  }
  assert.throws(() =>
    validate({ ...data, rows: [...data.rows, data.rows[0]] }),
  );
});
test("timestamps are evaluated relative to the capture, never the viewer's clock", () => {
  for (const delta of [-3600001, 300001, NaN]) {
    const bad = structuredClone(data);
    bad.sources.tpu = bad.checked + delta;
    assert.throws(() => validate(bad));
  }
});
test("severity breaks match the legend", () => {
  assert.deepEqual(
    [1, 9, 10, 99, 100, 499, 500].map(grade),
    [0, 0, 1, 1, 2, 2, 3],
  );
});
test("CSV handles punctuation and spreadsheet formulas", () => {
  const text = csv([{ ...data.rows[0], cause: '=A1,"wind"' }]);
  assert.ok(text.includes('"\'=A1,""wind"""'));
});
