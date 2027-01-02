import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  History,
  Radio,
  X,
  MapPin,
  Download,
} from "lucide-react";
import { workerUrl } from "./delivery";
import { describe, failure } from "./failure";
import { prior, type WindowFile } from "./history";
import { SourceInfo } from "./SourceInfo";
import { fmt } from "./model";
import type { Live } from "./collector";
import {
  differences,
  pacificDay,
  readDay,
  readFrame,
  summarizeFrame,
  verifyFrame,
  timeLabel,
  type Measure,
  type Point,
} from "./replay";

export function useTimeline(payload: WindowFile | null) {
  const [date, choose] = useState("");
  const [retry, reload] = useState(0);
  const [result, save] = useState<{
    date: string;
    points: Point[];
    error?: string;
  }>();
  const [pinned, pin] = useState<Live | null>(null);
  const [loading, load] = useState(0);
  const [problem, fail] = useState("");
  const serial = useRef(0);
  const frames = useMemo(
    () => (payload ? [...prior(payload), payload] : []),
    [payload],
  );
  const recent = useMemo(() => frames.map(summarizeFrame), [frames]);
  const latest = payload?.checked;
  const refreshDay = latest && date === pacificDay(latest) ? latest : 0;
  useEffect(() => {
    if (!date) return;
    let current = true;
    readDay(date).then(
      (points) => {
        if (current) save({ date, points });
      },
      (e) => {
        if (current) save({ date, points: [], error: describe(failure(e)) });
      },
    );
    return () => {
      current = false;
    };
  }, [date, refreshDay, retry]);
  const points = date ? (result?.date === date ? result.points : []) : recent;
  const pending = !!date && result?.date !== date;
  function cancel() {
    serial.current++;
    load(0);
    fail("");
  }
  function setDate(d: string) {
    cancel();
    choose(d);
  }
  function live() {
    cancel();
    pin(null);
    choose("");
  }
  async function select(p: Point) {
    cancel();
    const token = serial.current;
    load(p.checked);
    try {
      const cached = frames.find((f) => f.checked === p.checked);
      const frame = cached ? verifyFrame(cached, p) : await readFrame(p);
      if (token !== serial.current) return false;
      pin(frame);
      return true;
    } catch (e) {
      if (token === serial.current)
        fail("Couldn’t open that snapshot. " + describe(failure(e)) + ".");
      return false;
    } finally {
      if (token === serial.current) load(0);
    }
  }
  return {
    cancel,
    date,
    setDate,
    pinned,
    select,
    points,
    loading,
    problem,
    live,
    pending,
    latest,
    frames,
    error: date && result?.date === date ? result.error : undefined,
    retry: () => {
      save(undefined);
      reload((n) => n + 1);
    },
  };
}
export type Timeline = ReturnType<typeof useTimeline>;
function Period({ t }: { t: Timeline }) {
  return (
    <div className="period">
      <button aria-pressed={!t.date} onClick={() => t.setDate("")}>
        Recent
      </button>
      <input
        type="date"
        aria-label="Snapshot date in Pacific time"
        title="Choose a Pacific date"
        min="1970-01-01"
        max={pacificDay(Date.now())}
        value={t.date}
        onChange={(e) => t.setDate(e.target.value)}
      />
    </div>
  );
}
function Notice({ t }: { t: Timeline }) {
  return (
    <div className="timeNotice" role="status">
      {t.pending ? (
        "Reading history…"
      ) : t.error ? (
        <>
          {t.error} <button onClick={t.retry}>Try again</button>
        </>
      ) : (
        t.problem ||
        (t.loading
          ? "Opening snapshot…"
          : !t.points.length
            ? "No saved checks in this window."
            : "")
      )}
    </div>
  );
}
export function TimeBar({ t, close }: { t: Timeline; close: () => void }) {
  const { points, pinned } = t;
  const index = points.findIndex(
    (p) => p.checked === (pinned?.checked ?? t.latest),
  );
  const selected = points[index];
  const maximum = Math.max(1, ...points.map((p) => p.affected ?? 0));
  const prev = index < 0 ? points.at(-1) : points[index - 1],
    next = index < 0 ? undefined : points[index + 1];
  return (
    <div className="timeBar" aria-label="Snapshot history" role="region">
      <div className="timeControls">
        <strong>
          <History /> {pinned ? "Replay" : "History"}
        </strong>
        {workerUrl && <Period t={t} />}
        <div className="timeStep">
          <button
            aria-label="Previous snapshot"
            disabled={!prev}
            onClick={() => prev && t.select(prev)}
          >
            <ChevronLeft />
          </button>
          <select
            aria-label="Saved snapshot"
            value={pinned ? (selected?.checked ?? "") : ""}
            disabled={!points.length}
            onChange={(e) => {
              const p = points.find(
                (r) => r.checked === Number(e.target.value),
              );
              if (p) t.select(p);
            }}
          >
            {(!pinned || !selected) && (
              <option disabled value="">
                {!pinned && selected
                  ? "Live · " + timeLabel(selected.checked)
                  : "Choose a snapshot"}
              </option>
            )}
            {[...points].reverse().map((p) => (
              <option key={p.checked} value={p.checked}>
                {timeLabel(p.checked)} · {p.reporting}/3 feeds
              </option>
            ))}
          </select>
          <button
            aria-label="Next snapshot"
            disabled={!next}
            onClick={() => next && t.select(next)}
          >
            <ChevronRight />
          </button>
        </div>
        {points.length > 1 && (
          <div className="miniStrip" aria-label="Estimated customers by check">
            {points.map((p, i) => (
              <button
                key={p.checked}
                type="button"
                onClick={() => t.select(p)}
                tabIndex={-1}
                title={
                  timeLabel(p.checked) +
                  " · " +
                  (p.affected === null
                    ? "No data"
                    : fmt(p.affected) + " estimated affected") +
                  " · " +
                  p.reporting +
                  "/3 feeds"
                }
                aria-label={timeLabel(p.checked)}
                aria-pressed={i === index}
                className={p.reporting < 3 ? "partial" : ""}
              >
                <i
                  style={{ height: ((p.affected ?? 0) * 100) / maximum + "%" }}
                />
              </button>
            ))}
          </div>
        )}
        <button className="toLive" onClick={close}>
          {pinned ? (
            <>
              <Radio />
              Return live
            </>
          ) : (
            <>
              <X />
              Close
            </>
          )}
        </button>
      </div>
      <div className="timeMeta">
        <span>
          {t.date ? "Pacific day" : "Recent checks · up to 24h"} ·{" "}
          {points.length} saved · 15 min target
        </span>
        <Notice t={t} />
        <a href="?view=archive">December example</a>
      </div>
    </div>
  );
}
type Change = ReturnType<typeof differences>[number];
function flag(p: Change) {
  return [
    p.gap ? "Gap" : "",
    p.reporting < 3 ? "Incomplete" : "",
    p.sharp ? "Sharp change" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
function exportHistory(rows: Change[], metric: Measure) {
  const text = [
    "checked_utc,reporting,estimated_customers,reports,change_" +
      metric +
      ",flags",
    ...rows.map((p) =>
      [
        new Date(p.checked).toISOString(),
        p.reporting,
        p.affected,
        p.reports,
        p.delta,
        flag(p),
      ].join(","),
    ),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = "gridwatch-history-" + metric + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Trends({ t, open }: { t: Timeline; open: () => void }) {
  const [filter, set] = useState("All checks");
  const [metric, measure] = useState<Measure>("affected");
  const series = differences(t.points, metric);
  const matched = series
    .filter((p) => {
      switch (filter) {
        case "Sharp changes":
          return p.sharp;
        case "Increases":
          return (p.delta ?? 0) > 0;
        case "Decreases":
          return (p.delta ?? 0) < 0;
        case "Gaps or missing feeds":
          return p.gap || p.reporting < 3;
        default:
          return true;
      }
    })
    .reverse();
  const peak = series
    .filter((p) => p.reporting === 3)
    .sort((a, b) => b[metric]! - a[metric]!)[0];
  const max = Math.max(1, ...series.map((p) => p[metric] ?? 0));
  const pick = async (p: Point) => {
    if (await t.select(p)) open();
  };
  return (
    <div className="trends">
      <div className="trendHead">
        <h2>
          <History /> Regional history{" "}
          <SourceInfo
            note={{
              title: "Regional history",
              brief:
                "Compare saved estimates across all available utility feeds. Choose a row to inspect it on the map.",
              publisher: "Gridwatch · Cloudflare D1",
              dates: [
                [
                  "From",
                  series.length ? timeLabel(series[0].checked) : "No checks",
                ],
                [
                  "Through",
                  series.length
                    ? timeLabel(series.at(-1)!.checked)
                    : "No checks",
                ],
              ],
              steps: [
                "Recent uses up to 96 checks returned with the latest summary. Choose a Pacific date to query that calendar day in D1.",
                "Calculate changes before filtering. Only compare adjacent checks with all three feeds and less than 30 minutes between them.",
                "Flag a difference of at least 25 with a threefold change in either direction, including a move to or from zero. The peak uses every complete check in the window.",
              ],
              caveat:
                "A check is a point in time. Adding checks double-counts ongoing outages. A sharp change can reflect utility reporting or restoration.",
              links: [
                [
                  "History guide",
                  "https://github.com/ZhenChiX/Gridwatch/blob/main/docs/HISTORY.md",
                ],
              ],
            }}
          />
        </h2>
        {workerUrl && <Period t={t} />}
        <select
          aria-label="History measure"
          value={metric}
          onChange={(e) => measure(e.target.value as Measure)}
        >
          <option value="affected">Est. customers</option>
          <option value="reports">Reports</option>
        </select>
        <select
          aria-label="Filter history"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          {[
            "All checks",
            "Sharp changes",
            "Increases",
            "Decreases",
            "Gaps or missing feeds",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          className="historyCSV"
          disabled={!matched.length}
          onClick={() => exportHistory(matched, metric)}
        >
          <Download />
          History CSV
        </button>
      </div>
      <p>
        Across reporting feeds · Map filters excluded ·{" "}
        {t.date ? "Pacific day" : "Up to 24 hours"} · {matched.length} of{" "}
        {series.length} checks
        {peak && (
          <>
            {" "}
            · Full-coverage peak <b>{fmt(peak[metric]!)}</b> at{" "}
            {timeLabel(peak.checked)}
          </>
        )}
      </p>
      <Notice t={t} />
      {matched.length ? (
        <div className="trendRows">
          <div className="trendRow trendLegend">
            <span>Pacific time</span>
            <span className="barLabel">Share of window maximum</span>
            <span>{metric === "affected" ? "Affected" : "Reports"}</span>
            <span>Change</span>
            <small>Coverage</small>
          </div>
          {matched.map((p) => (
            <button
              className="trendRow"
              key={p.checked}
              onClick={() => pick(p)}
              title="Replay on map"
              aria-pressed={p.checked === t.pinned?.checked}
            >
              <span>{timeLabel(p.checked)}</span>
              <span className="spark">
                <i style={{ width: ((p[metric] ?? 0) * 100) / max + "%" }} />
              </span>
              <b>{p[metric] === null ? "—" : fmt(p[metric]!)}</b>
              <span className="difference">
                {p.delta === null
                  ? "—"
                  : (p.delta > 0 ? "+" : "") + fmt(p.delta)}
              </span>
              <small>
                {p.reporting}/3 feeds {flag(p)}
              </small>
              <MapPin />
            </button>
          ))}
        </div>
      ) : (
        !!series.length && <p>No checks match this filter.</p>
      )}
      <p>
        Choose a row to replay it. Changes require 3/3 feeds at both checks and
        a gap under 30 min.
      </p>
    </div>
  );
}
