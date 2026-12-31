// Only request grouped statistics for the seven historical Seattle districts.
import districts from "../src/canopy.json" with { type: "json" };
const url =
  "https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/SCL_Lines_1/FeatureServer/0/query";
const results = [];
for (const { id, polygons } of districts) {
  const rings = polygons.flatMap((poly) =>
    poly.map((ring, index) => {
      // ArcGIS polygon convention: clockwise exteriors, counterclockwise holes.
      const area = ring
        .slice(1)
        .reduce((sum, [x, y], i) => sum + ring[i][0] * y - ring[i][1] * x, 0);
      return area > 0 === (index === 0) ? ring.toReversed() : ring;
    }),
  );
  const body = new URLSearchParams({
    where: "1=1",
    geometryType: "esriGeometryPolygon",
    geometry: JSON.stringify({ rings, spatialReference: { wkid: 4326 } }),
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    groupByFieldsForStatistics: "CONDUCTORTYPE1",
    outStatistics: JSON.stringify([
      {
        statisticType: "count",
        onStatisticField: "OBJECTID",
        outStatisticFieldName: "segments",
      },
    ]),
    returnGeometry: "false",
    f: "json",
  });
  const res = await fetch(url, {
    method: "POST",
    body,
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw Error("ArcGIS HTTP " + res.status);
  const data = await res.json();
  if (!Array.isArray(data.features) || data.exceededTransferLimit)
    throw Error(JSON.stringify(data.error));
  const counts = Object.fromEntries(
    data.features.map(({ attributes: p }) => [p.CONDUCTORTYPE1, p.segments]),
  );
  if (
    data.features.length !== 2 ||
    ![counts.OH, counts.UG].every((n) => Number.isSafeInteger(n) && n > 0)
  )
    throw Error("Review line categories: " + JSON.stringify(counts));
  results.push({ id, overhead: counts.OH, underground: counts.UG });
}
console.log(
  JSON.stringify({ checked: new Date().toISOString(), districts: results }),
);
