export type Wind = {
  station: string;
  lat: number;
  lng: number;
  observed: number;
  knots: number;
  gust: number | null;
};
const stations =
  "KSEA,KPAE,KBFI,KRNT,KTIW,KTCM,KAWO,KS43,KPLU,KOLM,KBVS,KSHN".split(",");
export const metarUrl =
  "https://aviationweather.gov/api/data/metar?ids=" +
  stations.join(",") +
  "&format=json&hours=2";
function speed(n: unknown) {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 250;
}
export function winds(raw: unknown, checked: number, metar = false): Wind[] {
  const result = new Map<string, Wind>();
  if (!Array.isArray(raw)) return [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { station, lat, lng, observed, knots, gust } = metar
      ? {
          station: r.icaoId,
          lat: r.lat,
          lng: r.lon,
          observed: r.obsTime * 1000,
          knots: r.wspd,
          gust: r.wgst,
        }
      : r;
    if (
      !stations.includes(station) ||
      !Number.isSafeInteger(observed) ||
      observed > checked ||
      checked - observed > 90 * 60000 ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 46 ||
      lat > 49 ||
      lng < -124 ||
      lng > -121 ||
      !speed(knots)
    )
      continue;
    if ((result.get(station)?.observed ?? 0) < observed)
      result.set(station, {
        station,
        lat,
        lng,
        observed,
        knots,
        gust: speed(gust) ? gust : null,
      });
  }
  return [...result.values()];
}
export function nearWind(lat: number, lng: number, weather: Wind[]) {
  const rad = Math.PI / 180;
  return weather
    .map((w) => {
      const h =
        Math.sin(((w.lat - lat) * rad) / 2) ** 2 +
        Math.cos(w.lat * rad) *
          Math.cos(lat * rad) *
          Math.sin(((w.lng - lng) * rad) / 2) ** 2;
      return { ...w, km: 12742 * Math.asin(Math.sqrt(h)) };
    })
    .filter((w) => w.km <= 30)
    .sort((a, b) => a.km - b.km)[0] as (Wind & { km: number }) | undefined;
}
