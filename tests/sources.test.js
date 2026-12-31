import test from "node:test";
import assert from "node:assert/strict";
import {
  publisherDate,
  utilityNote,
  layerNote,
  windNote,
  districtNote,
} from "../src/sourceNotes.ts";
import { city, street, serviceURL } from "../src/layerCatalog.ts";
import { stamp } from "../src/model.ts";
const time = Date.UTC(2024, 4, 5, 17, 30);
test("Only valid ArcGIS data edits can supply publisher timestamps", () => {
  assert.equal(
    publisherDate({
      editingInfo: { dataLastEditDate: time, lastEditDate: time + 360000 },
    }),
    time,
  );
  assert.equal(
    publisherDate({
      editingInfo: { lastEditDate: time, schemaLastEditDate: time },
    }),
    null,
  );
  for (const d of [
    null,
    undefined,
    -1,
    0,
    Date.now() + 3600000,
    String(time),
    NaN,
  ])
    assert.equal(publisherDate({ editingInfo: { dataLastEditDate: d } }), null);
});
test("All layer notes distinguish map retrieval from metadata and disabled layers", () => {
  for (const id of [...city, ...street]) {
    const off = layerNote(id, "Layer off");
    assert.equal(off.dates[0][1], "Layer off");
    assert.equal(off.metadata, serviceURL(id));
    assert.equal(layerNote(id, "", time).dates[0][1], stamp(time));
  }
});
test("Unavailable, archive and link-only feeds do not borrow dates", () => {
  const snapshot = {
    checked: time,
    sources: { scl: 0, sno: 0, tpu: time - 3600000 },
  };
  assert.deepEqual(utilityNote("pse", snapshot, false, "").dates, [
    ["Collection", "Link only"],
  ]);
  assert.equal(
    utilityNote("scl", snapshot, false, "Unavailable").dates[2][1],
    "Unavailable",
  );
  const archive = utilityNote("tpu", snapshot, true, "Archived").dates;
  assert.deepEqual(archive[0], ["Archive capture", stamp(time)]);
  assert.deepEqual(archive[2], ["Layer edit", stamp(time - 3600000)]);
});
test("Study dates reflect the measured context", () => {
  assert.equal(windNote(time).dates[1][1], "No qualifying reading");
  assert.equal(
    windNote(time, { observed: time - 60000, station: "KSEA" }).dates[1][1],
    stamp(time - 60000),
  );
  assert.deepEqual(
    districtNote("canopy").dates.map((d) => d[1]),
    ["2016", "2016 and 2021"],
  );
  assert.ok(districtNote("overhead").dates[1][1].endsWith(" PT"));
});
