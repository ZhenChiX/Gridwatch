// A single external probe. Never calls a utility or dispatches a collection.
import { readSummary } from "../src/delivery.ts";
import { failure } from "../src/failure.ts";
import { keys } from "../src/model.ts";
import { condition, monitor, feedLabel } from "../src/monitor.ts";

try {
  const file = await readSummary(
    Date.now(),
    false,
    undefined,
    process.env.GRIDWATCH_SUMMARY_URL,
  );
  const now = Date.now();
  const status = condition(file, now);
  const events = monitor(file, now).records[0]?.events ?? [];
  console.log(
    JSON.stringify({
      status,
      checked: new Date(file.checked).toISOString(),
      ageSeconds: Math.round((now - file.checked) / 1000),
      feeds: Object.fromEntries(keys.map((k) => [k, feedLabel(file.feeds[k])])),
      events,
    }),
  );
  if (status !== "Current") process.exitCode = 1;
} catch (e) {
  console.error(
    JSON.stringify({ status: "File check failed", issue: failure(e) }),
  );
  process.exitCode = 2;
}
