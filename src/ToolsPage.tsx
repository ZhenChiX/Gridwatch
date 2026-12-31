import { useState } from "react";
import { Workspace, toolPages, type WorkspaceState } from "./Workspace";
import {
  ArrowUpRight,
  BookOpen,
  Download,
  Globe2,
  Monitor,
  Layers,
} from "lucide-react";
import { arcItem, serviceURL, street, city, catalog } from "./layerCatalog";
import {
  revise,
  labExport,
  type Entry,
  type Evidence,
  type Decision,
} from "./reviewLab";
function Reference() {
  return (
    <>
      <p>
        These public layers come from Seattle City Light. Counts refer to mapped
        features or repair tickets. They do not measure equipment condition,
        line mileage or outage risk.
      </p>
      <div className="appChoices">
        <div>
          <h2>
            <Globe2 />
            ArcGIS Online
          </h2>
          <p>
            Check layer ownership, scale ranges and last edits. Build a shared
            web map and configure symbols and pop-ups. Saving requires the right
            account privileges.
          </p>
          <a
            target="_blank"
            rel="noopener"
            href="https://www.arcgis.com/home/item.html?id=6d40ecc60eb746dd869375145188bc7c"
          >
            Open City Light’s web map{" "}
            <ArrowUpRight className="linkArrow" aria-hidden />
          </a>
        </div>
        <div>
          <h2>
            <Monitor />
            ArcGIS Pro
          </h2>
          <p>
            Use Add Data From Path with a service link below. Work in a private
            geodatabase for editing, CAD alignment, attribute rules and map
            series production.
          </p>
          <a
            target="_blank"
            rel="noopener"
            href="./Gridwatch-Infrastructure-GIS.pdf#page=12"
          >
            Follow the desktop exercise{" "}
            <ArrowUpRight className="linkArrow" aria-hidden />
          </a>
        </div>
      </div>
      <div className="directory">
        <h2>
          <Layers />
          Layer directory
        </h2>
        <p>
          Street layers query the visible extent at zoom 16.5 or closer. A full
          response of 1,500 features is withheld. Zoom in to reduce the area.
          City layers cover the published extent. Reload to request the enabled
          layers again.
        </p>
        {[...street, ...city].map((id) => (
          <div className="source" key={id}>
            <strong>{catalog[id].name}</strong>
            <div>
              <a href={arcItem(id)} target="_blank" rel="noopener">
                Item <ArrowUpRight className="linkArrow" aria-hidden />
              </a>{" "}
              ·{" "}
              <a href={serviceURL(id)} target="_blank" rel="noopener">
                Service <ArrowUpRight className="linkArrow" aria-hidden />
              </a>
            </div>
          </div>
        ))}
      </div>
      <p>
        The map displays the time of retrieval in feature pop-ups. Each provider
        decides when to revise the layer. Archived outage dates do not apply to
        these layers.
      </p>
      <p>
        Historical council districts, canopy cover and overhead shares come from
        fixed studies.{" "}
        <a
          href="https://www.arcgis.com/home/item.html?id=a3601075d98f431dae346c57342d1d39"
          target="_blank"
          rel="noopener"
        >
          Seattle / UVM source{" "}
          <ArrowUpRight className="linkArrow" aria-hidden />
        </a>{" "}
        ·{" "}
        <a href="./SCL-NOTICE.txt" target="_blank" rel="noopener">
          Data notice
        </a>
      </p>
      <a
        className="fullGuide"
        target="_blank"
        rel="noopener"
        href="./Gridwatch-Infrastructure-GIS.pdf"
      >
        <BookOpen />
        Open the 18-page field guide <ArrowUpRight />
      </a>
    </>
  );
}
function Lab() {
  const [evidence, choose] = useState<Evidence>("F01");
  const [log, update] = useState<Entry[]>([]);
  const current = log.at(-1);
  const accepted = current?.newHeight === 40;
  function act(action: Decision) {
    update(revise(log, evidence, action, new Date().toISOString()));
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(labExport(log), null, 2)], {
        type: "application/json",
      }),
    );
    link.download = "gridwatch-practice-P3.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <>
      <p>
        Fictional exercise · Sheet B. Check whether the evidence supports a
        height correction for P3. Edits stay in this tab until you reload or
        leave the page. Nothing is sent to the utility.
      </p>
      <div className="labColumns">
        <div className="labSheet">
          <svg
            viewBox="0 0 330 130"
            role="img"
            aria-label="Training sheet with four poles, the third highlighted, and a handhole"
          >
            <path d="M24,54 H300" stroke="#8638b5" strokeWidth="3" />
            <path
              d="M210,54 V110"
              stroke="#1766ae"
              strokeDasharray="5 4"
              strokeWidth="3"
            />
            <path d="M164,0 V130" stroke="#b1c1d4" strokeDasharray="5 4" />
            <rect x="204" y="105" width="12" height="12" fill="#15a694" />
            <text x="225" y="115">
              H1
            </text>
            <circle
              cx="210"
              cy="54"
              r="16"
              fill="none"
              stroke="#2a5ff0"
              strokeWidth="2"
            />
            {[24, 114, 210, 300].map((x, i) => (
              <g key={x}>
                <circle
                  cx={x}
                  cy="54"
                  r="7"
                  fill={i % 2 ? "white" : "#ffcf47"}
                  stroke="#1f3154"
                  strokeWidth="2"
                />
                <text x={x} y="29" textAnchor="middle">
                  P{i + 1}
                </text>
              </g>
            ))}
          </svg>
          <div aria-live="polite">
            <small>PracticePoles · P3</small>
            <b>{accepted ? "40 ft" : "Height unknown"}</b>
            {accepted
              ? "R02 · Accepted"
              : current?.decision === "rollback"
                ? "R01 · Restored"
                : current
                  ? "On hold"
                  : "R01 · Needs review"}
            <small>
              {accepted ? 0 : 1} of 4 heights missing · Geometry unchanged
            </small>
          </div>
        </div>
        <div className="reviewCard">
          <h2>Review the evidence</h2>
          <label className="evidence">
            <input
              type="radio"
              name="evidence"
              checked={evidence === "F01"}
              onChange={() => choose("F01")}
              disabled={accepted}
            />
            F01 · Draft note reads “40” without units or a pole key.
          </label>
          <label className="evidence">
            <input
              type="radio"
              name="evidence"
              checked={evidence === "D02"}
              onChange={() => choose("D02")}
              disabled={accepted}
            />
            D02 · Approved drawing confirms 40 ft for P3. No location change.
          </label>
          <p>
            {accepted
              ? "The height has been updated. Check the change log or restore the baseline."
              : evidence === "F01"
                ? "Hold the change until a source confirms both the key and units."
                : "The drawing supports a height edit only. Accept it or hold for additional review."}
          </p>
          <div className="labButtons">
            {accepted ? (
              <button className="export" onClick={() => act("rollback")}>
                Restore R01
              </button>
            ) : (
              <>
                <button className="secondary" onClick={() => act("hold")}>
                  Hold for review
                </button>
                <button
                  className="export"
                  disabled={evidence !== "D02"}
                  onClick={() => act("accept")}
                >
                  Accept 40 ft
                </button>
              </>
            )}
            <button
              className="secondary"
              disabled={!log.length}
              onClick={download}
            >
              <Download />
              Export log
            </button>
          </div>
        </div>
      </div>
      {log.length > 0 && (
        <>
          <h2>Change log</h2>
          <ol className="log">
            {log
              .slice()
              .reverse()
              .map((r, i) => (
                <li key={i}>
                  {r.evidence} · {r.decision} · {r.oldHeight ?? "Unknown"} →{" "}
                  {r.newHeight ?? "Unknown"} <small>{r.at}</small>
                </li>
              ))}
          </ol>
        </>
      )}
      <p>
        <a
          href="./Gridwatch-Infrastructure-GIS.pdf#page=13"
          target="_blank"
          rel="noopener"
        >
          Rebuild this exercise in ArcGIS Pro{" "}
          <ArrowUpRight className="linkArrow" aria-hidden />
        </a>
      </p>
    </>
  );
}
export function ToolsPage(props: WorkspaceState<(typeof toolPages)[number]>) {
  return (
    <Workspace {...props} title="Infrastructure GIS">
      <div className="guidePage" hidden={props.page !== "gis-tools"}>
        <Reference />
      </div>
      <div className="labPage" hidden={props.page !== "review-lab"}>
        <Lab />
      </div>
    </Workspace>
  );
}
