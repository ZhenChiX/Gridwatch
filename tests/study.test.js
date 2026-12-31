import test from "node:test";
import assert from "node:assert/strict";
import { keys, sum } from "../src/model.ts";
import { winds, nearWind } from "../src/weather.ts";
import {
  compare,
  reviewGeo,
  districtAt,
  districts,
  lineShare,
} from "../src/study.ts";
import { rolling, prior, day, fixed, observation } from "../src/history.ts";
import first from "../src/snapshot.json" with { type: "json" };
import second from "../src/sample-later.json" with { type: "json" };
import wind from "../src/sample-wind.json" with { type: "json" };
const samples = [fixed(first, wind), observation(second)];
test("Archive pair compares real observations without adding customers across time", () => {
  const { frames, places } = compare(samples, keys);
  assert.deepEqual(
    frames.map((r) => r.affected),
    [1638, 146],
  );
  assert.equal(places.length, 54);
  assert.deepEqual(
    places
      .filter((p) => p.hits === 2)
      .map((p) => p.name)
      .sort(),
    ["Lynnwood", "Tukwila"],
  );
  assert.equal(places.filter((p) => p.dist).length, 17);
  assert.equal(places.find((p) => p.name === "Pinehurst").peak, 310);
  assert.equal(
    places.reduce((s, p) => s + p.delta, 0),
    146 - 1638,
  );
  const veg = compare(samples, ["sno"], "Vegetation");
  assert.equal(veg.frames[1].affected, 142);
});
test("Missing coverage cannot turn into a zero or false decline", () => {
  const partial = { ...samples[1], available: ["sno"] };
  const all = compare([samples[0], partial], keys);
  assert.equal(all.frames.length, 1);
  assert.equal(all.places[0].delta, null);
  assert.equal(compare([samples[0], partial], ["sno"]).frames.length, 2);
  assert.equal(compare(samples, []).frames.length, 0);
});
test("History is flat, ordered, unique, capped and expires by elapsed time", () => {
  const t = second.checked,
    priorFile = { ...second, checked: t - 500 };
  const file = rolling(second, {
    ...priorFile,
    history: [null, { ...second, checked: t - day }],
  });
  assert.equal(file.history.length, 1);
  assert.equal(file.history[0].history, undefined);
  assert.throws(() => rolling(second, second));
  const history = Array.from({ length: 102 }, (_, i) => ({
    ...second,
    checked: t - 110 + i,
  }));
  assert.equal(prior({ ...second, history }).length, 95);
  assert.equal(
    prior({ ...second, history: [priorFile, priorFile, second] }).length,
    1,
  );
});
test("Wind matching ignores future, invalid, stale and distant observations", () => {
  const w = wind[0],
    t = w.observed;
  assert.equal(winds([w, { ...w, observed: t + 1 }], t)[0].observed, t);
  assert.deepEqual(winds([w], t + 91 * 60000), []);
  assert.deepEqual(winds([{ ...w, knots: null }], t), []);
  assert.equal(nearWind(46, -120, [w]), undefined);
  assert.equal(nearWind(w.lat, w.lng, [w]).km, 0);
  assert.equal(
    winds(
      [
        {
          icaoId: w.station,
          lat: w.lat,
          lon: w.lng,
          obsTime: t / 1000,
          wspd: 0,
        },
      ],
      t,
      true,
    )[0].knots,
    0,
  );
});
test("Historical district join has explicit noncoverage and valid OH/UG denominators", () => {
  assert.equal(districtAt(-122.33, 47.72).id, 5);
  assert.equal(districtAt(-122.44, 47.25), undefined);
  assert.equal(districts.length, 7);
  for (const d of districts) {
    const mix = lineShare(d.id);
    assert.ok(mix.pct > 0 && mix.pct < 100 && d.after >= 0 && d.after <= 100);
  }
});
test("GeoJSON uses longitude first and retains review status and snapshot provenance", () => {
  const file = reviewGeo(first.rows, first.checked, "archive", {
    Pinehurst: "Check cause",
  });
  assert.equal(file.features.length, 51);
  assert.equal(file.features[0].properties.review, "Check cause");
  assert.deepEqual(file.features[0].geometry.coordinates, [-122.318, 47.718]);
  assert.equal(
    file.features.reduce((s, r) => s + r.properties.estimated_affected, 0),
    sum(first.rows).affected,
  );
  assert.ok(
    file.features.find((f) => f.properties.place === "Tacoma").properties
      .district_2016 === null,
  );
});
