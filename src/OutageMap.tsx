import { SourceInfo } from "./SourceInfo";
import { metricNote, territories, basemap } from "./sourceNotes";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  ArrowUpRight,
  ChevronDown,
  Layers,
  MapPin,
  Minus,
  Plus,
  Scan,
  Search,
} from "lucide-react";
import { colors, fmt, grade, utilities, type Area } from "./model";
import { briefHash } from "./brief";
import { places } from "./places";
import { archive } from "./useReports";

function home(map: L.Map) {
  map.closePopup();
  const zoom =
    Math.floor(Math.log2((map.getSize().y * 0.56 * 235) / 256) * 4) / 4;
  map.setView(
    [map.getSize().x < 560 ? 47.44 : 47.54, -122.28],
    Math.max(7.5, Math.min(11, zoom)),
    { animate: false },
  );
}
function popup(map: L.Map, area: Area, label: string) {
  const content = document.createElement("div");
  content.className = "popup";
  const add = (tag: string, text: string) => {
    const el = document.createElement(tag);
    el.textContent = text;
    content.append(el);
  };
  add("small", label);
  add("h3", "Near " + area.name);
  add(
    "strong",
    fmt(area.affected) +
      " affected · " +
      area.reports +
      (area.reports === 1 ? " report" : " reports"),
  );
  for (const r of area.rows)
    add(
      "p",
      utilities[r.key].name + " · " + r.cause + " (" + fmt(r.affected) + ")",
    );
  add("small", "Grouped by nearest place. Location is approximate.");
  const link = document.createElement("a");
  link.href = briefHash(area.name, 1);
  link.className = "popupBrief";
  link.textContent = "Open neighborhood brief";
  content.append(link);
  L.popup({
    maxWidth: 260,
    maxHeight: 230,
    autoPanPaddingTopLeft: [18, 84],
    autoPanPaddingBottomRight: [18, 100],
  })
    .setLatLng(area)
    .setContent(content)
    .openOn(map);
}
function draw(
  map: L.Map,
  markers: L.LayerGroup,
  areas: Area[],
  timestamp: string,
) {
  markers.clearLayers();
  const zoom = map.getZoom();
  const groups: { pt: L.Point; items: Area[]; n: number }[] = [];
  for (const area of areas) {
    const pt = map.project(area, zoom);
    const hit = groups.find((g) => pt.distanceTo(g.pt) < 49);
    if (hit) {
      hit.items.push(area);
      hit.n += area.affected;
    } else groups.push({ pt, items: [area], n: area.affected });
  }
  for (const { items, n } of groups) {
    const i = grade(n),
      size = [30, 37, 44, 51][i],
      label = fmt(n);
    const html =
      '<div class="bubble tone' +
      i +
      '" style="--color:' +
      colors[i] +
      '">' +
      label +
      "</div>";
    const title =
      label +
      " affected · " +
      (items.length === 1
        ? "Near " + items[0].name
        : items.length + " areas, zoom in");
    const marker = L.marker(items[0], {
      icon: L.divIcon({ className: "cluster", html, iconSize: [size, size] }),
      title,
      alt: title,
    });
    marker
      .on("click", () => {
        if (items.length === 1) popup(map, items[0], timestamp);
        else map.setView(items[0], Math.min(18, zoom + 1.75));
      })
      .addTo(markers);
  }
}
type Props = {
  areas: Area[];
  focus: Area | null;
  reset: number;
  label: string;
  checked: number;
};
export default function OutageMap({
  areas,
  focus,
  reset,
  label,
  checked,
}: Props) {
  const node = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const ref = useRef<L.Map | null>(null);
  const [menu, open] = useState<"layers" | "search" | null>(null);
  const [query, setQuery] = useState("");
  const [showTerritories, toggle] = useState(false);
  const [dark, setDark] = useState(false);
  const [warning, warn] = useState("");
  const results = places
    .filter(([name]) => name.toLowerCase().includes(query.toLowerCase().trim()))
    .slice(0, 6);
  useEffect(() => {
    const map = L.map(node.current!, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 7,
      maxZoom: 18,
      zoomSnap: 0.25,
      maxBounds: [
        [45, -128],
        [51, -117],
      ],
    });
    ref.current = map;
    L.control.attribution({ prefix: false }).addTo(map);
    home(map);
    let loaded = 0;
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution:
          "Tiles © Esri, HERE, Garmin, USGS, NGA, OpenStreetMap contributors",
        maxZoom: 18,
      },
    )
      .on("tileload", () => {
        loaded++;
        warn("");
      })
      .on("tileerror", () => {
        if (!loaded)
          warn("Basemap unavailable. Area totals are still available.");
      })
      .addTo(map);
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest("#toolbar,#options,.sourcePanel"))
        open(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".sourcePanel[open]"))
        open(null);
      if (
        e.key === "/" &&
        document.activeElement !== input.current &&
        !node.current?.closest("[inert]") &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", key);
      map.remove();
      ref.current = null;
    };
  }, []);
  useEffect(() => {
    const map = ref.current!,
      markers = L.layerGroup().addTo(map);
    const redraw = () => draw(map, markers, areas, label);
    map.closePopup();
    redraw();
    map.on("zoomend", redraw);
    return () => {
      map.off("zoomend", redraw);
      markers.remove();
    };
  }, [areas, label]);
  useEffect(() => {
    const map = ref.current!;
    if (!showTerritories) return;
    const group = L.layerGroup().addTo(map);
    const controller = new AbortController();
    fetch("./territories.geojson", { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        for (const feature of data.features) {
          const provider = Object.values(utilities).find(
            (p) => p.fid === feature.properties.FID,
          );
          if (provider)
            L.geoJSON(feature, {
              style: {
                color: provider.color,
                weight: 2,
                fillOpacity: 0.1,
                dashArray: "5 4",
              },
              attribution: "WA UTC (archived)",
            })
              .bindTooltip(provider.name + " · historical territory", {
                sticky: true,
              })
              .addTo(group);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          warn("Could not load service territories.");
          toggle(false);
        }
      });
    return () => {
      controller.abort();
      group.remove();
    };
  }, [showTerritories]);
  function resetMap() {
    home(ref.current!);
    setQuery("");
    open(null);
  }
  useEffect(() => {
    resetMap();
  }, [reset]);
  useEffect(() => {
    if (!focus) return;
    const map = ref.current!;
    setQuery("");
    map.setView(focus, 13, { animate: false });
    popup(map, focus, label);
  }, [focus]);
  function search([name, lat, lng]: (typeof places)[number]) {
    ref.current!.closePopup().setView([lat, lng], 12, { animate: false });
    setQuery(name);
    open(null);
    input.current?.blur();
  }
  return (
    <div id="stage">
      <div
        ref={node}
        id="map"
        className={dark ? "dark" : ""}
        aria-label="Outages grouped by nearby place"
      />
      {warning && (
        <div role="status" className="warning">
          {warning}
        </div>
      )}
      <div id="toolbar">
        <div className="search">
          <Search />
          <input
            type="search"
            ref={input}
            id="find"
            placeholder="Search cities and neighborhoods"
            aria-label="Search cities and neighborhoods"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              open("search");
            }}
            onFocus={() => open("search")}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results.length) search(results[0]);
            }}
          />
          <kbd>/</kbd>
          {menu === "search" && (
            <div id="results">
              {results.length ? (
                results.map((p) => (
                  <button key={p[0]} onClick={() => search(p)}>
                    <MapPin />
                    {p[0]}, WA
                  </button>
                ))
              ) : (
                <p>No matching place</p>
              )}
            </div>
          )}
        </div>
        <button
          className="floating"
          id="layers"
          aria-expanded={menu === "layers"}
          onClick={() => open(menu === "layers" ? null : "layers")}
        >
          <Layers />
          Layers
          <ChevronDown />
        </button>
      </div>
      {menu === "layers" && (
        <div id="options" className="floating">
          <a
            className="catalogLink"
            href={
              archive
                ? "?map=infrastructure&view=archive"
                : "?map=infrastructure"
            }
          >
            City Light infrastructure{" "}
            <ArrowUpRight className="linkArrow" aria-hidden />
          </a>
          <div className="sourceRow">
            <label>
              <input
                type="checkbox"
                checked={showTerritories}
                onChange={() => toggle(!showTerritories)}
              />
              Utility territories (archived)
            </label>
            <SourceInfo note={territories} />
          </div>
          <div className="sourceRow">
            <label>
              <input
                type="checkbox"
                checked={dark}
                onChange={() => setDark(!dark)}
              />
              Dark basemap
            </label>
            <SourceInfo note={basemap} />
          </div>
        </div>
      )}
      <div className="tools">
        <button
          className="floating"
          id="home"
          title="Reset map"
          aria-label="Reset map"
          onClick={resetMap}
        >
          <Scan />
        </button>
        <div className="floating">
          <button aria-label="Zoom in" onClick={() => ref.current?.zoomIn()}>
            <Plus />
          </button>
          <button aria-label="Zoom out" onClick={() => ref.current?.zoomOut()}>
            <Minus />
          </button>
        </div>
      </div>
      <div id="legend" className="floating">
        <strong>Customers affected</strong>{" "}
        <SourceInfo note={metricNote("affected", checked, archive)} />
        <div>
          {["1–9", "10–99", "100–499", "500+"].map((s, i) => (
            <span key={s}>
              <b style={{ background: colors[i] }} />
              {s}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
