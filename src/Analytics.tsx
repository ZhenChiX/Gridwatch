import { Trends, type Timeline } from "./Timeline";
import { SourceInfo } from "./SourceInfo";
import { metricNote } from "./sourceNotes";
import { useState } from "react";
import {
  Download,
  Users,
  Zap,
  MapPin,
  Clock3,
  ChartNoAxesColumn,
  Activity,
  MapPinned,
} from "lucide-react";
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
import type { analyticsPages } from "./Workspace";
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
function UtilityRing({
  entries,
  count,
  metric,
}: {
  entries: Entry[];
  count: number;
  metric: Metric;
}) {
  let offset = 0;
  return (
    <div className="utilityRing" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        {entries.map(({ name, value, color }) => {
          const share = (100 * value) / count;
          const segment = (
            <circle
              key={name}
              cx="60"
              cy="60"
              r="52"
              pathLength="100"
              fill="none"
              stroke={color}
              strokeWidth="14"
              strokeDasharray={share + " 100"}
              strokeDashoffset={-offset}
            />
          );
          offset += share;
          return segment;
        })}
      </svg>
      <div>
        {fmt(count)}
        <small>{metric === "affected" ? "Customers" : "Reports"}</small>
      </div>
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
  timeline: Timeline;
  replayOnMap: () => void;
  rows: Row[];
  checked: number;
  label: string;
  included: Key[];
  empty: string;
  observations: Observation[];
  locate: (area: Area) => void;
  page: (typeof analyticsPages)[number];
};
export default function Analytics({
  timeline,
  replayOnMap,
  rows,
  checked,
  label,
  included,
  empty,
  observations,
  locate,
  page,
}: Props) {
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
  byProvider.sort(descending);
  return (
    <div className="analysisPage">
      {page !== "districts" && (
        <div className="asof">
          <span>
            <Clock3 />
            {label}
          </span>
          <span>
            {timeline.pinned
              ? "Historical snapshot"
              : archive
                ? "Fixed historical example"
                : "15 min collection target"}
          </span>
          <span>{included.length} of 3 feeds selected and reporting</span>
        </div>
      )}
      {page === "area-study" ? (
        <Study {...{ rows, observations, locate, included, empty }} />
      ) : page === "districts" ? (
        <Districts />
      ) : page === "gis-review" ? (
        <Review
          replay={!!timeline.pinned}
          key={checked + included.join()}
          {...{ rows, checked, locate, empty }}
        />
      ) : (
        <>
          <div className="metrics">
            {(
              [
                ["Est. affected", total.affected, "affected", Users],
                ["Outage reports", total.reports, "reports", Zap],
                ["Nearby places", areas.length, "places", MapPin],
              ] as const
            ).map(([name, n, key, Icon]) => (
              <div key={name} className={"metric " + key}>
                <i>
                  <Icon />
                </i>
                <span>
                  {name}
                  <SourceInfo note={metricNote(key, checked, archive)} />
                </span>
                <strong>{included.length ? fmt(Number(n)) : "—"}</strong>
              </div>
            ))}
          </div>
          {!archive && <Trends t={timeline} open={replayOnMap} />}
          {rows.length ? (
            <>
              <div className="charthead overviewHead">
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
                  <span>Export selected data (.csv)</span>
                  <b>Export CSV</b>
                </button>
              </div>
              <div className="charts">
                <div>
                  <h2>
                    <ChartNoAxesColumn />
                    By utility
                  </h2>
                  {count > 0 && (
                    <UtilityRing
                      entries={byProvider}
                      count={count}
                      metric={metric}
                    />
                  )}
                  <Bars items={byProvider} total={count} />
                </div>
                <div>
                  <h2>
                    <Activity />
                    Reported causes
                  </h2>
                  <Bars items={byCause.sort(descending)} total={count} />
                </div>
                <div>
                  <h2>
                    <MapPinned />
                    Top nearby places
                  </h2>
                  <Bars
                    items={byPlace.sort(descending).slice(0, 7)}
                    total={count}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="emptyPanel">
              <p>{empty}</p>
              {!archive && <a href="?view=archive#analytics">View archive</a>}
            </div>
          )}
          <p>
            Charts follow the map’s utility filters. Percentages use the
            selected total. Places are approximate. “Current Outage” is a
            utility label with no specific cause.
          </p>
        </>
      )}
    </div>
  );
}
