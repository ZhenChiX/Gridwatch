import { test } from "node:test";
import assert from "node:assert/strict";
import { collectFile } from "../scripts/collect.js";
import { collect, arc, summarize, interval } from "../src/collector.ts";
import { checkPayload, currentView } from "../src/live.ts";
import { failure, responseError } from "../src/failure.ts";
import { readSummary, ageText, poll } from "../src/delivery.ts";
import sample from "../src/sample-later.json" with { type: "json" };

test("A rate limit pauses only that provider and honors both Retry-After forms", async () => {
  const now = Date.now();
  assert.equal(responseError(429, null, now).detail.retryAt, now + 3600000);
  assert.equal(responseError(429, "7200", now).detail.retryAt, now + 7200000);
  const when = new Date(now + 7200000).toUTCString();
  assert.equal(responseError(503, when, now).detail.retryAt, Date.parse(when));
  const limited = await collect(async (k) => {
    if (k === "sno") throw responseError(429);
    return summarize(k, []);
  });
  const fetched = [];
  const next = await collect(async (k) => {
    fetched.push(k);
    return summarize(k, []);
  }, limited);
  assert.deepEqual(fetched, ["scl", "tpu"]);
  assert.equal(next.feeds.sno.issue.kind, "limit");
  assert.deepEqual(
    currentView(checkPayload(next), next.checked).available,
    fetched,
  );
  next.feeds.sno.issue.retryAt = now - 1;
  const recovered = await collect(async (k) => summarize(k, []), next);
  assert.equal(recovered.feeds.sno.state, "ok");
});

test("HTTP, embedded ArcGIS errors, timeouts, malformed and truncated responses are distinct", async (t) => {
  let reply;
  t.mock.method(globalThis, "fetch", async () => reply());
  for (const [fn, kind] of [
    [() => new Response("", { status: 403 }), "denied"],
    [() => Response.json({ error: { code: 429 } }), "limit"],
    [() => Response.json({ error: { code: 498 } }), "denied"],
    [
      () =>
        Response.json({
          type: "FeatureCollection",
          features: [],
          exceededTransferLimit: true,
        }),
      "incomplete",
    ],
    [() => new Response("<html>"), "invalid"],
    [
      () => {
        throw new DOMException("Timeout", "TimeoutError");
      },
      "timeout",
    ],
    [
      () => {
        throw new TypeError("private request text");
      },
      "network",
    ],
  ]) {
    reply = fn;
    await assert.rejects(arc("scl"), (e) => failure(e).kind === kind);
  }
});

test("Browser refuses future, regressed or damaged files and can recover", async (t) => {
  const now = sample.checked;
  const urls = [];
  let data;
  t.mock.method(globalThis, "fetch", async (url) => {
    urls.push(new URL(url));
    return Response.json(data);
  });
  for (const [bad, kind] of [
    [{ ...sample, checked: now + poll + 1 }, "future"],
    [{ ...sample, checked: now - 1 }, "older"],
    [{ ...sample, feeds: {} }, "invalid"],
    [
      {
        ...sample,
        feeds: {
          ...sample.feeds,
          scl: { ...sample.feeds.scl, issue: { kind: "bogus" } },
        },
      },
      "invalid",
    ],
  ]) {
    data = bad;
    await assert.rejects(
      readSummary(now, false, sample),
      (e) => failure(e).kind === kind,
    );
  }
  data = { ...sample, checked: now + 1 };
  assert.equal((await readSummary(now, true, sample)).checked, now + 1);
  assert.ok(
    urls.every(
      (u) =>
        u.origin === "https://gridwatch-data.techdemo.workers.dev" &&
        u.pathname === "/latest.json",
    ),
  );
  assert.ok(urls[0].searchParams.has("window"));
  assert.ok(urls.at(-1).searchParams.has("retry"));
  assert.equal(ageText(now, now + 123 * 60000), "2 h 3 min ago");
});

test("Collector skips clustered runs, persists total failure and starts clean after damaged history", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return new Response("sensitive upstream message", { status: 429 });
  });
  async function simulate(previous) {
    calls = 0;
    const file = checkPayload(await collectFile(JSON.stringify(previous)));
    assert.doesNotMatch(JSON.stringify(file), /sensitive upstream message/);
    return { file, calls };
  }
  const current = { ...sample, checked: Date.now() };
  assert.equal((await simulate(current)).calls, 0);
  const failed = await simulate({ ...current, checked: Date.now() - interval });
  assert.equal(failed.calls, 4);
  assert.equal(failed.file.history.length, 1);
  assert.equal(failed.file.feeds.scl.issue.kind, "limit");
  assert.deepEqual(currentView(failed.file, Date.now()).available, []);
  assert.equal(
    (await simulate({ ...failed.file, checked: Date.now() - interval })).calls,
    1,
  );
  assert.equal((await simulate({})).file.history, undefined);
});
