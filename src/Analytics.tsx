import { SourceInfo } from "./SourceInfo";
import { metricNote } from "./sourceNotes";
import { useState } from "react";
import { Download } from "lucide-react";
import {
  csv,
  fmt,
  sum,
  groupByPlace,
  utilities,
  type Row,
  type Area,
  type Key,
} from "./model";
import { archive } from "./useReports";

import { Study, Districts, Review } from "./AreaTools";
import type { Observation } from "./history";
type Metric = "affected" | "reports";
type Entry = { name: string; value: number; color?: string };
function Bars({ items, total }: { items: Entry[]; total: number }) {
  return (
    <div className="bars">
      {items.map(({ name, value, color }) => (
        <div className="breakdown" key={name}>
          <div className="chartline">
            <span>{name}</span>
            <strong>{fmt(value)}</strong>
            <small>
              {total ? ((100 * value) / total).toFixed(1) + "%" : "—"}
            </small>
          </div>
          <div className="bar">
            <span
              style={{
                background: color || "#2b63e7",
                width: (total ? (100 * value) / total : 0) + "%",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
function download(rows: Row[], checked: number) {
  const url = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "gridwatch-" +
    new Date(checked).toISOString().slice(0, 16).replace(":", "-") +
    "Z.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
type Props = {
  rows: Row[];
  checked: number;
  label: string;
  included: Key[];
  empty: string;
  observations: Observation[];
  locate: (area: Area) => void;
  start: "Overview" | "Area study";
};
export default function Analytics({
  rows,
  checked,
  label,
  included,
  empty,
  observations,
  locate,
  start,
}: Props) {
  const [tab, show] = useState<string>(start);
  const [metric, setMetric] = useState<Metric>("affected");
  const total = sum(rows),
    areas = groupByPlace(rows);
  const count = total[metric];
  const causes = new Map<string, number>();
  for (const r of rows)
    causes.set(r.cause, (causes.get(r.cause) ?? 0) + r[metric]);
  const byProvider = included.map((k) => ({
    name: utilities[k].name,
    value: sum(rows.filter((r) => r.key === k))[metric],
    color: utilities[k].color,
  }));
  const byPlace = areas.map((a) => ({ name: a.name, value: a[metric] }));
  const byCause = Array.from(causes, ([name, value]) => ({ name, value }));
  const descending = (a: Entry, b: Entry) => b.value - a.value;
  return (
    <>
      <h1>Outage analytics</h1>
      <div className="studytabs">
        {["Overview", "Area study", "Districts", "GIS review"].map((t) => (
          <button aria-pressed={t === tab} onClick={() => show(t)} key={t}>
            {t}
          </button>
        ))}
      </div>
      {tab !== "Districts" && (
        <p className="asof">
          {label} ·{" "}
          {archive ? "Fixed historical example" : "Scheduled every 15 min"} ·{" "}
          {included.length} of 3 feeds selected and reporting
        </p>
      )}
      {tab === "Area study" ? (
        <Study {...{ rows, observations, locate, included, empty }} />
      ) : tab === "Districts" ? (
        <Districts />
      ) : tab === "GIS review" ? (
        <Review
          key={checked + included.join()}
          {...{ rows, checked, locate, empty }}
        />
      ) : (
        <>
          <div className="metrics">
            {(
              [
                ["Est. affected", total.affected, "affected"],
                ["Outage reports", total.reports, "reports"],
                ["Nearby places", areas.length, "places"],
              ] as const
            ).map(([name, n, key]) => (
              <div key={name}>
                <span>
                  {name}
                  <SourceInfo note={metricNote(key, checked, archive)} />
                </span>
                <strong>{included.length ? fmt(Number(n)) : "—"}</strong>
              </div>
            ))}
          </div>
          {rows.length ? (
            <>
              <div className="charthead">
                <div className="segment" aria-label="Chart measure">
                  {(["affected", "reports"] as const).map((m) => (
                    <button
                      key={m}
                      aria-pressed={metric === m}
                      onClick={() => setMetric(m)}
                    >
                      {m === "affected" ? "Customers" : "Reports"}
                    </button>
                  ))}
                </div>
                <button
                  className="export"
                  onClick={() => download(rows, checked)}
                >
                  <Download />
                  Export selected data (.csv)
                </button>
              </div>
              <div className="charts">
                <div>
                  <h2>By utility</h2>
                  <Bars items={byProvider.sort(descending)} total={count} />
                  <h2>Reported causes</h2>
                  <Bars items={byCause.sort(descending)} total={count} />
                </div>
                <div>
                  <h2>Top nearby places</h2>
                  <Bars
                    items={byPlace.sort(descending).slice(0, 7)}
                    total={count}
                  />
                </div>
              </div>
            </>
          ) : (
            <p>{empty}</p>
          )}
          <p>
            Charts follow the map’s utility filters. Percentages use the
            selected total. Places are approximate. “Current Outage” is a
            utility label with no specific cause.
          </p>
        </>
      )}
    </>
  );
}
