import test from "node:test";
import assert from "node:assert/strict";
import {
  bounds,
  differences,
  parsePage,
  verifyFrame,
  summarizeFrame,
  readDay,
} from "../src/replay.ts";
import { interval } from "../src/collector.ts";
import { currentView } from "../src/live.ts";
const pt = (n, affected, reporting = 3) => ({
  checked: 1730000000000 + n * interval,
  affected,
  reporting,
  reports: reporting ? 1 : null,
});

test("Pacific calendar covers both DST changes and clips the open day", () => {
  for (const [date, hours] of [
    ["2025-03-09", 23],
    ["2025-11-02", 25],
    ["2025-02-01", 24],
  ]) {
    const { from, to } = bounds(date, Date.UTC(2026, 1, 1));
    assert.equal((to - from) / 3600000, hours);
  }
  const time = Date.parse("2025-03-09T18:00:00Z");
  assert.deepEqual(bounds("2025-03-09", time), {
    from: Date.parse("2025-03-09T08:00:00Z"),
    to: time + 1,
  });
  assert.throws(() => bounds("2025-02-30", time));
  assert.throws(() => bounds("2026-02-25", time));
});
test("Changes exclude missing feeds and gaps, including recovery and zero", () => {
  const changes = differences(
    [
      pt(0, 0),
      pt(1, 30),
      pt(2, 3, 2),
      pt(3, 150),
      pt(5, 0),
      pt(6, 10),
      pt(7, null, 0),
    ],
    "affected",
  );
  assert.deepEqual(
    changes.map((x) => x.delta),
    [null, 30, null, null, null, 10, null],
  );
  assert.deepEqual(
    changes.filter((x) => x.sharp).map((x) => x.affected),
    [30],
  );
  assert.equal(changes[4].gap, true);
  assert.equal(differences([pt(0, 100), pt(1, 1)], "reports")[1].delta, 0);
});
test("Reject invalid points, pagination and mismatching detail", () => {
  const x = pt(0, 4),
    start = x.checked - 1,
    end = x.checked + 1;
  for (const items of [
    [x, x],
    [{ ...x, affected: -1 }],
    [{ ...x, reporting: 0 }],
    [pt(1, 2)],
    [{ ...x, reports: null }],
  ])
    assert.throws(() => parsePage({ items, nextTo: null }, start, end));
  assert.throws(() => parsePage({ items: [x], nextTo: end }, start, end));
  const feed = { state: "ok", modified: null, rows: [] };
  const value = {
    checked: x.checked,
    feeds: {
      tpu: feed,
      sno: feed,
      scl: {
        ...feed,
        rows: [
          {
            key: "scl",
            place: "Seattle",
            cause: "Wind",
            reports: 1,
            affected: 4,
          },
        ],
      },
    },
  };
  assert.deepEqual(summarizeFrame(value), x);
  assert.deepEqual(
    currentView(verifyFrame(value, x), x.checked),
    currentView(value, x.checked),
  );
  assert.equal(currentView(value, x.checked + 3 * interval).stale, true);
  assert.throws(() => verifyFrame(value, pt(1, 4)));
  assert.throws(() => verifyFrame(value, pt(0, 2)));
});
test("Fetch 100 autumn checks with an exclusive cursor and no duplicate rows", async (t) => {
  const { from, to } = bounds("2025-11-02");
  let count = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    const u = new URL(url);
    assert.equal(u.pathname, "/api/v1/history");
    assert.equal(Number(u.searchParams.get("from")), from);
    const top = Number(u.searchParams.get("to"));
    assert.equal(top, count++ === 0 ? to : from + 4 * interval);
    const items = Array.from(
      { length: Math.min((top - from) / interval, 96) },
      (_, i) => ({ ...pt(i, 0), checked: top - (i + 1) * interval }),
    );
    return Response.json({
      items,
      nextTo: items.length === 96 ? items.at(-1).checked : null,
    });
  });
  const list = await readDay("2025-11-02");
  assert.equal(count, 2);
  assert.equal(list.length, 100);
  assert.equal(list[0].checked, from);
  assert.equal(list.at(-1).checked, to - interval);
});
