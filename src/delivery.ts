import { decode, request, RequestError } from "./failure.ts";
import { checkPayload } from "./live.ts";
import type { WindowFile } from "./history.ts";

export const poll = 300000;
const legacyUrl =
  "https://raw.githubusercontent.com/ZhenChiX/Gridwatch/gridwatch-data/latest.json";
export const summaryUrl =
  import.meta.env?.VITE_GRIDWATCH_SUMMARY_URL ||
  "https://gridwatch-data.techdemo.workers.dev/latest.json";
export const workerUrl = summaryUrl === legacyUrl ? undefined : summaryUrl;
export async function readSummary(
  now: number,
  manual: boolean,
  previous?: WindowFile,
  endpoint = summaryUrl,
) {
  // Share one cache key among visitors per window, rather than a unique URL
  // per visitor. Manual checks use a shorter, still shared, window.
  const key = manual
    ? "retry=" + Math.floor(now / 30000)
    : "window=" + Math.floor(now / poll);
  const response = await request(endpoint + "?" + key, { cache: "no-cache" });
  const next = await decode(async () => checkPayload(await response.json()));
  if (next.checked > now + poll) throw new RequestError({ kind: "future" });
  if (previous && previous.checked > next.checked)
    throw new RequestError({ kind: "older" });
  return previous?.checked === next.checked ? previous : next;
}
export function ageText(checked: number, now: number) {
  const minutes = Math.max(0, Math.floor((now - checked) / 60000));
  if (minutes === 0) return "just now";
  if (minutes < 60) return minutes + " min ago";
  if (minutes < 1440)
    return Math.floor(minutes / 60) + " h " + (minutes % 60) + " min ago";
  return Math.floor(minutes / 1440) + " d ago";
}
