import { SourceInfo } from "./SourceInfo";
import {
  comparisonNote,
  districtNote,
  windNote,
  metricNote,
} from "./sourceNotes";
import { useState } from "react";
import { ArrowUpRight, MapPin, Download } from "lucide-react";
import {
  fmt,
  stamp,
  groupByPlace,
  sum,
  type Row,
  type Area,
  type Key,
} from "./model";
import {
  category,
  compare,
  reviewGeo,
  districts,
  lineShare,
  lineDate,
} from "./study";
import type { Observation } from "./history";
import { archive } from "./useReports";
type Locate = { locate: (area: Area) => void; rows: Row[] };
const pct = (n: number) => n.toFixed(1) + "%";
const signed = (n: number) => (n > 0 ? "+" + fmt(n) : fmt(n));
const notice = (
  <a href="./SCL-NOTICE.txt" target="_blank" rel="noopener">
    City Light data notice <ArrowUpRight className="linkArrow" aria-hidden />
  </a>
);
const methodology = (
  <a
    href="https://github.com/ZhenChiX/Gridwatch/blob/main/docs/RESEARCH.md"
    target="_blank"
    rel="noopener"
  >
    Sources & methods <ArrowUpRight className="linkArrow" aria-hidden />
  </a>
);
const categories = [
  "All",
  "Vegetation",
  "Weather",
  "Equipment",
  "Planned",
  "Unresolved",
  "Other label",
];
function CauseFilter({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  return (
    <select
      aria-label="Cause group"
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      {categories.map((c) => (
        <option key={c} value={c}>
          {c === "All" ? "All causes" : c}
        </option>
      ))}
    </select>
  );
}
export function Study({
  rows,
  locate,
  observations,
  included,
  empty,
}: Locate & { observations: Observation[]; included: Key[]; empty: string }) {
  const [cause, setCause] = useState("All"),
    [name, choose] = useState(""),
    [query, search] = useState(""),
    [order, sort] = useState("appearances");
  const { frames, places } = compare(observations, included, cause);
  if (!frames.length)
    return (
      <p>
        {empty} {methodology}
      </p>
    );
  const first = frames[0],
    last = frames[frames.length - 1];
  const gaps = frames.some(
    (f, i) => i && f.checked - frames[i - 1].checked > 30 * 60000,
  );
  const visible = places.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  if (order === "impact") visible.sort((a, b) => b.peak - a.peak);
  if (order === "recent") visible.sort((a, b) => b.last - a.last);
  const p = visible.find((a) => a.name === name) ?? visible[0];
  const target = p && groupByPlace(rows).find((a) => a.name === p.name);
  const repeats = places.filter((p) => p.hits > 1).length;
  return (
    <>
      <div className="studytime">
        <strong>{archive ? "Two archive samples" : "Up to 24 hours"}</strong> ·{" "}
        {stamp(first.checked)}
        {frames.length > 1 && " → " + stamp(last.checked)}
        <br />
        {frames.length} comparable check{frames.length !== 1 ? "s" : ""} of{" "}
        {observations.length} collected ·{" "}
        {frames.length > 1
          ? repeats + " places seen more than once"
          : "Waiting for another comparable check"}
        <SourceInfo
          note={comparisonNote(first.checked, last.checked, archive)}
        />
        {gaps && <b> · Gap over 30 min</b>}
      </div>
      <div className="filters">
        <input
          type="search"
          aria-label="Find a place"
          placeholder="Find a place"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <CauseFilter value={cause} change={setCause} />
        <select
          value={order}
          aria-label="Rank places by"
          onChange={(e) => sort(e.target.value)}
        >
          <option value="appearances">Most checks</option>
          <option value="impact">Highest peak</option>
          <option value="recent">Latest impact</option>
        </select>
      </div>
      <div className="studygrid">
        <div className="ranked">
          <div className="rank">
            <span>Nearby place</span>
            <span>Seen</span>
            <span>Peak</span>
            <span>Last</span>
          </div>
          {visible.map((a) => (
            <button
              key={a.name}
              className="rank"
              aria-pressed={a === p}
              onClick={() => choose(a.name)}
            >
              <span>{a.name}</span>
              <span>
                {a.hits}/{frames.length}
              </span>
              <span>{fmt(a.peak)}</span>
              <span>{fmt(a.last)}</span>
            </button>
          ))}
          {!p && <p>No matching reports.</p>}
        </div>
        {p && (
          <section className="profile">
            <div className="profilehead">
              <h3>{p.name}</h3>
              {target && (
                <button onClick={() => locate(target)}>
                  <MapPin />
                  Map
                </button>
              )}
            </div>
            <div className="valuepair">
              <span>
                <strong>{fmt(p.peak)}</strong>Peak affected
              </span>
              <span>
                <strong>{p.delta == null ? "—" : signed(p.delta)}</strong>Last
                minus first
              </span>
            </div>
            <div
              className="mini"
              aria-label="Estimated affected customers by check"
            >
              {p.series.map((n, i) => (
                <span
                  key={frames[i].checked}
                  title={stamp(frames[i].checked) + " · " + fmt(n)}
                  style={{
                    height: Math.max(2, (100 * n) / (p.peak || 1)) + "%",
                    background: n ? "#2b65eb" : "#8c9bb1",
                  }}
                />
              ))}
            </div>
            <small>Peak at {stamp(p.peakTime)}</small>
            <dl>
              <dt>
                Wind at peak check{" "}
                <SourceInfo note={windNote(p.peakTime, p.wind)} />
              </dt>
              <dd>
                {p.wind ? (
                  <>
                    {p.wind.knots} kt
                    {p.wind.gust !== null &&
                      " · gust " + p.wind.gust + " kt"} · {p.wind.station} (
                    {p.wind.km.toFixed(1)} km)
                    <small>{stamp(p.wind.observed)}</small>
                  </>
                ) : (
                  "No nearby reading"
                )}
              </dd>
              <dt>
                Seattle district context{" "}
                <SourceInfo note={districtNote("both")} />
              </dt>
              <dd>
                {p.dist ? (
                  <>
                    D{p.dist.id} · {pct(p.dist.after)} canopy ·{" "}
                    {pct(lineShare(p.dist.id).pct)} overhead segments
                  </>
                ) : (
                  "Outside mapped districts"
                )}
              </dd>
              <dt>Reported labels across checks</dt>
              <dd>{p.causes.join(" · ")}</dd>
            </dl>
          </section>
        )}
      </div>
      <p>
        Seen counts checks with matching reports. One outage may appear many
        times. Peak and last are estimated customers. Bars show successive
        checks with equal spacing, even across gaps. Only checks covering all
        selected reporting utilities qualify.
      </p>
      <p>
        Wind comes from a station within 30 km at or before collection. It may
        differ from conditions at outage onset. District context applies to the
        place label only. See Districts for limitations. {methodology} ·{" "}
        {notice}
      </p>
    </>
  );
}
const projection = (x: number, y: number) => [
  (x + 122.451) * 855,
  (47.741 - y) * 1260,
];
function path(polygons: number[][][][]) {
  return polygons
    .flatMap((poly) =>
      poly.map(
        (ring) =>
          "M" +
          ring
            .map(([x, y]) =>
              projection(x, y)
                .map((c) => c.toFixed(1))
                .join(","),
            )
            .join("L") +
          "Z",
      ),
    )
    .join(" ");
}
const shapes = districts.map((d) => ({
  ...d,
  path: path(d.polygons),
  ...lineShare(d.id),
}));
export function Districts() {
  const [metric, change] = useState<"after" | "pct">("pct");
  const [id, select] = useState(5);
  const selected = shapes.find((d) => d.id === id)!;
  const sorted = [...shapes].sort((a, b) => b[metric] - a[metric]);
  return (
    <>
      <div className="charthead">
        <div className="segment">
          <button aria-pressed={metric === "pct"} onClick={() => change("pct")}>
            Overhead share
          </button>
          <button
            aria-pressed={metric === "after"}
            onClick={() => change("after")}
          >
            Tree canopy
          </button>
        </div>
        <a
          href={
            "?map=infrastructure&scale=city&theme=" +
            (metric === "pct" ? "overhead" : "canopy") +
            (archive ? "&view=archive" : "")
          }
        >
          View districts on map{" "}
          <ArrowUpRight className="linkArrow" aria-hidden />
        </a>
      </div>
      <div className="studygrid geo">
        <svg
          viewBox="0 0 200 330"
          role="img"
          aria-label="Historical Seattle districts. Darker areas have higher values. Select a district on the list."
        >
          {shapes.map((d) => (
            <path
              key={d.id}
              d={d.path}
              fillRule="evenodd"
              fill={metric === "pct" ? "#184cb3" : "#006958"}
              fillOpacity={0.25 + (0.72 * (6 - sorted.indexOf(d))) / 6}
              stroke="white"
              strokeWidth="1.3"
              onClick={() => select(d.id)}
            >
              <title>
                District {d.id} · {pct(d[metric])}
              </title>
            </path>
          ))}
          <path
            d={selected.path}
            fill="none"
            stroke="#ffb119"
            strokeWidth="2.6"
            pointerEvents="none"
          />
        </svg>
        <div className="districtlist">
          <h3>
            {metric === "pct"
              ? "Overhead share of segments"
              : "Canopy cover in 2021"}
          </h3>
          {sorted.map((d) => (
            <button
              key={d.id}
              onClick={() => select(d.id)}
              aria-pressed={d.id === id}
            >
              District {d.id}
              <span>
                <i
                  style={{
                    width: pct(d[metric]),
                    background: metric === "pct" ? "#2763e7" : "#00806c",
                  }}
                />
              </span>
              <strong>{pct(d[metric])}</strong>
            </button>
          ))}
          <div className="studytime">
            <strong>District {id}</strong> · {fmt(selected.overhead)} overhead
            and {fmt(selected.underground)} underground segments.
            <br />
            Canopy changed from {pct(selected.before)} in 2016 to{" "}
            {pct(selected.after)} in 2021.
          </div>
        </div>
      </div>
      <p>
        <SourceInfo
          note={districtNote(metric === "pct" ? "overhead" : "canopy")}
          text="Source & method"
        />{" "}
        Darker shading indicates higher rank among seven districts. The line
        layer combines wires into segments and only shows underground lines
        within rights of way. Segments crossing a boundary count in both
        districts. Segment shares differ from mileage.
      </p>
      <p>
        These district layers are independent of the outage filters. Canopy
        covers all mapped trees, including trees far from lines. Neither layer
        measures asset age, condition or failure probability.
      </p>
      <p>
        Seattle City Light · {stamp(Date.parse(lineDate))} · {notice}
        <br />
        Seattle / University of Vermont · {methodology} ·{" "}
        <a
          href="https://seattlecitygis.maps.arcgis.com/apps/instant/sidebar/index.html?appid=a76ee217801e46aeb0573e3b654dc4c7"
          target="_blank"
          rel="noopener"
        >
          Lake Forest Park outage history{" "}
          <ArrowUpRight className="linkArrow" aria-hidden />
        </a>
      </p>
    </>
  );
}
export function Review({
  replay,
  rows,
  checked,
  locate,
  empty,
}: Locate & { checked: number; empty: string; replay: boolean }) {
  const [cause, setCause] = useState("All"),
    [query, search] = useState(""),
    [flags, flag] = useState<Record<string, string>>({});
  const matches = rows.filter(
    (r) =>
      (cause === "All" || category(r.cause) === cause) &&
      r.place.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const areas = groupByPlace(matches);
  const unresolved = sum(
    matches.filter((r) => category(r.cause) === "Unresolved"),
  ).reports;
  const all = groupByPlace(rows);
  function exportFile() {
    const data = reviewGeo(
      matches,
      checked,
      replay ? "replay" : archive ? "archive" : "live",
      flags,
    );
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data)], { type: "application/geo+json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gridwatch-review-" + checked + ".geojson";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <div className="reviewControls">
        {" "}
        <div className="filters">
          <input
            type="search"
            placeholder="Find a place"
            aria-label="Review place"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <CauseFilter value={cause} change={setCause} />
          <button
            className="export"
            disabled={!areas.length}
            onClick={exportFile}
          >
            <Download />
            GeoJSON
          </button>
        </div>
        <div className="studytime">
          <SourceInfo note={metricNote("review", checked, archive)} />{" "}
          {rows.length ? (
            <>
              {areas.length} places · {fmt(sum(matches).reports)} reports ·{" "}
              {fmt(unresolved)} with unresolved causes ·{" "}
              {areas.filter((a) => flags[a.name]).length} flagged
            </>
          ) : (
            empty
          )}
        </div>
      </div>
      <div className="ranked review">
        {areas.map((a) => (
          <div className="reviewrow" key={a.name}>
            <div>
              <button
                onClick={() => locate(all.find((x) => x.name === a.name)!)}
              >
                {a.name} <ArrowUpRight />
              </button>
              <small>
                {fmt(a.affected)} affected · {fmt(a.reports)} reports ·{" "}
                {[...new Set(a.rows.map((r) => r.cause))].join(", ")}
              </small>
            </div>
            <select
              aria-label={"Review " + a.name}
              value={flags[a.name] || ""}
              onChange={(e) => flag({ ...flags, [a.name]: e.target.value })}
            >
              <option value="">Unreviewed</option>
              <option>Check location</option>
              <option>Check cause</option>
              <option>Check count</option>
              <option>Needs evidence</option>
            </select>
          </div>
        ))}
        {!areas.length && !!rows.length && <p>No matching reports.</p>}
      </div>
      <p>
        Flag a place for follow-up, then export matching rows as one point per
        place for QGIS or ArcGIS. All coordinates are approximate place labels.
        The map opens with all selected causes. Flags apply to the place across
        causes and reset when you leave GIS review, change utilities or receive
        a new collection. No edits are sent to utilities. {methodology}
      </p>
    </>
  );
}
