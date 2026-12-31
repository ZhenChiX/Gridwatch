import "@fontsource-variable/inter/index.css";
import "leaflet/dist/leaflet.css";
import "./style.css";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  ChartNoAxesColumn,
  Check,
  ChevronRight,
  CircleHelp,
  Download,
  Info,
  Map as MapIcon,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  colors,
  csv,
  fmt,
  grade,
  groupByPlace,
  keys,
  stamp,
  sum,
  utilities,
  validate,
  type Area,
  type Key,
  type Row,
  type Snapshot,
} from "./model";
import data from "./snapshot.json";
import OutageMap from "./OutageMap";

validate(data);
const snapshot: Snapshot = data;
function download(rows: Row[]) {
  const url = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "gridwatch-2026-12-23.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Coverage() {
  return (
    <>
      <h1>Data & coverage</h1>
      <p>
        This archived example was captured on {stamp(snapshot.checked)}. Check
        the utility maps for current conditions and outage reporting.
      </p>
      {([...keys, "pse"] as const).map((key) => (
        <div className="source" key={key}>
          <a href={utilities[key].url} target="_blank" rel="noopener">
            {utilities[key].name} ↗
          </a>
          <small>
            {key === "pse" ? "Link only" : stamp(snapshot.sources[key])}
          </small>
        </div>
      ))}
      <p>
        Times show the latest incident edit for Seattle and SnoPUD, and the
        layer edit for Tacoma. PSE and county totals are excluded. Some
        underground networks are absent from Seattle’s map.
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
function Analytics({ rows }: { rows: Row[] }) {
  const total = sum(rows);
  const causes = new Map<string, number>();
  for (const r of rows)
    causes.set(r.cause, (causes.get(r.cause) ?? 0) + r.affected);
  return (
    <>
      <h1>Outage analytics</h1>
      <p>
        Dec 23, 2026 · {total.reports} reports · {fmt(total.affected)} estimated
        affected
      </p>
      <h2>Customers affected by cause</h2>
      {[...causes]
        .sort((a, b) => b[1] - a[1])
        .map(([cause, count]) => (
          <div key={cause}>
            <div className="source">
              {cause}
              <strong>{fmt(count)}</strong>
            </div>
            <div className="bar">
              <span
                style={{
                  background: "#2563eb",
                  width: (100 * count) / (total.affected || 1) + "%",
                }}
              />
            </div>
          </div>
        ))}
      <p>
        {!rows.length
          ? "Select a utility to see data."
          : "Labels come from each utility. “Current Outage” means the report did not specify a cause."}
      </p>
      <button
        className="export"
        disabled={!rows.length}
        onClick={() => download(rows)}
      >
        <Download />
        Export selected data (.csv)
      </button>
    </>
  );
}
function AreaList({
  areas,
  locate,
}: {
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
        <h2>Nearby places</h2>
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
      {!items.length && (
        <p className="muted">Select a utility to display reports.</p>
      )}
      {items.length > 6 && (
        <button className="more" onClick={() => expand(!expanded)}>
          {expanded ? "Show fewer" : "View all " + items.length + " places"}
        </button>
      )}
    </section>
  );
}
function App() {
  const [selection, select] = useState<Key[]>([...keys]);
  const [panel, show] = useState(false);
  const [focus, focusOn] = useState<Area | null>(null);
  const [reset, setReset] = useState(0);
  const [details, display] = useState<"coverage" | "analytics">("coverage");
  const dialog = useRef<HTMLDialogElement>(null);
  const rows = useMemo(
    () => snapshot.rows.filter((r) => selection.includes(r.key)),
    [selection],
  );
  const areas = useMemo(() => groupByPlace(rows), [rows]);
  const total = sum(rows);
  function change(next: Key[]) {
    focusOn(null);
    select(next);
  }
  function modal(page: typeof details) {
    display(page);
    dialog.current?.showModal();
  }
  return (
    <>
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
          <button onClick={() => modal("analytics")}>
            <ChartNoAxesColumn />
            Analytics
          </button>
        </nav>
        <div className="right">
          <span id="checked">Snapshot · {stamp(snapshot.checked)}</span>
          <button
            id="info"
            aria-label="Data sources"
            onClick={() => modal("coverage")}
          >
            <CircleHelp />
          </button>
        </div>
      </header>
      <main className={panel ? "panel" : ""}>
        <aside>
          <div id="summary">
            <div className="sectionTitle">
              <h1>Greater Seattle</h1>
              <button id="coverage" onClick={() => modal("coverage")}>
                Partial coverage <Info />
              </button>
            </div>
            <div className="stats" aria-live="polite">
              <div>
                <span>
                  <Users />
                  Customers affected
                </span>
                <strong>{rows.length ? fmt(total.affected) : "—"}</strong>
              </div>
              <div>
                <span>
                  <Zap />
                  Reports
                </span>
                <strong>{rows.length ? fmt(total.reports) : "—"}</strong>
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
          <section className="providers">
            <div className="sectionTitle">
              <h2>Utilities</h2>
              <button
                className="textbtn"
                onClick={() =>
                  change(selection.length === keys.length ? [] : [...keys])
                }
              >
                {selection.length === keys.length ? "Clear all" : "Select all"}
              </button>
            </div>
            <div id="utilities">
              {([...keys, "pse"] as const).map((key) => {
                const { color, name, url } = utilities[key];
                const enabled = key !== "pse" && selection.includes(key);
                return (
                  <div className="utility" key={key}>
                    <label>
                      <input
                        type="checkbox"
                        checked={enabled}
                        disabled={key === "pse"}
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
                    ) : (
                      <strong>
                        {fmt(
                          sum(snapshot.rows.filter((r) => r.key === key))
                            .affected,
                        )}
                      </strong>
                    )}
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
            areas={areas}
            locate={(a) => {
              show(false);
              focusOn({ ...a });
            }}
          />
        </aside>
        <OutageMap areas={areas} focus={focus} reset={reset} />
        <button id="mobile" className="floating" onClick={() => show(!panel)}>
          {panel ? "Show map" : "Overview"}
        </button>
      </main>
      <dialog
        ref={dialog}
        aria-label={details}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div id="detail">
          {details === "analytics" ? <Analytics rows={rows} /> : <Coverage />}
        </div>
        <button
          id="close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
