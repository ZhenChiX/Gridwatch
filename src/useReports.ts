import { useEffect, useMemo, useRef, useState } from "react";
import { ageText, poll, readSummary } from "./delivery";
import { type Failure, failure } from "./failure";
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
export function useReports() {
  const [payload, setPayload] = useState<WindowFile | null>(null);
  const [issue, setIssue] = useState<Failure>();
  const [clock, setClock] = useState(Date.now);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [retryAfter, setRetryAfter] = useState(0);
  const retry = useRef(() => {});
  useEffect(() => {
    if (archive) return;
    let last = 0,
      heldUntil = 0,
      inFlight = false,
      disposed = false;
    let previous: WindowFile | undefined;
    async function update(manual = false) {
      if (document.hidden || disposed) return;
      const now = Date.now();
      setClock(now);
      if (inFlight || now < heldUntil || (!manual && now - last < poll)) return;
      inFlight = true;
      last = now;
      setLoading(true);
      if (manual) {
        heldUntil = now + 30000;
        setRetryAfter(heldUntil);
      }
      try {
        const fresh = await readSummary(now, manual, previous);
        if (!disposed) {
          previous = fresh;
          setPayload(fresh);
          setIssue(undefined);
        }
      } catch (error) {
        if (!disposed) {
          const problem = failure(error);
          setIssue(problem);
          if (problem.retryAt) {
            heldUntil = problem.retryAt;
            setRetryAfter(heldUntil);
          }
        }
      } finally {
        inFlight = false;
        if (!disposed) {
          const finished = Date.now();
          setAttempt(finished);
          setClock(finished);
          setLoading(false);
        }
      }
    }
    retry.current = () => void update(true);
    const tick = () => void update();
    tick();
    const timer = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("online", tick);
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
    failed: !!issue,
    waiting: !archive && !payload && !issue,
    health: {
      payload,
      feeds: payload?.feeds,
      issue,
      attempt,
      loading,
      clock,
      age: payload ? ageText(payload.checked, clock) : "",
      retry: () => retry.current(),
      blocked: loading || retryAfter > clock,
      retryAfter,
      stale,
    },
  };
}
