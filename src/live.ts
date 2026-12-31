import { type Live, expired } from "./collector.ts";
import { keys, validate, type Key, type Snapshot } from "./model.ts";

export function checkPayload(value: unknown): Live {
  const data = value as Live;
  if (!Number.isSafeInteger(data?.checked) || data.checked <= 0)
    throw Error("Invalid check time");
  for (const key of keys) {
    const f = data.feeds[key];
    if (
      !["ok", "unavailable"].includes(f.state) ||
      !Array.isArray(f.rows) ||
      f.rows.some((r) => r.key !== key) ||
      (f.state === "unavailable" && f.rows.length) ||
      (f.modified !== null && !Number.isSafeInteger(f.modified))
    )
      throw Error("Invalid feed");
  }
  // Archive source times are incident edit times. For a live query the freshness
  // signal is the last successful request, even when no incident has changed.
  const rows = keys.flatMap((k) => data.feeds[k].rows);
  validate({
    checked: data.checked,
    sources: { scl: data.checked, sno: data.checked, tpu: data.checked },
    rows,
  });
  return data;
}
export function currentView(payload: Live | null, now: number) {
  const available: Key[] = [];
  const sources: Record<Key, number> = { scl: 0, sno: 0, tpu: 0 };
  const snapshot: Snapshot = {
    checked: payload?.checked ?? 0,
    sources,
    rows: [],
  };
  const stale = !!payload && expired(payload.checked, now);
  if (payload && !stale) {
    for (const key of keys) {
      const f = payload.feeds[key];
      if (f.state !== "ok") continue;
      available.push(key);
      sources[key] = f.modified ?? 0;
      snapshot.rows.push(...f.rows);
    }
  }
  return { snapshot, available, stale };
}
