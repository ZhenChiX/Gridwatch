import { winds, type Wind } from "./weather.ts";
import { checkPayload } from "./live.ts";
import { keys, type Key, type Row, type Snapshot } from "./model.ts";
import type { Live } from "./collector.ts";

export type Observation = {
  checked: number;
  available: Key[];
  rows: Row[];
  wind: Wind[];
};
export type WindowFile = Live & { history?: Live[] };
export const day = 86400000;
export function observation(data: Live): Observation {
  const available = keys.filter((k) => data.feeds[k].state === "ok");
  return {
    checked: data.checked,
    wind: winds(data.wind, data.checked),
    available,
    rows: available.flatMap((k) => data.feeds[k].rows),
  };
}
export function fixed(snapshot: Snapshot, wind: unknown = []): Observation {
  return {
    checked: snapshot.checked,
    wind: winds(wind, snapshot.checked),
    available: [...keys],
    rows: snapshot.rows,
  };
}
// Keep each historical entry flat. A corrupt older entry cannot suppress the current view.
export function prior(data: WindowFile): Live[] {
  if (!Array.isArray(data.history)) return [];
  const seen = new Map<number, Live>();
  for (const entry of data.history.slice(-96)) {
    try {
      const { checked, feeds, wind } = checkPayload(entry);
      if (checked < data.checked && checked > data.checked - day)
        seen.set(checked, { checked, feeds, wind: winds(wind, checked) });
    } catch {
      continue;
    }
  }
  return [...seen.values()].sort((a, b) => a.checked - b.checked).slice(-95);
}
export function rolling(current: Live, previous: WindowFile): WindowFile {
  const { checked, feeds, wind } = checkPayload(previous);
  if (checked >= current.checked)
    throw Error("Collection clock did not advance");
  const history = prior({
    ...current,
    history: [
      ...prior(previous),
      { checked, feeds, wind: winds(wind, checked) },
    ],
  });
  return { ...current, history };
}
