import test from "node:test";
import assert from "node:assert/strict";
import { condition, logCsv, monitor, minute } from "../src/monitor.ts";
import { unavailable } from "../src/collector.ts";
import sample from "../src/sample-later.json" with { type: "json" };
const now = sample.checked;
function at(minutesAgo, reports = 1) {
  const frame = structuredClone(sample);
  frame.checked = now - minutesAgo * minute;
  frame.feeds.scl.rows = [
    { key: "scl", place: "Seattle", cause: "Example", affected: 2, reports },
  ];
  for (const f of Object.values(frame.feeds)) f.modified = null;
  return frame;
}
test("The warning precedes expiry and a missing file has no successful checks", () => {
  assert.equal(condition(at(29), now), "Current");
  assert.equal(condition(at(30), now), "Overdue");
  assert.equal(condition(at(45), now), "Expired");
  assert.equal(monitor(null, now).records.length, 0);
  assert.equal(monitor(at(1440), now).records.length, 0);
});
test("Gaps, paused providers and first observed recoveries remain distinct in the public log", () => {
  const partial = at(75);
  partial.feeds.sno = {
    ...unavailable(),
    issue: { kind: "limit", status: 429, retryAt: now },
    paused: true,
  };
  const file = {
    ...at(15),
    history: [at(1500), at(90), partial, partial, at(30)],
  };
  const { slots, records, largest } = monitor(file, now);
  assert.equal(largest, 45 * minute);
  assert.equal(slots.length, 96);
  assert.equal(slots.filter((s) => s.total).length, 4);
  assert.equal(slots.filter((s) => s.failures).length, 1);
  assert.equal(records.length, 4);
  assert.deepEqual(records[1].events, ["Collection gap", "SNO recovered"]);
  assert.match(logCsv(records), /Paused/);
  assert.doesNotMatch(logCsv(records), /Seattle|Example/);
});
test("Rapid changes trigger review only between adjacent, successful, timely reads", () => {
  const events = (a, b) =>
    monitor({ ...b, history: [a] }, now).records[0].events;
  assert.deepEqual(events(at(15, 1), at(0, 26)), ["SCL · sharp rise"]);
  assert.deepEqual(events(at(15, 31), at(0, 1)), ["SCL · sharp drop"]);
  assert.deepEqual(events(at(15, 4), at(0, 6)), []);
  assert.deepEqual(events(at(40, 1), at(0, 90)), ["Collection gap"]);
});
