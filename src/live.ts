import { descriptions } from "./failure.ts";
import { type Live, expired } from "./collector.ts";
import { keys, validate, type Key, type Snapshot } from "./model.ts";

export function checkPayload(value: unknown): Live {
  const data = value as Live;
  if (
    !Number.isSafeInteger(data?.checked) ||
    data.checked <= 0 ||
    data.checked > 8640000000000000
  )
    throw Error("Invalid check time");
  for (const key of keys) {
    const f = data.feeds?.[key];
    if (!f) throw Error("Missing feed");
    if (f.issue !== undefined) {
      const issue = f.issue;
      if (
        f.state !== "unavailable" ||
        !issue ||
        typeof issue.kind !== "string" ||
        !Object.hasOwn(descriptions, issue.kind) ||
        (issue.status !== undefined &&
          (!Number.isInteger(issue.status) ||
            issue.status < 400 ||
            issue.status > 599)) ||
        (issue.retryAt !== undefined &&
          (!Number.isSafeInteger(issue.retryAt) ||
            issue.retryAt <= 0 ||
            issue.retryAt > 8640000000000000))
      )
        throw Error("Invalid feed diagnostics");
    }
    if (
      (f.elapsedMs !== undefined &&
        (!Number.isSafeInteger(f.elapsedMs) || f.elapsedMs < 0)) ||
      (f.paused !== undefined &&
        (f.paused !== true ||
          !f.issue?.retryAt ||
          f.elapsedMs !== undefined)) ||
      !["ok", "unavailable"].includes(f.state) ||
      !Array.isArray(f.rows) ||
      f.rows.some((r) => r.key !== key) ||
      (f.state === "unavailable" && f.rows.length) ||
      (f.modified !== null &&
        (!Number.isSafeInteger(f.modified) ||
          f.modified <= 0 ||
          f.modified > data.checked + 300000))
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
