import test from "node:test";
import assert from "node:assert/strict";
import { collect, interval, summarize, unavailable } from "../src/collector.ts";
import { currentView, checkPayload } from "../src/live.ts";
import { sum } from "../src/model.ts";
const sample = {
  id: "test-id",
  lat: 47.6,
  lng: -122.33,
  cause: "Wind",
  n: 3,
  updated: 1,
};
test("Duplicate IDs only count once within each utility, with no raw locations or IDs in the published file", async () => {
  const result = await collect(async (key) => summarize(key, [sample, sample]));
  const view = currentView(checkPayload(result), result.checked);
  assert.deepEqual(sum(view.snapshot.rows), { affected: 9, reports: 3 });
  assert.doesNotMatch(JSON.stringify(result), /test-id|47\.6|-122\.33/);
});
test("Old incident edits do not expire a newly collected response", async () => {
  const result = await collect(async (key) => summarize(key, [sample]));
  assert.equal(
    currentView(result, result.checked + 3 * interval - 1).available.length,
    3,
  );
  const view = currentView(result, result.checked + 3 * interval);
  assert.equal(view.stale, true);
  assert.equal(view.available.length, 0);
  assert.equal(view.snapshot.rows.length, 0);
});
test("Verified zero and missing provider are distinct", async () => {
  const result = await collect(async (key) =>
    key === "sno" ? unavailable() : summarize(key, []),
  );
  const view = currentView(checkPayload(result), result.checked);
  assert.deepEqual(view.available, ["scl", "tpu"]);
  assert.deepEqual(view.snapshot.rows, []);
});
test("A broken feed does not hide the other two", async () => {
  const result = await collect(async (key) =>
    summarize(key, [key === "sno" ? { ...sample, n: null } : sample]),
  );
  assert.equal(result.feeds.sno.state, "unavailable");
  assert.equal(currentView(result, result.checked).snapshot.rows.length, 2);
  result.feeds.scl.rows[0].key = "tpu";
  assert.throws(() => checkPayload(result));
});
