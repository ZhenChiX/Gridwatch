import { useEffect, useMemo, useState } from "react";
import { expired } from "./collector";
import { checkPayload, currentView } from "./live";
import { keys, validate } from "./model";
import archiveData from "./snapshot.json";
import { fixed, observation, prior, type WindowFile } from "./history";
import wind from "./sample-wind.json";
import later from "./sample-later.json";
validate(archiveData);
const samples = [fixed(archiveData, wind), observation(checkPayload(later))];
const archiveView = {
  snapshot: archiveData,
  available: [...keys],
  stale: false,
};
export const archive =
  new URLSearchParams(location.search).get("view") === "archive";
const url =
  "https://raw.githubusercontent.com/ZhenChiX/Gridwatch/gridwatch-data/latest.json";
const poll = 5 * 60 * 1000;
export function useReports() {
  const [payload, setPayload] = useState<WindowFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (archive) return;
    let last = 0,
      loading = false,
      disposed = false;
    async function update() {
      if (document.hidden || loading) return;
      const now = Date.now();
      setClock(now);
      if (now - last < poll) return;
      loading = true;
      last = now;
      try {
        const res = await fetch(url, {
          cache: "no-cache",
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) throw Error("Unavailable");
        const fresh = checkPayload(await res.json());
        if (!disposed) {
          setPayload((prev) =>
            prev && prev.checked >= fresh.checked ? prev : fresh,
          );
          setFailed(false);
        }
      } catch {
        if (!disposed) setFailed(true);
      } finally {
        loading = false;
      }
    }
    update();
    const timer = setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const stale = !!payload && expired(payload.checked, clock);
  const view = useMemo(
    () =>
      archive
        ? archiveView
        : currentView(payload, stale ? clock : (payload?.checked ?? clock)),
    [payload, stale],
  );
  const observations = useMemo(
    () =>
      archive
        ? samples
        : payload && !stale
          ? [...prior(payload), payload].map(observation)
          : [],
    [payload, stale],
  );
  return {
    ...view,
    observations,
    failed,
    waiting: !archive && !payload && !failed,
  };
}
