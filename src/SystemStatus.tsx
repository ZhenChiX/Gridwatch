import { workerUrl } from "./delivery";
import { useState } from "react";
import { Activity, ArrowUpRight, Download } from "lucide-react";
import { CheckAgain, lastResult, type Health } from "./CollectionHealth";
import { condition, logCsv, minute, monitor } from "./monitor";
import { stamp, keys, utilities } from "./model";
import { describe } from "./failure";
import { archive } from "./useReports";
import "./status.css";

function duration(ms: number) {
  const mins = Math.floor(ms / minute);
  return mins >= 60
    ? Math.floor(mins / 60) + " h " + (mins % 60) + " min"
    : mins + " min";
}
function save(csv: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "gridwatch-status.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export default function SystemStatus({ health }: { health: Health }) {
  const [flagged, setFlagged] = useState(false);
  if (archive)
    return (
      <div className="emptyPanel">
        <h2>System status</h2>
        <p>
          The archive is a fixed example.{" "}
          <a href="./#status">View current system status</a>
        </p>
      </div>
    );
  const { payload, clock, attempt, issue, loading, age } = health;
  const { records, slots, largest } = monitor(payload, clock);
  const shown = flagged ? records.filter((r) => r.events.length) : records;
  const result = payload
    ? condition(payload, clock)
    : loading
      ? "Checking…"
      : "Unknown";
  const n = records.length;
  const state = issue ? "File check failed" : result;
  const feeds = payload
    ? keys.filter((k) => payload.feeds[k].state === "ok").length
    : null;
  return (
    <div className="monitor">
      <section className="statusBand">
        <div className="statusHeading">
          <h2>
            <Activity /> System status
          </h2>
          <span role="status" className={state === "Current" ? "healthy" : ""}>
            {state}
          </span>
          <CheckAgain health={health} />
        </div>
        <p>
          {payload ? (
            <>
              Last collection <b>{age}</b> · {stamp(payload.checked)}. {feeds}{" "}
              of 3 feeds reported.{" "}
            </>
          ) : (
            "No verified collection yet. "
          )}
          {health.stale
            ? "Live totals are hidden after 45 minutes. "
            : result === "Overdue"
              ? "No new collection for at least 30 minutes. "
              : ""}
          {attempt > 0 && <>Page check · {stamp(attempt)}. </>}
          {loading
            ? "Reading the shared file…"
            : issue
              ? describe(issue) + "."
              : "File verified."}
          {health.retryAfter > clock && (
            <> Next check available after {stamp(health.retryAfter)}.</>
          )}
        </p>
        <div className="statusSources">
          {keys.map((k) => {
            const feed = payload?.feeds[k];
            return (
              <div key={k}>
                <a href={utilities[k].url} target="_blank" rel="noopener">
                  {utilities[k].name}{" "}
                  <ArrowUpRight className="linkArrow" aria-hidden />
                </a>
                <div>
                  {feed?.state === "ok" ? "Reported" : lastResult(health, k)}
                  {feed?.elapsedMs !== undefined && (
                    <> · {feed.elapsedMs.toLocaleString("en-US")} ms</>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <section>
        <div className="statusHeading">
          <h2>Collection history</h2>
          <small>Past 24 hours · Pacific time</small>
        </div>
        <div className="statusMeasures">
          <div>
            <b>{n}</b>Checks recorded
          </div>
          <div>
            <b>
              {n
                ? records.filter((r) => r.count === 3).length + " / " + n
                : "—"}
            </b>
            All feeds reported
          </div>
          <div>
            <b>{largest ? duration(largest) : "—"}</b>Longest gap between checks
          </div>
        </div>
        <div className="timeline" aria-hidden="true">
          {slots.map(({ total, failures }, i) => (
            <i
              key={i}
              className={failures ? "miss" : total ? "ok" : ""}
              title={
                stamp(clock - (95 - i) * 15 * minute) +
                " · " +
                total +
                " checks"
              }
            />
          ))}
        </div>
        <div className="timeScale">
          <span>24 h ago</span>
          <span>18 h</span>
          <span>12 h</span>
          <span>6 h</span>
          <span>Now</span>
        </div>
        <div className="statusLegend">
          <span>
            <i className="ok" />
            All feeds
          </span>
          <span>
            <i className="miss" />
            Missing feed
          </span>
          <span>
            <i />
            No record
          </span>
        </div>
        <p>
          Each block covers 15 minutes. Gray means no check is recorded in this
          file for that interval. Gaps can include delayed runs or missing
          history. This tracks Gridwatch data. Use your utility map for
          electrical service.
        </p>
      </section>
      <section>
        <div className="statusHeading">
          <h2>Collection log</h2>
          <label>
            <input
              type="checkbox"
              checked={flagged}
              onChange={(e) => setFlagged(e.target.checked)}
            />{" "}
            Flags only
          </label>
          <button disabled={!shown.length} onClick={() => save(logCsv(shown))}>
            <Download />
            Export CSV
          </button>
        </div>
        <p>
          Flags mark gaps of 30 minutes or more, missing feeds, recoveries and
          sharp changes in report volume. A recovery marks the first successful
          check after a failure.
        </p>
        {shown.length ? (
          <div className="statusRows">
            {shown.map(({ frame, count, gap, events }) => (
              <div key={frame.checked}>
                <time dateTime={new Date(frame.checked).toISOString()}>
                  {stamp(frame.checked)}
                </time>
                <span>{count}/3 feeds</span>
                <span>{gap ? duration(gap) + " gap" : "First in view"}</span>
                <div className={events.length ? "flagged" : ""}>
                  {events.join(" · ") || "No flags"}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p>
            {n
              ? "No flagged checks."
              : "No recorded checks available in this window."}
          </p>
        )}
      </section>
      <p>
        Collection target · 15 min. Page checks · 5 min while visible. PSE
        remains link-only.{" "}
        <a
          href={
            workerUrl
              ? new URL("/api/v1/health", workerUrl).href
              : "https://github.com/ZhenChiX/Gridwatch/actions/workflows/refresh.yml"
          }
          target="_blank"
          rel="noopener"
        >
          {workerUrl ? "Worker health" : "Workflow runs"}{" "}
          <ArrowUpRight aria-hidden className="linkArrow" />
        </a>{" "}
        ·{" "}
        <a
          href={
            workerUrl
              ? "https://github.com/ZhenChiX/Gridwatch/blob/cloudflare-collector/docs/MONITORING.md"
              : "https://github.com/ZhenChiX/Gridwatch/blob/main/docs/MONITORING.md"
          }
          target="_blank"
          rel="noopener"
        >
          How monitoring works{" "}
          <ArrowUpRight aria-hidden className="linkArrow" />
        </a>
      </p>
    </div>
  );
}
