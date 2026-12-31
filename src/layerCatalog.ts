import type { FeatureCollection, Geometry } from "geojson";
export type SymbolKind = "line" | "underground" | "dot" | "box" | "polygon";
export type Category = { name: string; color: string; kind: SymbolKind };
const symbol = (name: string, color: string, kind: SymbolKind): Category => ({
  name,
  color,
  kind,
});
type Definition = {
  name: string;
  service: string;
  item: string;
  field: string;
  additional?: string;
  kind: "Point" | "LineString" | "Polygon";
  categories: Record<string, Category>;
  description: string;
};
export const street = ["lines", "poles", "structures", "repairs"] as const;
export const city = ["boundary", "projects"] as const;
export type Source = (typeof street)[number] | (typeof city)[number];
export const catalog: Record<Source, Definition> = {
  lines: {
    name: "Distribution lines",
    service: "SCL_Lines_1",
    item: "652e1d3862324dffab8ef896180cf547",
    field: "CONDUCTORTYPE1",
    kind: "LineString",
    categories: {
      OH: symbol("Overhead", "#8136b9", "line"),
      UG: symbol("Underground", "#1766ae", "underground"),
    },
    description:
      "Published segments may combine several wires. Underground coverage is limited to rights of way.",
  },
  poles: {
    name: "Poles",
    service: "SCL_Light_Poles",
    item: "77ca711f2fb448b48ff8b914d6499ead",
    field: "HAS_STREETLIGHT",
    additional: "HEIGHT",
    kind: "Point",
    categories: {
      YES: symbol("With streetlight", "#ffcf47", "dot"),
      NO: symbol("Without streetlight", "#ffffff", "dot"),
    },
    description:
      "The light indicator describes equipment presence. It does not establish repair status or pole age.",
  },
  structures: {
    name: "Underground structures",
    service: "Seattle_City_Light_Underground_Structures",
    item: "dfec1a06dd9d4e8997816fd93d52f41d",
    field: "FACILITY_TYPE",
    kind: "Point",
    categories: {
      H: symbol("Handhole", "#17cbb5", "box"),
      V: symbol("Vault", "#006557", "box"),
      M: symbol("Manhole", "#4ab0f3", "box"),
      P: symbol("Pad", "#f59345", "box"),
      J: symbol("Junction box", "#7d91f4", "box"),
      T: symbol("Tunnel", "#6851ba", "box"),
      O: symbol("Other", "#7d8c9d", "box"),
    },
    description:
      "Only structures in rights of way are shown. The facility type cannot tell you its depth or contents.",
  },
  repairs: {
    name: "Streetlight repairs",
    service: "Streetlight_Repair_Status",
    item: "2805bcbb61e04a5786c7f46b59ce58ab",
    field: "TROUBLE_TICKET_COLOR",
    kind: "Point",
    categories: {
      Green: symbol("New report", "#35a851", "dot"),
      Yellow: symbol("Escalated", "#fcb315", "dot"),
      Red: symbol("Replacement", "#eb4545", "dot"),
    },
    description:
      "Repair tickets concern streetlights. Multiple tickets can refer to one asset.",
  },
  boundary: {
    name: "Service boundary",
    service: "SCL_Service_Area",
    item: "10cf67329cf641919d31ab1ca9bcc60a",
    field: "Name",
    kind: "Polygon",
    categories: {
      area: symbol("City Light service area", "#1449ba", "polygon"),
    },
    description:
      "Generalized service area. Confirm specific addresses with the utility.",
  },
  projects: {
    name: "Community projects",
    service: "SCL_Working_in_the_Community_Projects",
    item: "42fa1ffc44b44bf68c67033ed36ebfb3",
    field: "STATUS",
    additional: "NAME",
    kind: "Polygon",
    categories: {
      "1": symbol("Planning", "#775caf", "polygon"),
      "2": symbol("Design & permits", "#ae3d86", "polygon"),
      "3": symbol("Contracting", "#006087", "polygon"),
      "4": symbol("Construction", "#dc610b", "polygon"),
      "5": symbol("Project complete", "#00896a", "polygon"),
    },
    description:
      "Public work footprints and reported phases cannot establish an asset’s in-service date.",
  },
};
export const detailZoom = 16.5;
export const limit = 1500;
export const arcItem = (id: Source) =>
  "https://www.arcgis.com/home/item.html?id=" + catalog[id].item;
export const serviceURL = (id: Source) =>
  "https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/" +
  catalog[id].service +
  "/FeatureServer/0";
export function layerQuery(id: Source, bbox?: string) {
  const d = catalog[id];
  const params = new URLSearchParams({
    where: "1=1",
    outFields: [d.field, d.additional].filter(Boolean).join(","),
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: d.kind === "Polygon" ? "5" : "6",
    f: "geojson",
    resultRecordCount: String(limit),
  });
  if (d.kind !== "Polygon") {
    if (!bbox) throw Error("Detail layers require a map extent");
    Object.entries({
      geometry: bbox,
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
    }).forEach(([k, v]) => params.set(k, v));
  } else params.set("maxAllowableOffset", "0.00005");
  return serviceURL(id) + "/query?" + params;
}
type Properties = Record<string, unknown>;
export type Collection = FeatureCollection<Geometry, Properties>;
export class TooDense extends Error {}
function coordinates(points: unknown, depth: number): boolean {
  if (!Array.isArray(points) || !points.length) return false;
  if (depth) return points.every((p) => coordinates(p, depth - 1));
  const [x, y] = points;
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    x > -124 &&
    x < -120 &&
    y > 46 &&
    y < 50
  );
}
export function validateLayer(id: Source, payload: unknown): Collection {
  const data = payload as Collection & {
    exceededTransferLimit?: boolean;
    properties?: { exceededTransferLimit?: boolean };
  };
  if (data?.type !== "FeatureCollection" || !Array.isArray(data.features))
    throw Error("Invalid response");
  if (
    data.exceededTransferLimit ||
    data.properties?.exceededTransferLimit ||
    data.features.length >= limit
  )
    throw new TooDense();
  const spec = catalog[id];
  for (const f of data.features) {
    const g = f?.geometry;
    if (
      f?.type !== "Feature" ||
      !g ||
      g.type === "GeometryCollection" ||
      !(
        g.type === spec.kind ||
        (spec.kind !== "Point" && g.type === "Multi" + spec.kind)
      ) ||
      !f.properties ||
      !Object.hasOwn(f.properties, spec.field)
    )
      throw Error("Layer schema changed");
    const depth = spec.kind === "Point" ? 0 : spec.kind === "Polygon" ? 2 : 1;
    if (!coordinates(g.coordinates, depth + Number(g.type.startsWith("Multi"))))
      throw Error("Invalid geometry");
  }
  return data;
}
export function featureKey(id: Source, p: Properties) {
  if (id === "boundary") return "area";
  const code = String(p[catalog[id].field] ?? "").trim();
  return Object.hasOwn(catalog[id].categories, code) ? code : "unknown";
}
export function styleKey(id: Source, key: string) {
  const d = catalog[id];
  return (
    d.categories[key] ??
    symbol(
      "Unclassified",
      "#65748b",
      d.kind === "LineString" ? "line" : d.kind === "Point" ? "dot" : "polygon",
    )
  );
}
export function counts(id: Source, data: Collection) {
  const result: Record<string, number> = {};
  for (const f of data.features) {
    const k = featureKey(id, f.properties);
    result[k] = (result[k] ?? 0) + 1;
  }
  return result;
}
