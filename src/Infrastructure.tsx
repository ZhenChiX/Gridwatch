import { SourceInfo } from "./SourceInfo";
import { districtNote, layerNote } from "./sourceNotes";
import { useEffect, useState, useRef, useMemo } from "react";
import L from "leaflet";
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  Layers,
  Map as MapIcon,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Scan,
  X,
} from "lucide-react";
import { fmt, stamp } from "./model";
import { places } from "./places";
import { districts, lineShare, lineDate } from "./study";
import {
  arcItem,
  catalog,
  city,
  counts,
  detailZoom,
  featureKey,
  layerQuery,
  street,
  styleKey,
  TooDense,
  validateLayer,
  type Collection,
  type Source,
} from "./layerCatalog";
import { ToolsPage } from "./ToolsPage";
import { useWorkspace, toolPages } from "./Workspace";

type Loaded = {
  status: "loading" | "error" | "dense" | "ready";
  data?: Collection;
  time?: number;
};
const neighborhoods = places
  .filter(
    ([, lat, lng]) =>
      lat >= 47.46 && lat < 47.78 && lng >= -122.43 && lng <= -122.247,
  )
  .sort(([a], [b]) => a.localeCompare(b));
const params = new URLSearchParams(location.search);
const start =
  neighborhoods.find((p) => p[0] === params.get("place")) ??
  neighborhoods.find((p) => p[0] === "Ballard")!;
const cityStart = params.get("scale") === "city";
const archive = params.get("view") === "archive";
const guide = "./Gridwatch-Infrastructure-GIS.pdf";
type Theme = "overhead" | "canopy" | "none";
function districtColor(value: number, theme: Theme) {
  const bins = theme === "overhead" ? [60, 70, 80] : [25, 30, 33];
  const colors =
    theme === "overhead"
      ? ["#dae1fb", "#99b8f6", "#527ae1", "#233eb2"]
      : ["#dcf7ca", "#84dabb", "#30b39c", "#006857"];
  return colors[bins.filter((n) => value >= n).length];
}
function areaLayer(map: L.Map, theme: Theme) {
  const group = L.layerGroup().addTo(map);
  if (theme === "none") return group;
  for (const d of districts) {
    const mix = lineShare(d.id);
    const color = districtColor(
      theme === "overhead" ? mix.pct : d.after,
      theme,
    );
    const desc =
      "District " +
      d.id +
      " · " +
      (theme === "overhead" ? mix.pct : d.after).toFixed(1) +
      "%";
    const geometry: GeoJSON.MultiPolygon = {
      type: "MultiPolygon",
      coordinates: d.polygons,
    };
    L.geoJSON(geometry, {
      pane: "district",
      style: {
        fillColor: color,
        fillOpacity: 0.66,
        color: "white",
        weight: 1.5,
      },
    })
      .bindTooltip(desc, { sticky: true })
      .bindPopup(
        '<div class="popup"><small>2016 boundaries</small><h3>District ' +
          d.id +
          "</h3><b>" +
          mix.pct.toFixed(1) +
          "% overhead segments</b><p>" +
          fmt(mix.overhead) +
          " overhead · " +
          fmt(mix.underground) +
          " underground</p><p>" +
          d.after.toFixed(1) +
          "% canopy in 2021</p><small>Line counts from " +
          stamp(Date.parse(lineDate)) +
          ". Segments can cross districts.</small></div>",
      )
      .addTo(group);
  }
  return group;
}
function popup(id: Source, p: Record<string, unknown>, checked: number) {
  const d = catalog[id];
  const box = document.createElement("div");
  box.className = "popup";
  const put = (tag: string, s: string) => {
    const el = document.createElement(tag);
    el.textContent = s;
    box.append(el);
  };
  put("small", "Seattle City Light · " + d.name);
  put("h3", styleKey(id, featureKey(id, p)).name);
  if (id === "projects" && typeof p.NAME === "string") put("strong", p.NAME);
  if (id === "poles")
    put(
      "strong",
      typeof p.HEIGHT === "number" && p.HEIGHT > 0
        ? "Approx. height " + p.HEIGHT + " ft"
        : "Height unknown",
    );
  put("p", d.description);
  put("small", "Retrieved " + stamp(checked));
  const a = document.createElement("a");
  a.href = arcItem(id);
  a.target = "_blank";
  a.rel = "noopener";
  a.textContent = "Source in ArcGIS";
  box.append(a);
  return box;
}
function overlay(id: Source, map: L.Map, loaded: Loaded, hidden: string[]) {
  if (!loaded.data) return;
  const layer = L.geoJSON(loaded.data, {
    pane: id,
    filter: (f) => !hidden.includes(featureKey(id, f.properties)),
    style: (f) => {
      if (catalog[id].kind === "Point") return {};
      const s = styleKey(id, featureKey(id, f!.properties));
      return {
        color: s.color,
        weight: id === "boundary" ? 2.4 : id === "lines" ? 3 : 2.6,
        dashArray:
          s.kind === "underground"
            ? "7 6"
            : id === "boundary"
              ? "6 5"
              : undefined,
        opacity: 0.95,
        fillOpacity: id === "boundary" ? 0 : 0.32,
        interactive: id !== "boundary",
        className: "scl-" + id,
      };
    },
    pointToLayer: (f, latlng) => {
      const k = featureKey(id, f.properties),
        s = styleKey(id, k);
      if (id === "structures")
        return L.marker(latlng, {
          pane: id,
          keyboard: false,
          icon: L.divIcon({
            className: "scl-structures",
            html: '<i style="background:' + s.color + '"></i>',
            iconSize: [10, 10],
          }),
        });
      return L.circleMarker(latlng, {
        pane: id,
        radius: id === "repairs" ? 7 : 4.7,
        weight: 1.7,
        fillOpacity: 1,
        color: "#192b44",
        fillColor: s.color,
        className: "scl-" + id,
      });
    },
    onEachFeature: (f, l) => {
      if (id === "boundary") return;
      if (window.matchMedia("(hover: hover)").matches) {
        l.bindTooltip(
          catalog[id].name +
            " · " +
            styleKey(id, featureKey(id, f.properties)).name,
          { sticky: true },
        );
        l.on("click", () => l.closeTooltip());
      }
      l.on("click", (event: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(event);
        L.popup({
          maxWidth: 225,
          maxHeight: Math.min(230, Math.max(96, map.getSize().y - 180)),
          autoPanPaddingTopLeft: [14, 80],
          autoPanPaddingBottomRight: [50, 45],
        })
          .setLatLng(event.latlng)
          .setContent(popup(id, f.properties, loaded.time!))
          .openOn(map);
      });
    },
  });
  return layer.addTo(map);
}
function LayerRow({
  id,
  map,
  scope,
  initial,
  refresh,
}: {
  id: Source;
  map: L.Map;
  scope: string;
  initial: boolean;
  refresh: number;
}) {
  const d = catalog[id];
  const [on, setOn] = useState(initial);
  const [hidden, hide] = useState<string[]>([]);
  const [loaded, load] = useState<Loaded>({ status: "loading" });
  const [retry, again] = useState(0);
  useEffect(() => {
    if (!on || !scope) {
      load({ status: "loading" });
      return;
    }
    const ctrl = new AbortController();
    load({ status: "loading" });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(layerQuery(id, scope), {
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(15000)]),
        });
        if (!res.ok) throw Error("HTTP " + res.status);
        const data = validateLayer(id, await res.json());
        if (!ctrl.signal.aborted)
          load({ status: "ready", data, time: Date.now() });
      } catch (e) {
        if (!ctrl.signal.aborted)
          load({ status: e instanceof TooDense ? "dense" : "error" });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [on, scope, id, retry, refresh]);
  useEffect(() => {
    if (!on || !scope || !loaded.data) return;
    const layer = overlay(id, map, loaded, hidden);
    return () => {
      layer?.remove();
    };
  }, [on, map, id, loaded, hidden, scope]);
  const totals = useMemo(
    () => (loaded.data ? counts(id, loaded.data) : {}),
    [id, loaded],
  );
  const keys = Array.from(
    new Set([...Object.keys(d.categories), ...Object.keys(totals)]),
  ).filter(
    (k) => id === "lines" || id === "poles" || totals[k] || hidden.includes(k),
  );
  const visible = keys.reduce(
    (n, k) => n + (hidden.includes(k) ? 0 : totals[k] || 0),
    0,
  );
  const ready = on && scope && loaded.status === "ready";
  return (
    <div hidden={!scope} className="infraRow" data-layer={id}>
      <div className="infraRowHead">
        <label>
          <input
            type="checkbox"
            checked={on}
            onChange={() => {
              map.closePopup();
              setOn(!on);
            }}
          />
          {d.name}
        </label>
        {ready && (
          <b>
            {fmt(visible)}
            {hidden.length ? " / " + fmt(loaded.data!.features.length) : ""}
          </b>
        )}
        <SourceInfo
          note={layerNote(
            id,
            !on
              ? "Layer off"
              : loaded.status === "dense"
                ? "Response withheld"
                : loaded.status === "loading"
                  ? "Loading…"
                  : "Unavailable",
            ready ? loaded.time : undefined,
          )}
        />
        <a
          aria-label={d.name + " in ArcGIS"}
          title="Open ArcGIS item"
          href={arcItem(id)}
          target="_blank"
          rel="noopener"
        >
          <ArrowUpRight />
        </a>
      </div>
      {on && scope && loaded.status === "loading" && (
        <small className="pending" role="status">
          Reading ArcGIS…
        </small>
      )}
      {on && scope && loaded.status === "dense" && (
        <small className="issue" role="status">
          Too many features. Zoom in to see a complete view.
        </small>
      )}
      {on && scope && loaded.status === "error" && (
        <small className="issue" role="status">
          Layer unavailable.{" "}
          <button onClick={() => again((n) => n + 1)}>Retry</button>
        </small>
      )}
      {ready && (
        <>
          {keys.length > 0 ? (
            <div className="infraKeys">
              {keys.map((k) => {
                const s = styleKey(id, k);
                return (
                  <button
                    key={k}
                    aria-pressed={!hidden.includes(k)}
                    title={"Show or hide " + s.name}
                    onClick={() => {
                      map.closePopup();
                      hide((old) =>
                        old.includes(k)
                          ? old.filter((v) => v !== k)
                          : [...old, k],
                      );
                    }}
                  >
                    <i className={s.kind} style={{ color: s.color }} />
                    {s.name}
                    <span>{fmt(totals[k] ?? 0)}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <small>No features returned</small>
          )}
          <small className="retrieved">Retrieved {stamp(loaded.time!)}</small>
        </>
      )}
    </div>
  );
}

function cityView(m: L.Map) {
  m.fitBounds(
    [
      [47.44, -122.45],
      [47.79, -122.22],
    ],
    {
      paddingTopLeft: [25, 76],
      paddingBottomRight: [28, 85],
      animate: false,
      maxZoom: 12,
    },
  );
}
function streetView(m: L.Map, p: typeof start) {
  m.setView([p[1], p[2]], 17, { animate: false });
}
export default function Infrastructure() {
  const node = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map>();
  const [place, setPlace] = useState(start[0]);
  const [bounds, setBounds] = useState("");
  const [zoom, setZoom] = useState(cityStart ? 11 : 17);
  const [theme, setTheme] = useState<Theme>(
    params.get("theme") === "canopy" ? "canopy" : "overhead",
  );
  const [drawer, setDrawer] = useState(false);
  const workspace = useWorkspace(toolPages);
  const [revision, refresh] = useState(0);
  const [tileError, setTileError] = useState(false);
  const detail = zoom >= detailZoom;
  function goTo(p: typeof start) {
    setPlace(p[0]);
    streetView(map!, p);
    setDrawer(false);
  }
  useEffect(() => {
    const m = L.map(node.current!, {
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.25,
      minZoom: 9,
      maxZoom: 18,
      maxBounds: [
        [47.25, -122.69],
        [47.97, -121.99],
      ],
    });
    ["district", "boundary", "projects", ...street].forEach((id, i) => {
      m.createPane(id).style.zIndex = String(380 + i);
    });
    L.control.attribution({ prefix: false }).addTo(m);
    L.control
      .scale({
        imperial: true,
        metric: false,
        position: "bottomleft",
        maxWidth: 95,
      })
      .addTo(m);
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution:
          "Tiles © Esri, HERE, Garmin, USGS, NGA, EPA, USDA, NPS, NRCan, OSM",
        maxZoom: 18,
      },
    )
      .on("tileerror", () => setTileError(true))
      .on("load", () => {
        if (node.current?.querySelector(".leaflet-tile-loaded"))
          setTileError(false);
      })
      .addTo(m);
    const update = () => {
      setZoom(m.getZoom());
      setBounds(m.getBounds().toBBoxString());
    };
    m.on("moveend", update);
    m.on("zoomstart dragstart", () => m.closePopup());
    cityStart ? cityView(m) : streetView(m, start);
    update();
    setMap(m);
    return () => {
      m.remove();
    };
  }, []);
  useEffect(() => {
    if (!map || detail) return;
    const g = areaLayer(map, theme);
    return () => {
      g.remove();
    };
  }, [map, detail, theme]);

  return (
    <>
      {" "}
      <div className="infra mapFrame" inert={!!workspace.page}>
        <header>
          <div className="brand">
            <img src="./bolt.svg" alt="" />
            Gridwatch
          </div>
          <nav>
            <a href={archive ? "?view=archive" : "./"}>
              <MapIcon />
              Outage map
            </a>
            <button
              className="active"
              aria-current="page"
              onClick={() => {
                if (matchMedia("(max-width:780px)").matches) setDrawer(true);
                else goTo(start);
              }}
            >
              <Layers />
              Infrastructure
            </button>
          </nav>
          <div className="infraActions">
            <button onClick={() => workspace.go("review-lab")}>
              <ClipboardCheck />
              Review lab
            </button>
            <button onClick={() => workspace.go("gis-tools")}>
              <BookOpen />
              GIS tools
            </button>
          </div>
        </header>
        <main className={drawer ? "panel" : ""}>
          <aside>
            <div className="infraTop">
              <div className="sectionTitle">
                <h1>Seattle City Light</h1>
                <button
                  className="closeLayer"
                  onClick={() => setDrawer(false)}
                  aria-label="Close layers"
                >
                  <X />
                </button>
              </div>
              <p>Public infrastructure · Planning reference</p>
              <div className="segment">
                <button
                  aria-pressed={detail}
                  onClick={() =>
                    goTo(neighborhoods.find((p) => p[0] === place)!)
                  }
                >
                  Street detail
                </button>
                <button
                  aria-pressed={!detail}
                  onClick={() => {
                    cityView(map!);
                    setDrawer(false);
                  }}
                >
                  City overview
                </button>
              </div>
            </div>
            <div className="layerHeading">
              <h2>Map layers</h2>
              <button
                onClick={() => {
                  map?.closePopup();
                  refresh((n) => n + 1);
                }}
                title="Reload visible ArcGIS layers"
              >
                <RefreshCw />
                Reload
              </button>
            </div>
            <p className="layerHelp">
              {detail
                ? "Counts cover the map window. Select a symbol to filter or an info icon for sources and dates."
                : "Districts use 2016 boundaries. Select a district on the map to see both measures."}
            </p>
            {!detail && (
              <div className="infraRow">
                <div className="sourceRow">
                  <label className="themeSelect">
                    District shading
                    <select
                      value={theme}
                      onChange={(e) => {
                        map?.closePopup();
                        setTheme(e.target.value as Theme);
                      }}
                    >
                      <option value="overhead">Overhead share</option>
                      <option value="canopy">Tree canopy</option>
                      <option value="none">None</option>
                    </select>
                  </label>
                  <SourceInfo
                    note={districtNote(theme === "none" ? "both" : theme)}
                  />
                </div>
                {theme !== "none" && (
                  <>
                    <div className="shades">
                      {(theme === "overhead"
                        ? [0, 60, 70, 80]
                        : [0, 25, 30, 33]
                      ).map((n, i, arr) => (
                        <span key={n}>
                          <i style={{ background: districtColor(n, theme) }} />
                          {i === 0
                            ? "<" + arr[1]
                            : i === arr.length - 1
                              ? "≥" + n
                              : n + "–<" + arr[i + 1]}
                          %
                        </span>
                      ))}
                    </div>
                    <small>
                      {theme === "overhead"
                        ? "Share of counted segments · Dec 2026. Features can cross boundaries."
                        : "Seattle / UVM canopy coverage · 2021. Trees may be far from lines."}
                    </small>
                  </>
                )}
              </div>
            )}
            {map &&
              [...street, ...city].map((id) => (
                <LayerRow
                  key={id}
                  id={id}
                  map={map}
                  refresh={revision}
                  initial={id !== "repairs"}
                  scope={
                    catalog[id].kind === "Polygon"
                      ? detail
                        ? ""
                        : "city"
                      : detail
                        ? bounds
                        : ""
                  }
                />
              ))}
            <div className="infraResources">
              <button onClick={() => workspace.go("review-lab")}>
                <ClipboardCheck />
                Practice a GIS correction <ChevronRight />
              </button>
              <a href={guide} target="_blank" rel="noopener">
                <BookOpen />
                Infrastructure field guide · PDF <ArrowUpRight />
              </a>
              <p>
                Approximate locations only. Never use for digging, switching or
                outage diagnosis.{" "}
                <a href="./SCL-NOTICE.txt" target="_blank" rel="noopener">
                  City Light notice
                </a>
              </p>
            </div>
          </aside>
          <div id="stage">
            <div
              ref={node}
              id="map"
              aria-label="Seattle City Light public infrastructure layers"
            />
            <div id="toolbar">
              <label className="floating jumpPlace">
                <MapPin />
                <select
                  value=""
                  aria-label="Jump to neighborhood"
                  onChange={(e) =>
                    goTo(neighborhoods.find((p) => p[0] === e.target.value)!)
                  }
                >
                  <option value="" disabled>
                    Jump to neighborhood
                  </option>
                  {neighborhoods.map(([n]) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button
                className="floating changeScale"
                onClick={() =>
                  detail ? cityView(map!) : map!.setZoom(17, { animate: false })
                }
              >
                <Scan />
                {detail ? "City overview" : "Zoom to detail"}
              </button>
            </div>
            {tileError && (
              <div className="warning">Some basemap tiles are unavailable.</div>
            )}
            <div className="tools">
              <button
                className="floating"
                aria-label="Reset infrastructure map"
                onClick={() => goTo(start)}
              >
                <Scan />
              </button>
              <div className="floating">
                <button aria-label="Zoom in" onClick={() => map?.zoomIn()}>
                  <Plus />
                </button>
                <button aria-label="Zoom out" onClick={() => map?.zoomOut()}>
                  <Minus />
                </button>
              </div>
            </div>
            <div className="layerStatus" role="status">
              <span>Loading layers…</span>
              <span>Some layers are missing. Open layers for details.</span>
            </div>
            <div className="infraCredit">
              © City of Seattle ·{" "}
              <a href="./SCL-NOTICE.txt" target="_blank" rel="noopener">
                Source notice
              </a>
            </div>
            <button
              className="floating layerDrawer"
              onClick={() => setDrawer(true)}
            >
              <Layers />
              Layers & counts
            </button>
          </div>
        </main>
      </div>
      <ToolsPage {...workspace} />
    </>
  );
}
