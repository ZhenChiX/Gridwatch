import { flushSync } from "react-dom";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Copy,
  Link2,
  Printer,
  TriangleAlert,
  MapPin,
} from "lucide-react";
import {
  briefHash,
  createBrief,
  headline,
  locations,
  plainBrief,
  ranges,
  readBrief,
  reporting,
  scopeNote,
  type BriefData,
  type Miles,
} from "./brief";
import { fmt, utilities, type Key, type Snapshot } from "./model";
import { SourceInfo } from "./SourceInfo";
import { metricNote } from "./sourceNotes";
import { archive } from "./useReports";

function Locator({ data: b }: { data: BriefData }) {
  const scale = 119 / b.radius;
  return (
    <figure className="locator">
      <svg
        viewBox="0 0 314 300"
        role="img"
        aria-label={
          "North-up diagram of place labels within " +
          b.radius +
          " miles of " +
          b.name +
          ". Numbers match the table."
        }
      >
        <g transform="translate(157 147)">
          <circle r="119" fill="#edf4fe" stroke="#7694c9" strokeWidth="1.5" />
          {[1, 2]
            .filter((r) => r < b.radius)
            .map((r) => (
              <circle
                key={r}
                r={scale * r}
                stroke="#a4badd"
                strokeDasharray="3 4"
                fill="none"
              />
            ))}
          <path
            d="M-119 0H119M0 -119V119"
            stroke="#b3c5de"
            strokeDasharray="2 4"
          />
          {b.area.map((p, i) => (
            <g
              key={p.name}
              transform={"translate(" + p.x * scale + " " + p.y * scale + ")"}
            >
              <circle
                r="10.5"
                fill={p.counts?.reports ? "#1754ca" : "white"}
                stroke={i === 0 ? "#122745" : "#577398"}
                strokeWidth={i === 0 ? 2.5 : 1}
              />
              <text
                textAnchor="middle"
                y="4"
                fontWeight="700"
                fontSize="11"
                fill={p.counts?.reports ? "white" : "#203453"}
              >
                {i + 1}
              </text>
            </g>
          ))}
        </g>
        <path fill="#233b5d" d="M286 30l-6 17 6-4 6 4Z" />
        <g fontWeight="600" fontSize="12" fill="#233b5d" textAnchor="middle">
          <text x="286" y="25">
            N
          </text>
          <text x="157" y="291">
            {b.radius} mi radius
          </text>
        </g>
      </svg>
      <figcaption>
        1 = center ·{" "}
        {b.totals ? "Blue = reports grouped here" : "Counts unavailable"}
      </figcaption>
    </figure>
  );
}
type Props = { snapshot: Snapshot; available: Key[]; status: string };
export default function NeighborhoodBrief({
  snapshot,
  available,
  status,
}: Props) {
  const [choice, setChoice] = useState(() => readBrief(location.hash, archive));
  const { origin, miles, invalid } = choice;
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState("");
  const [now, clock] = useState(Date.now);
  useEffect(() => {
    const sync = () => setChoice(readBrief(location.hash, archive));
    const tick = () => clock(Date.now());
    const timer = setInterval(tick, 10000);
    window.addEventListener("hashchange", sync);
    const beforePrint = () => flushSync(tick);
    window.addEventListener("beforeprint", beforePrint);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("beforeprint", beforePrint);
    };
  }, []);
  const replay = status === "Replay";
  const b = createBrief(
    snapshot,
    available,
    archive,
    origin,
    miles,
    replay ? snapshot.checked : now,
  );
  useEffect(() => {
    setNotice("");
    setManual("");
  }, [choice, snapshot.checked, b.stale, status]);
  function change(place: string, r: Miles) {
    const hash = briefHash(place, r);
    history.replaceState(history.state, "", hash);
    setChoice(readBrief(hash, archive));
  }
  async function copy(link: boolean) {
    const current = createBrief(
      snapshot,
      available,
      archive,
      origin,
      miles,
      replay ? snapshot.checked : Date.now(),
    );
    const value = link
      ? new URL(briefHash(origin[0], miles), location.href).href
      : plainBrief(current, status);
    setManual("");
    try {
      await navigator.clipboard.writeText(value);
      setNotice(link ? "Link copied" : "Brief copied");
    } catch {
      setManual(value);
      setNotice("Select and copy the text below.");
    }
  }
  const measure = metricNote("places", snapshot.checked, archive);
  const note = {
    ...measure,
    title: "Neighborhood brief",
    brief:
      "The radius selects approximate place labels, not individual outage locations.",
    steps: [
      measure.steps[1],
      "Calculate straight-line distances between labels on a spherical Earth. Include labels at or inside the selected radius. Number them from nearest to farthest.",
      "Sum each matching group once across all reporting feeds, regardless of the map filters. The table and provider breakdown use this same set.",
    ],
    caveat: scopeNote + " PSE is excluded.",
  };
  return (
    <div className="localBrief">
      <div className="briefActions">
        <label>
          <MapPin />
          Center
          <select
            aria-label="Center"
            value={origin[0]}
            onChange={(e) => change(e.target.value, miles)}
          >
            {locations.map(([n]) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Radius
          <select
            aria-label="Radius"
            value={miles}
            onChange={(e) => change(origin[0], Number(e.target.value) as Miles)}
          >
            {ranges.map((n) => (
              <option key={n} value={n}>
                {n} mi
              </option>
            ))}
          </select>
        </label>
        <div>
          <button onClick={() => copy(false)}>
            <Copy />
            Copy brief
          </button>
          {!replay && (
            <button onClick={() => copy(true)}>
              <Link2 />
              Copy link
            </button>
          )}
          <button className="export" onClick={() => window.print()}>
            <Printer />
            Print / PDF
          </button>
        </div>
      </div>
      <div className="briefFeedback" role="status">
        {notice ||
          (replay
            ? "Copy or print to keep this historical check."
            : archive
              ? "A link reopens this historical example."
              : "A link reopens this area with the latest available data. Copy the brief to keep this check.")}
      </div>
      {manual && (
        <textarea
          aria-label="Brief to copy"
          value={manual}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      {invalid && (
        <p role="alert">
          The link contains an unknown place or radius. Check the displayed
          selection before sharing.
        </p>
      )}
      <article className="briefPaper">
        <div className="briefIntro">
          <div className="briefKicker">
            Gridwatch · Neighborhood brief <SourceInfo note={note} />
          </div>
          <h2>
            {b.name} <span>· {miles} mi</span>
          </h2>
          <div
            className={
              replay || archive || !b.totals ? "briefTime caution" : "briefTime"
            }
          >
            {headline(b, status)}
          </div>
        </div>
        <div className="briefSummary" aria-live="polite">
          <div>
            <strong>{b.totals ? fmt(b.totals.affected) : "—"}</strong>Est.
            affected customers
          </div>
          <div>
            <strong>{b.totals ? fmt(b.totals.reports) : "—"}</strong>Reports
          </div>
          <div>
            <strong>{b.feeds.length} / 3</strong>Reporting feeds
          </div>
        </div>
        <p className="briefScope">
          {!b.totals ? (
            <b>Counts unavailable. Check your utility directly. </b>
          ) : b.feeds.length < 3 ? (
            <b>Partial results. </b>
          ) : null}
          Includes all available feeds, independent of map filters. PSE is
          excluded. {scopeNote}
        </p>
        <div className="briefGrid">
          <Locator data={b} />
          <table>
            <caption>
              {b.area.length} place {b.area.length === 1 ? "label" : "labels"}{" "}
              in range
            </caption>
            <thead>
              <tr>
                <th>Place</th>
                <th>Mi</th>
                <th>Reports</th>
                <th>Est. affected</th>
              </tr>
            </thead>
            <tbody>
              {b.area.map((p, i) => (
                <tr key={p.name}>
                  <th scope="row">
                    <i>{i + 1}</i>
                    {p.name}
                  </th>
                  <td>{p.miles.toFixed(1)}</td>
                  <td>{p.counts ? fmt(p.counts.reports) : "—"}</td>
                  <td>{p.counts ? fmt(p.counts.affected) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>Check or report an outage</h3>
        <p>
          Choose the utility on your bill. Gridwatch is independent and cannot
          confirm restoration.
        </p>
        <div className="briefProviders">
          {[...b.providers, { key: "pse" as const, counts: null }].map(
            ({ key, counts }) => (
              <a key={key} href={reporting[key]} target="_blank" rel="noopener">
                <strong>
                  {utilities[key].name} <ArrowUpRight />
                </strong>
                <span>
                  {key === "pse"
                    ? "Link only"
                    : counts
                      ? fmt(counts.reports) +
                        " reports · " +
                        fmt(counts.affected) +
                        " est. affected"
                      : "Unavailable"}
                </span>
                <small>{reporting[key].slice(8)}</small>
              </a>
            ),
          )}
        </div>
        <footer>
          <TriangleAlert />
          Stay away from downed lines. For immediate danger call 911.
        </footer>
      </article>
    </div>
  );
}
