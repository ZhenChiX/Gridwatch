// Rebuild the generalized historical context layer from Seattle Open Data.
import { readFile } from "node:fs/promises";
const url =
  "https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Seattle_Tree_Canopy_2016_2021_Council_Districts/FeatureServer/8/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&maxAllowableOffset=0.00012&geometryPrecision=5&f=geojson";
const raw = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], "utf8"))
  : await (await fetch(url)).json();
if (raw.features?.length !== 7 || raw.exceededTransferLimit)
  throw Error("Incomplete district query");
const data = raw.features.map(({ properties: p, geometry: g }) => {
  const id = p.C_DISTRICT,
    before = p.TreeCanopy_2016_Percent,
    after = p.TreeCanopy_2021_Percent;
  if (
    !Number.isInteger(id) ||
    id < 1 ||
    id > 7 ||
    ![before, after].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) ||
    !["Polygon", "MultiPolygon"].includes(g.type)
  )
    throw Error("Check source schema");
  return {
    id,
    before,
    after,
    polygons: g.type === "Polygon" ? [g.coordinates] : g.coordinates,
  };
});
if (new Set(data.map((d) => d.id)).size !== 7)
  throw Error("Duplicate districts");
console.log(JSON.stringify(data.sort((a, b) => a.id - b.id)));
