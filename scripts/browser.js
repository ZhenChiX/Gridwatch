// Smoke test the built app on a local Vite preview, served below a path prefix.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const server = await preview({
  base: "/Gridwatch/",
  preview: { host: "127.0.0.1", port: 4178, strictPort: true },
});
let browser;
try {
  await mkdir("artifacts", { recursive: true });
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    if (req.url().includes("/api/")) errors.push(req.url());
  });
  page.setDefaultTimeout(8000);
  await page.goto(server.resolvedUrls.local[0] + "?view=archive", {
    waitUntil: "domcontentloaded",
  });
  await page.locator(".bubble").first().waitFor();
  await page.waitForFunction(
    () => document.querySelectorAll(".leaflet-tile-loaded").length >= 5,
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle", { timeout: 20000 });
  const stats = () => page.locator(".stats strong").allTextContents();
  assert.deepEqual(await stats(), ["1,638", "453"]);
  await page.screenshot({ path: "artifacts/desktop.png" });
  await page.locator(".bubble").first().click();
  await page.getByRole("button", { name: "Reset map" }).click();
  await page.getByText("Clear all").click();
  assert.equal(await page.locator(".bubble").count(), 0);
  await page.getByLabel("Seattle City Light", { exact: true }).check();
  assert.deepEqual(await stats(), ["1,286", "358"]);
  await page.getByText("Analytics", { exact: true }).click();
  const filePromise = page.waitForEvent("download");
  await page.getByText("Export selected data").click();
  const file = await filePromise;
  const { readFile } = await import("node:fs/promises");
  const csv = await readFile(await file.path(), "utf8");
  assert.ok(
    csv.includes("Seattle City Light") && !csv.includes("Tacoma Power"),
  );
  await page.keyboard.press("Escape");
  await page.getByText("Select all").click();
  const press = async (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await press("Area study");
  await page.getByText(/2 places seen more than once/).waitFor();
  await page.getByLabel("Rank places by").selectOption("impact");
  await page.locator("button.rank").first().click();
  await page.getByText("Pinehurst", { exact: true }).last().waitFor();
  await page.screenshot({ path: "artifacts/study.png" });
  await press("Districts");
  assert.equal(await page.locator(".districtlist button").count(), 7);
  await press("Tree canopy");
  await page.locator(".districtlist button").first().click();
  await page.screenshot({ path: "artifacts/districts.png" });
  await press("GIS review");
  await page.getByLabel("Review place").fill("Pinehurst");
  await page.getByLabel("Review Pinehurst").selectOption("Check cause");
  const exported = page.waitForEvent("download");
  await press("GeoJSON");
  const features = JSON.parse(
    await readFile(await (await exported).path(), "utf8"),
  ).features;
  assert.equal(features.length, 1);
  assert.equal(features[0].properties.review, "Check cause");
  await page.locator(".reviewrow button").first().click();
  await page.locator(".popup").last().waitFor();
  await page.locator("#coverage").click();
  await page.getByText("How to read this map").waitFor();
  await page.locator("#close").click();
  await page.locator("#layers").click();
  await page.getByLabel("Utility territories (archived)").check();
  await page
    .locator(".leaflet-overlay-pane path")
    .first()
    .waitFor({ state: "attached" });
  await page.locator("#layers").click();
  await page.locator(".record").first().click();
  await page.locator(".popup").last().waitFor();
  await page.locator("#find").fill("Everett");
  await page.locator("#find").press("Enter");
  await page.setViewportSize({ width: 390, height: 820 });
  await page.locator("#home").click();
  await page.waitForLoadState("networkidle", { timeout: 20000 });
  await page.screenshot({ path: "artifacts/mobile.png" });
  await press("Area study");
  await page.screenshot({ path: "artifacts/phone-study.png" });
  for (const tab of ["Districts", "GIS review", "Overview"]) {
    await page
      .locator("dialog")
      .getByRole("button", { name: tab, exact: true })
      .click();
    assert.ok(
      await page
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    );
  }
  await page.keyboard.press("Escape");
  await page.locator("#mobile").click();
  await page.locator(".record").first().click();
  await page.locator(".popup").last().waitFor();
  assert.deepEqual(errors, []);
  await page.setViewportSize({ width: 1400, height: 900 });
  const now = Date.now();
  const live = {
    checked: now,
    feeds: {
      scl: {
        state: "ok",
        modified: now - 9000000,
        rows: [
          {
            place: "Seattle",
            key: "scl",
            cause: "Wind",
            reports: 2,
            affected: 25,
          },
        ],
      },
      tpu: { state: "ok", modified: null, rows: [] },
      sno: { state: "unavailable", modified: null, rows: [] },
    },
  };
  await page.route("https://raw.githubusercontent.com/**/latest.json", (r) =>
    r.fulfill({ json: live }),
  );
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("#checked.current").waitFor();
  assert.deepEqual(await stats(), ["25", "2"]);
  await page.getByText("Analytics", { exact: true }).click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  assert.equal(
    await page.locator(".breakdown strong").first().textContent(),
    "2",
  );
  await page.keyboard.press("Escape");
  await press("Area study");
  await page.getByText(/Waiting for another comparable check/).waitFor();
  await page.keyboard.press("Escape");
  live.checked = now - 46 * 60000;
  await page.reload();
  await page
    .getByText(/Collection delayed/)
    .first()
    .waitFor();
  assert.deepEqual(await stats(), ["—", "—"]);
  assert.equal(await page.locator(".bubble").count(), 0);
  console.log("Browser checks passed");
} finally {
  await browser?.close();
  await server.close();
}
