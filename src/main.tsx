import { TimeBar, useTimeline } from "./Timeline";
import { currentView } from "./live";
import { observation, day } from "./history";
import { workerUrl } from "./delivery";
import {
  CheckAgain,
  CollectionHealth,
  lastResult,
  type Health,
} from "./CollectionHealth";
import { describe } from "./failure";
import { SourceInfo } from "./SourceInfo";
import { metricNote, utilityNote } from "./sourceNotes";
import "@fontsource-variable/inter/index.css";
import "leaflet/dist/leaflet.css";
import "./style.css";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  ChartNoAxesColumn,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileText,
  History,
  Info,
  Map as MapIcon,
  MapPinned,
  Layers,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  colors,
  fmt,
  grade,
  groupByPlace,
  keys,
  stamp,
  sum,
  utilities,
  type Area,
  type Key,
  type Snapshot,
} from "./model";
import { archive, useReports } from "./useReports";
import OutageMap from "./OutageMap";

import Analytics from "./Analytics";
import "./infrastructure.css";
import "./workspace.css";
import "./brief.css";
import "./timeline.css";
import { useWorkspace, Workspace, analyticsPages } from "./Workspace";
import { lazy, Suspense } from "react";
const NeighborhoodBrief = lazy(() => import("./NeighborhoodBrief"));
const SystemStatus = lazy(() => import("./SystemStatus"));
const Infrastructure = lazy(() => import("./Infrastructure"));
function feedStatus(
  key: keyof typeof utilities,
  available: Key[],
  status: string,
) {
  if (key === "pse") return "Link only";
  if (available.includes(key))
    return status === "Replay"
      ? "Recorded"
      : status === "Cached"
        ? "Cached"
        : status === "Archive"
          ? "Archived"
          : "Reporting";
  return status === "Stale" || status === "Checking feeds…"
    ? status
    : "Unavailable";
}
function Coverage({
  health,
  status,
  snapshot,
  available,
}: {
  health: Health;
  status: string;
  snapshot: Snapshot;
  available: Key[];
}) {
  return (
    <>
      <h1>Data & coverage</h1>
      {status === "Replay" ? (
        <p>
          Historical snapshot · {stamp(snapshot.checked)} · {available.length}/3
          feeds. Return live to see current conditions.
        </p>
      ) : archive ? (
        <p>Archived example · {stamp(snapshot.checked)}</p>
      ) : (
        <CollectionHealth health={health} checked={snapshot.checked} />
      )}
      <h2>Official utility maps</h2>
      <p>
        Use these links for current conditions and reporting. Select an info
        icon for sources and methods.
      </p>
      {([...keys, "pse"] as const).map((key) => (
        <div className="source" key={key}>
          <a href={utilities[key].url} target="_blank" rel="noopener">
            {utilities[key].name}{" "}
            <ArrowUpRight className="linkArrow" aria-hidden />
          </a>
          <SourceInfo
            note={utilityNote(
              key,
              snapshot,
              archive,
              feedStatus(key, available, status),
            )}
          />
          <small>
            {key === "pse"
              ? "Link only"
              : !available.includes(key)
                ? status === "Replay"
                  ? "Unavailable at this check"
                  : lastResult(health, key)
                : snapshot.sources[key]
                  ? "Edited " + stamp(snapshot.sources[key])
                  : "Checked " + stamp(snapshot.checked)}
          </small>
        </div>
      ))}
      <p>
        An old incident edit can still appear in a fresh response. A missing
        source is excluded.{" "}
        {archive
          ? "Tacoma shows its layer edit."
          : "Live totals expire after 45 minutes. Replays keep their recorded time."}{" "}
        PSE and county totals are excluded. Some underground networks are absent
        from Seattle’s map.
      </p>
      <h2>What do the times mean?</h2>
      <p>
        “Checked” tells you when Gridwatch collected the reports. “Edited” is
        the most recent change to an incident in that feed. These times can
        differ during a long outage. All times are Pacific.
      </p>
      <p>
        Gridwatch targets a collection every 15 minutes.{" "}
        {workerUrl
          ? "Cloudflare stores each recorded check in D1. Missing intervals stay visible as gaps."
          : "GitHub may delay or skip runs for hours."}{" "}
        The visible page checks the shared summary every five minutes. Checking
        again only requests this summary, without contacting utilities.{" "}
        <a
          href={
            workerUrl
              ? "https://github.com/ZhenChiX/Gridwatch/blob/main/docs/UPDATES.md"
              : "https://github.com/ZhenChiX/Gridwatch/blob/main/docs/UPDATES.md"
          }
          target="_blank"
          rel="noopener"
        >
          Update guide <ArrowUpRight className="linkArrow" aria-hidden />
        </a>
      </p>
      <h2>Area study and GIS review</h2>
      <p>
        Compare nearby places across checks, inspect historical district layers,
        or flag a group for review in Analytics. Weather describes the time of
        observation. The map cannot identify weak lines.{" "}
        <a
          href="https://github.com/ZhenChiX/Gridwatch/blob/main/docs/RESEARCH.md"
          target="_blank"
          rel="noopener"
        >
          Research and methods{" "}
          <ArrowUpRight className="linkArrow" aria-hidden />
        </a>
      </p>
      <h2>How to read this map</h2>
      <p>
        Each report is grouped with its nearest listed place. Markers show
        estimated impacts around those places, not individual addresses or city
        totals. A blank area may have missing coverage. Some service territories
        extend outside Greater Seattle.
      </p>
      <p>
        Washington UTC’s territory layer reached end of life in February 2024.
        It is shown for historical context only. This independent project is
        unaffiliated with the utilities.
      </p>
    </>
  );
}
function AreaList({
  areas,
  locate,
  empty,
  checked,
}: {
  checked: number;
  empty: string;
  areas: Area[];
  locate: (a: Area) => void;
}) {
  const [byCount, sort] = useState(false);
  const [expanded, expand] = useState(false);
  const items = byCount
    ? [...areas].sort((a, b) => b.reports - a.reports)
    : areas;
  return (
    <section id="list">
      <div className="sectionTitle">
        <h2>
          Nearby places{" "}
          <SourceInfo note={metricNote("places", checked, archive)} />
        </h2>
        <button className="sort" onClick={() => sort(!byCount)}>
          <ArrowDownWideNarrow />
          {byCount ? "Most reports" : "Most affected"}
        </button>
      </div>
      {items.slice(0, expanded ? undefined : 6).map((area) => (
        <button key={area.name} className="record" onClick={() => locate(area)}>
          <span
            className="dot"
            style={{ background: colors[grade(area.affected)] }}
          />
          <div>
            <strong>{area.name}</strong>
            <small>
              {[...new Set(area.rows.map((r) => utilities[r.key].name))].join(
                " + ",
              )}{" "}
              · {area.reports} {area.reports === 1 ? "report" : "reports"}
            </small>
          </div>
          <strong>{fmt(area.affected)}</strong>
          <ChevronRight />
        </button>
      ))}
      {!items.length && <p className="muted">{empty}</p>}
      {items.length > 6 && (
        <button className="more" onClick={() => expand(!expanded)}>
          {expanded ? "Show fewer" : "View all " + items.length + " places"}
        </button>
      )}
    </section>
  );
}
function App() {
  const reports = useReports();
  const { health } = reports;
  const timeline = useTimeline(health.payload);
  const { pinned } = timeline;
  const [historyOpen, showHistory] = useState(false);
  const replayView = useMemo(
    () => (pinned ? currentView(pinned, pinned.checked) : null),
    [pinned],
  );
  const { snapshot, available, stale } = replayView ?? reports;
  const failed = !pinned && reports.failed,
    waiting = !pinned && reports.waiting;
  const observations = pinned
    ? [
        ...timeline.frames.filter(
          (f) => f.checked < pinned.checked && f.checked > pinned.checked - day,
        ),
        pinned,
      ].map(observation)
    : reports.observations;
  const status = pinned
    ? "Replay"
    : archive
      ? "Archive"
      : waiting
        ? "Checking feeds…"
        : stale
          ? "Stale"
          : failed
            ? snapshot.checked
              ? "Cached"
              : "Update failed"
            : available.length
              ? "Checked"
              : "Feeds unavailable";
  const label =
    status + (snapshot.checked ? " · " + stamp(snapshot.checked) : "");
  const [selection, select] = useState<Key[]>([...keys]);
  const [panel, show] = useState(false);
  const [focus, focusOn] = useState<Area | null>(null);
  const [reset, setReset] = useState(0);
  const workspace = useWorkspace(analyticsPages);
  // Ignore a slow snapshot read if its originating screen was left.
  const screen = workspace.page;
  useEffect(() => {
    timeline.cancel();
  }, [screen]);
  const standalone =
    !archive && (workspace.page === "status" || workspace.page === "brief");
  const sections = archive
    ? analyticsPages
    : standalone
      ? []
      : analyticsPages.filter((p) => p !== "brief" && p !== "status");
  function returnLive() {
    timeline.live();
    showHistory(false);
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const rows = useMemo(
    () => snapshot.rows.filter((r) => selection.includes(r.key)),
    [selection, snapshot],
  );
  const areas = useMemo(() => groupByPlace(rows), [rows]);
  const total = sum(rows);
  const hasData = selection.some((k) => available.includes(k));
  const empty = waiting
    ? "Checking feeds…"
    : stale
      ? "Collection delayed. Outdated totals hidden."
      : !snapshot.checked && health.issue
        ? "Gridwatch file · " + describe(health.issue) + "."
        : !available.length
          ? "Feeds unavailable. Check the utility maps."
          : hasData
            ? "No reports from the selected feeds."
            : "Select a reporting utility.";
  function change(next: Key[]) {
    focusOn(null);
    select(next);
  }
  function coverage() {
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  return (
    <>
      <div
        className={
          "mapFrame" +
          (historyOpen ? " withHistory" : "") +
          (pinned ? " replay" : "")
        }
        inert={!!workspace.page}
      >
        <header>
          <div className="brand">
            <img src="./bolt.svg" alt="" />
            Gridwatch
          </div>
          <nav>
            <button
              className="active"
              onClick={() => {
                show(false);
                focusOn(null);
                setReset((n) => n + 1);
              }}
            >
              <MapIcon />
              Outage map
            </button>
            <a
              className="infraLink"
              href={
                archive
                  ? "?map=infrastructure&view=archive"
                  : "?map=infrastructure"
              }
            >
              <Layers />
              Infrastructure
            </a>
            <button onClick={() => workspace.go("analytics")}>
              <ChartNoAxesColumn />
              Analytics
            </button>
            {archive ? (
              <button onClick={() => workspace.go("area-study")}>
                <MapPinned />
                Area study
              </button>
            ) : (
              <button
                className="historyTab"
                aria-expanded={historyOpen}
                onClick={() => {
                  if (historyOpen) returnLive();
                  else showHistory(true);
                  show(false);
                }}
              >
                <History />
                History
              </button>
            )}
          </nav>
          <div className="right">
            <button
              onClick={coverage}
              title="How often does Gridwatch update?"
              id="checked"
              className={
                archive
                  ? ""
                  : !available.length || failed
                    ? "delayed"
                    : "current"
              }
              aria-live="polite"
            >
              {label}
            </button>
            {archive ? (
              <a id="mode" href="./">
                Live map
              </a>
            ) : (
              <button
                id="mode"
                title="View collection health"
                onClick={() => workspace.go("status")}
              >
                Status
              </button>
            )}
            <button id="info" aria-label="Data sources" onClick={coverage}>
              <CircleHelp />
            </button>
          </div>
        </header>
        {historyOpen && <TimeBar t={timeline} close={returnLive} />}
        <main className={panel ? "panel" : ""}>
          <aside>
            <div id="summary">
              <div className="sectionTitle">
                <h1>Greater Seattle</h1>
                <button id="coverage" onClick={coverage}>
                  {pinned
                    ? "Replay"
                    : archive
                      ? "Archive"
                      : waiting
                        ? "Checking"
                        : stale
                          ? "Delayed"
                          : failed
                            ? status
                            : !available.length
                              ? "No data"
                              : available.length < 3
                                ? "Partial coverage"
                                : "Coverage"}{" "}
                  <Info />
                </button>
              </div>
              <div className="stats" aria-live="polite">
                <div>
                  <span>
                    <Users />
                    Customers affected{" "}
                    <SourceInfo
                      note={metricNote("affected", snapshot.checked, archive)}
                    />
                  </span>
                  <strong>{hasData ? fmt(total.affected) : "—"}</strong>
                </div>
                <div>
                  <span>
                    <Zap />
                    Reports{" "}
                    <SourceInfo
                      note={metricNote("reports", snapshot.checked, archive)}
                    />
                  </span>
                  <strong>{hasData ? fmt(total.reports) : "—"}</strong>
                </div>
              </div>
              <div className="bar">
                {keys
                  .filter((k) => selection.includes(k))
                  .map((k) => (
                    <span
                      key={k}
                      style={{
                        background: utilities[k].color,
                        flex: sum(rows.filter((r) => r.key === k)).affected,
                      }}
                    />
                  ))}
              </div>
            </div>
            <button className="update-note" onClick={coverage}>
              <Clock3 />
              <span>
                <strong>
                  {pinned
                    ? "Replay · " + stamp(snapshot.checked)
                    : archive
                      ? "Archived example"
                      : waiting
                        ? "Checking Gridwatch…"
                        : stale
                          ? "Last collection · " + health.age
                          : failed
                            ? snapshot.checked
                              ? "Cached · " + health.age
                              : "File check failed"
                            : "Collected " + health.age}
                </strong>
                <small>
                  {pinned
                    ? available.length + "/3 feeds · Historical snapshot"
                    : archive
                      ? "Switch to Live map for recent data"
                      : stale
                        ? "Totals hidden · See update details"
                        : failed && !snapshot.checked
                          ? "See update details"
                          : "15 min target · " + available.length + "/3 feeds"}
                </small>
              </span>
              <ChevronRight />
            </button>
            <button
              className="briefEntry"
              onClick={() => workspace.go("brief")}
            >
              <FileText /> Neighborhood brief <ChevronRight />
            </button>
            <section className="providers">
              <div className="sectionTitle">
                <h2>Utilities</h2>
                <button
                  className="textbtn"
                  onClick={() =>
                    change(
                      available.length > 0 &&
                        available.every((k) => selection.includes(k))
                        ? []
                        : [...keys],
                    )
                  }
                >
                  {available.length > 0 &&
                  available.every((k) => selection.includes(k))
                    ? "Clear all"
                    : "Select all"}
                </button>
              </div>
              <div id="utilities">
                {([...keys, "pse"] as const).map((key) => {
                  const { color, name, url } = utilities[key];
                  const reporting = key !== "pse" && available.includes(key);
                  const enabled =
                    key !== "pse" && reporting && selection.includes(key);
                  return (
                    <div className="utility" key={key}>
                      <label>
                        <input
                          type="checkbox"
                          checked={enabled}
                          disabled={!reporting}
                          onChange={() => {
                            if (key !== "pse")
                              change(
                                enabled
                                  ? selection.filter((k) => k !== key)
                                  : [...selection, key],
                              );
                          }}
                        />
                        <span
                          className="checkbox"
                          style={{ "--color": color } as CSSProperties}
                        >
                          <Check />
                        </span>
                        {name}
                      </label>
                      {key === "pse" ? (
                        <small>Map only</small>
                      ) : !reporting ? (
                        <small>
                          {waiting
                            ? "Checking"
                            : stale
                              ? "Expired"
                              : !snapshot.checked
                                ? "Unknown"
                                : "Unavailable"}
                        </small>
                      ) : (
                        <strong>
                          {fmt(
                            sum(snapshot.rows.filter((r) => r.key === key))
                              .affected,
                          )}
                        </strong>
                      )}
                      <SourceInfo
                        note={utilityNote(
                          key,
                          snapshot,
                          archive,
                          feedStatus(key, available, status),
                        )}
                      />
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener"
                        aria-label={"Official map for " + name}
                      >
                        <ArrowUpRight />
                      </a>
                    </div>
                  );
                })}
              </div>
            </section>
            <AreaList
              checked={snapshot.checked}
              empty={empty}
              areas={areas}
              locate={(a) => {
                show(false);
                focusOn({ ...a });
              }}
            />
          </aside>
          <OutageMap
            checked={snapshot.checked}
            available={available.filter((k) => selection.includes(k))}
            areas={areas}
            focus={focus}
            reset={reset}
            label={label}
          />
          {!available.length && (
            <div className="no-feed" role="status">
              {waiting ? (
                empty
              ) : (
                <>
                  <strong>
                    <Clock3 aria-hidden />
                    {stale
                      ? "Gridwatch update delayed"
                      : !snapshot.checked
                        ? "Couldn’t load Gridwatch data"
                        : "No reporting feeds"}
                  </strong>
                  {stale ? (
                    <>
                      Last collection · {health.age}. Totals expire after 45
                      minutes.
                    </>
                  ) : (
                    empty
                  )}
                  {stale && health.issue && (
                    <div>File check · {describe(health.issue)}.</div>
                  )}
                  <div className="healthActions">
                    {pinned ? (
                      <button onClick={returnLive}>Return to live data</button>
                    ) : (
                      <CheckAgain health={health} />
                    )}
                    <button onClick={coverage}>
                      Official maps &amp; details
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          <button id="mobile" className="floating" onClick={() => show(!panel)}>
            {panel ? "Show map" : "Overview"}
          </button>
        </main>
      </div>
      {workspace.page && (
        <Workspace
          {...workspace}
          tabs={sections}
          title={
            standalone
              ? workspace.page === "status"
                ? "Live monitoring"
                : "Neighborhood brief"
              : "Outage analytics"
          }
        >
          {workspace.page === "status" ? (
            <Suspense fallback={<p role="status">Loading status…</p>}>
              <SystemStatus health={health} />
            </Suspense>
          ) : workspace.page === "brief" ? (
            <Suspense fallback={<p role="status">Loading brief…</p>}>
              <NeighborhoodBrief {...{ snapshot, available, status }} />
            </Suspense>
          ) : (
            <Analytics
              page={workspace.page}
              timeline={timeline}
              replayOnMap={() => {
                workspace.back();
                showHistory(true);
                show(false);
                focusOn(null);
              }}
              observations={observations}
              locate={(area) => {
                workspace.back();
                show(false);
                focusOn({ ...area });
              }}
              rows={rows}
              checked={snapshot.checked}
              label={label}
              empty={empty}
              included={available.filter((k) => selection.includes(k))}
            />
          )}
        </Workspace>
      )}
      <dialog
        className="coverageDrawer"
        ref={dialog}
        aria-label="Data and coverage"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <article>
          <div className="sourceHeading">
            <span>Gridwatch</span>
            <button
              id="close"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div id="detail">
            <Coverage
              health={health}
              status={status}
              snapshot={snapshot}
              available={available}
            />
          </div>
        </article>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  new URLSearchParams(location.search).get("map") === "infrastructure" ? (
    <Suspense
      fallback={
        <p role="status" className="muted">
          Loading infrastructure…
        </p>
      }
    >
      <Infrastructure />
    </Suspense>
  ) : (
    <App />
  ),
);
