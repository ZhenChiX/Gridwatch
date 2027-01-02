import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { bounds } from "../src/replay.ts";

const server = await preview({
  base: "/Gridwatch/",
  preview: { host: "127.0.0.1", port: 4179, strictPort: true },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  await mkdir("artifacts", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1330, height: 820 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const now = Date.now() - 10000;
  const row = (checked, n) => ({
    checked,
    feeds: Object.fromEntries(
      ["sno", "tpu", "scl"].map((key) => [
        key,
        {
          state: "ok",
          modified: null,
          rows:
            key === "scl"
              ? [
                  {
                    key,
                    place: "Seattle",
                    cause: "Wind",
                    reports: 2,
                    affected: n,
                  },
                ]
              : [],
        },
      ]),
    ),
  });
  const time = bounds("2025-01-01").from + 900000;
  let reads = 0,
    fail = true;
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.host === "gridwatch-data.techdemo.workers.dev") {
      assert.equal(r.request().method(), "GET");
      if (u.pathname === "/latest.json")
        return r.fulfill({
          json: {
            ...row(now, 6),
            history: [row(now - 1800000, 3), row(now - 900000, 154)],
          },
        });
      if (u.pathname === "/api/v1/history")
        return r.fulfill({
          json: {
            items: [{ checked: time, reporting: 3, reports: 2, affected: 88 }],
            nextTo: null,
          },
        });
      if (u.pathname === "/api/v1/snapshots/" + time) {
        reads++;
        return r.fulfill({ json: row(time, fail ? 18 : 88) });
      }
    }
    if (u.hostname === "127.0.0.1") return r.continue();
    if (!u.hostname.endsWith("arcgisonline.com")) errors.push(u.href);
    return r.abort();
  });
  const press = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const screenshot = (name) =>
    page.screenshot({ path: "artifacts/" + name + ".png" });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("#checked.current").waitFor();
  await press("History");
  await press("Previous snapshot");
  await page.locator(".stats strong").first().getByText("154").waitFor();
  await page.locator(".record").first().click();
  await page.locator(".placeInspector").waitFor();
  await press("2 mi");
  await screenshot("replay");
  await page.locator(".popupBrief").click();
  await page
    .locator(".briefTime")
    .getByText(/Replay/)
    .waitFor();
  assert.equal(await page.getByText("Copy link").count(), 0);
  await press("Back to map");
  await press("Analytics");
  await page.getByLabel("Filter history").selectOption("Decreases");
  assert.equal(await page.locator("button.trendRow").count(), 1);
  assert.equal(await page.locator(".difference").textContent(), "-148");
  await page.getByLabel("Filter history").selectOption("Sharp changes");
  assert.equal(await page.locator("button.trendRow").count(), 2);
  const exportFile = page.waitForEvent("download");
  await press("History CSV");
  const { readFile } = await import("node:fs/promises");
  const csv = await readFile(await (await exportFile).path(), "utf8");
  assert.equal(csv.split("\r\n").length, 3);
  assert.match(csv, /-148,Sharp change/);
  await screenshot("trends");
  await page.locator("button.trendRow").first().click();
  await page.locator(".mapFrame:not([inert])").waitFor();
  await page.locator(".timeBar input").fill("2025-01-01");
  await page.getByText(/Pacific day · 1 saved/).waitFor();
  await press("Previous snapshot");
  await page.getByText(/Couldn’t open/).waitFor();
  assert.equal(await page.locator(".stats strong").first().textContent(), "6");
  fail = false;
  await press("Previous snapshot");
  await page.locator(".stats strong").first().getByText("88").waitFor();
  assert.equal(reads, 2);
  for (const width of [1024, 810, 781, 540, 461, 390, 320]) {
    await page.setViewportSize({ width, height: 760 });
    await page.waitForTimeout(100);
    assert.ok(
      await page.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          document.querySelector(".timeBar").scrollWidth <= innerWidth &&
          document.querySelector("header").scrollWidth <= innerWidth,
      ),
      "Overflow at " + width,
    );
    if (width === 390 || width === 320) await screenshot("replay" + width);
  }
  await press("Analytics");
  await page.locator("button.trendRow").waitFor();
  assert.ok(
    await page
      .locator(".workScroll")
      .evaluate((e) => e.scrollWidth <= e.clientWidth),
  );
  await screenshot("trends320");
  await press("Back to map");
  await press("Return live");
  assert.equal(await page.locator(".timeBar").count(), 0);
  assert.equal(await page.locator(".stats strong").first().textContent(), "6");
  assert.deepEqual(errors, []);
  console.log(
    "PASS replay, regional filters, inspector, brief, remote snapshot validation, responsive layout and return live",
  );
} finally {
  await browser.close();
  await server.close();
}
