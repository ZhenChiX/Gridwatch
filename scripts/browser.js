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
  const source = page.locator(".sourcePanel[open]");
  const seattle = page.locator(".utility .sourceButton").first();
  await seattle.hover();
  await page
    .getByRole("tooltip")
    .filter({ hasText: /people count/ })
    .waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("tooltip").count(), 0);
  await seattle.click();
  await source.getByText("Archive capture").waitFor();
  await source.getByText(/NUM_PEOPLE/).waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".bubble").first().click();
  await page.getByRole("button", { name: "Reset map" }).click();
  await page.getByText("Clear all").click();
  assert.equal(await page.locator(".bubble").count(), 0);
  await page.getByLabel("Seattle City Light", { exact: true }).check();
  assert.deepEqual(await stats(), ["1,286", "358"]);
  await page.getByText("Analytics", { exact: true }).click();
  const metric = page.locator(".metrics .sourceButton").last();
  await page.keyboard.press("Tab");
  await metric.focus();
  await page.getByRole("tooltip").waitFor();
  await page.keyboard.press("Enter");
  await source.getByText("Nearby places").waitFor();
  await page.keyboard.press("Escape");
  const workspace = page.locator(".workspace:visible");
  assert.ok(await workspace.isVisible());
  assert.equal(new URL(page.url()).hash, "#analytics");
  assert.ok(await page.locator(".mapFrame").evaluate((e) => e.inert));
  assert.equal(await page.locator("dialog[open]").count(), 0);
  const filePromise = page.waitForEvent("download");
  await page.getByText("Export selected data").click();
  const file = await filePromise;
  const { readFile } = await import("node:fs/promises");
  const csv = await readFile(await file.path(), "utf8");
  assert.ok(
    csv.includes("Seattle City Light") && !csv.includes("Tacoma Power"),
  );
  await page.keyboard.press("Escape");
  await page.getByText("Select all").waitFor();
  assert.deepEqual(await stats(), ["1,286", "358"]);
  await page.getByText("Select all").click();
  await page.getByText("Analytics", { exact: true }).click();
  await page.screenshot({ path: "artifacts/analytics.png" });
  await workspace.getByRole("button", { name: "Back to map" }).click();
  await page.locator("#coverage").waitFor();
  const press = async (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.locator(".mapFrame:not([inert])").waitFor();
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
  assert.equal(new URL(page.url()).hash, "#gis-review");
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
  await page.locator(".popupBrief").last().click();
  await page.locator(".briefPaper").waitFor();
  assert.equal(new URL(page.url()).hash, "#brief/Pinehurst/1");
  assert.deepEqual(
    await page.locator(".briefSummary strong").allTextContents(),
    ["449", "39", "3 / 3"],
  );
  await page.getByRole("combobox", { name: "Radius" }).selectOption("3");
  assert.deepEqual(
    await page.locator(".briefSummary strong").allTextContents(),
    ["991", "172", "3 / 3"],
  );
  assert.equal(await page.locator(".briefGrid tbody tr").count(), 10);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await press("Copy brief");
  await page.getByText("Brief copied", { exact: true }).waitFor();
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /ARCHIVE[\s\S]*172 reports · 991/,
  );
  await press("Copy link");
  await page.getByText("Link copied", { exact: true }).waitFor();
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /view=archive#brief\/Pinehurst\/3$/,
  );
  await page.screenshot({ path: "artifacts/brief.png" });
  await press("Back to map");
  await page.locator("#coverage").click();
  await page.getByText("How to read this map").waitFor();
  const drawer = page.locator(".coverageDrawer[open]");
  assert.ok(
    await drawer.evaluate(
      (d) => d.getBoundingClientRect().right === innerWidth,
    ),
  );
  await page.screenshot({ path: "artifacts/coverage.png" });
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
  await page.locator(".mapFrame:not([inert])").waitFor();
  await press("Area study");
  await page.screenshot({ path: "artifacts/phone-study.png" });
  for (const tab of ["Districts", "GIS review", "Brief", "Overview"]) {
    await page
      .locator(".workspace:visible")
      .getByRole("button", { name: tab, exact: true })
      .click();
    assert.ok(
      await page
        .locator(".workspace:visible")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    );
  }
  await page
    .locator(".workScroll")
    .evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await workspace.locator(".workspaceNav").getByText("GIS review").click();
  assert.equal(
    await page.locator(".workScroll").evaluate((el) => el.scrollTop),
    0,
  );
  await page.goBack();
  await page.locator("#mobile").click();
  await page.locator(".record").first().click();
  await page.locator(".popup").last().waitFor();
  assert.deepEqual(errors, []);
  await page.setViewportSize({ width: 1400, height: 900 });
  let reply;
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
  await page.route("https://raw.githubusercontent.com/**/latest.json*", (r) =>
    r.fulfill(reply ?? { json: live }),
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
  await page.locator(".mapFrame:not([inert])").waitFor();
  await press("Area study");
  await workspace.waitFor();
  await page.getByText(/Waiting for another comparable check/).waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#checked.current").waitFor();
  live.checked = now - 46 * 60000;
  await page.reload();
  await page
    .getByText(/Collection delayed/)
    .first()
    .waitFor();
  assert.deepEqual(await stats(), ["—", "—"]);
  assert.equal(await page.locator(".bubble").count(), 0);
  await page.locator(".briefEntry").click();
  await page.locator(".briefTime").filter({ hasText: /STALE/ }).waitFor();
  assert.deepEqual(
    await page.locator(".briefSummary strong").allTextContents(),
    ["—", "—", "0 / 3"],
  );
  await press("Back to map");
  await seattle.click();
  await source.getByText("Stale", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 750 });
  await page.screenshot({ path: "artifacts/delayed.png" });
  await page.locator(".no-feed").getByText("Official maps & details").click();
  await drawer.getByText(/2 of 3 feeds reported/).waitFor();
  await drawer.getByText(/File received. No newer/).waitFor();
  await page.screenshot({ path: "artifacts/diagnostics.png" });
  live.checked = now;
  live.feeds.sno.issue = { kind: "limit", status: 429, retryAt: now + 3600000 };
  await drawer.getByText("Check again").click();
  await drawer.getByText(/Rate limited .*429/).waitFor();
  await drawer.getByText("System status").click();
  await page.locator(".monitor").waitFor();
  await page
    .locator(".statusRows")
    .getByText(/Rate limited/)
    .waitFor();
  assert.equal(new URL(page.url()).hash, "#status");
  assert.equal(await drawer.count(), 0);
  await page.getByLabel("Flags only").check();
  const exportStatus = page.waitForEvent("download");
  await press("Export CSV");
  assert.match(
    await readFile(await (await exportStatus).path(), "utf8"),
    /Rate limited \(429\)/,
  );
  await page.locator(".workScroll").evaluate((e) => e.scrollTo(0, 0));
  for (const width of [320, 375, 481, 780, 810, 1024, 1350]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page
        .locator(".workScroll")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      "Scroll overflow " + width,
    );
    assert.ok(
      await page
        .locator(".workspaceNav")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      "Navigation overflow " + width,
    );
    if ([375, 1350].includes(width))
      await page.screenshot({ path: "artifacts/health-" + width + ".png" });
  }
  await press("Back to map");
  await page.locator(".mapFrame:not([inert])").waitFor();
  assert.deepEqual(await stats(), ["25", "2"]);
  await page.setViewportSize({ width: 1400, height: 900 });
  reply = { status: 503, body: "Site unavailable" };
  await page.reload();
  await page
    .locator(".no-feed")
    .getByText(/Service error.*503/)
    .waitFor();
  assert.deepEqual(await stats(), ["—", "—"]);
  reply = { json: { checked: now + 900000, feeds: live.feeds } };
  await page.locator(".no-feed .retryFile").click();
  await page
    .locator(".no-feed")
    .getByText(/device clock/)
    .waitFor();
  assert.ok(await page.locator(".no-feed .retryFile").isDisabled());
  reply = { json: { checked: now, feeds: {} } };
  await page.reload();
  await page
    .locator(".no-feed")
    .getByText(/Invalid response/)
    .waitFor();
  reply = undefined;
  await page.locator(".no-feed .retryFile").click();
  await page.locator("#checked.current").waitFor();
  assert.deepEqual(await stats(), ["25", "2"]);
  await page.reload();
  await page.locator("#checked.current").waitFor();
  reply = { status: 429, body: "Busy" };
  await page.locator("#coverage").click();
  await drawer.getByText("Check again").click();
  await drawer.getByText(/Rate limited .*429.*Keeping/).waitFor();
  assert.ok(await drawer.locator(".retryFile").isDisabled());
  assert.deepEqual(await stats(), ["25", "2"]);
  await page.locator("#close").click();
  reply = undefined;
  // Keep ArcGIS regressions deterministic even on a quiet day or during maintenance.
  let broken = true;
  await page.route("https://services.arcgis.com/**", async (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (searchParams.get("f") === "json") {
      return route.fulfill({
        json: {
          editingInfo: pathname.includes("SCL_Light_Poles")
            ? { dataLastEditDate: Date.UTC(2024, 4, 5, 17, 30) }
            : { lastEditDate: now },
        },
      });
    }
    const features = [];
    const json = { type: "FeatureCollection", features };
    if (pathname.includes("SCL_Light_Poles")) {
      if (!searchParams.has("geometry")) errors.push("missing street extent");
      features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [-122.386, 47.669] },
        properties: { HAS_STREETLIGHT: "YES", HEIGHT: 40 },
      });
    }
    if (pathname.includes("SCL_Lines_1")) json.exceededTransferLimit = true;
    if (pathname.includes("Underground_Structures") && broken)
      return route.fulfill({ status: 503 });
    await route.fulfill({ json });
  });
  await page.locator("nav .infraLink").click();
  await page.locator(".scl-poles").first().click();
  await page.getByText("Approx. height 40 ft").waitFor();
  await page.keyboard.press("Escape");
  await page.getByText(/Too many features/).waitFor();
  assert.equal(await page.locator('[data-layer="lines"] b').count(), 0);
  await page.locator('[data-layer="poles"] .sourceButton').click();
  await source.getByText(/May 5, 2024, 10:30 AM PT/).waitFor();
  await source.getByText("Map retrieval").waitFor();
  await page.keyboard.press("Escape");
  await page.locator('[data-layer="lines"] .sourceButton').click();
  await source.getByText("Response withheld").waitFor();
  await source.getByText("Unavailable").waitFor();
  await page.keyboard.press("Escape");
  broken = false;
  await press("Retry");
  await page.locator('[data-layer="structures"] b').waitFor();
  await page.getByRole("button", { name: /With streetlight/ }).click();
  assert.equal(await page.locator(".scl-poles").count(), 0);
  await page.locator(".changeScale").click();
  await page.getByLabel("District shading").selectOption("canopy");
  await page.getByText(/UVM canopy coverage · 2021/).waitFor();
  assert.equal(await page.locator(".leaflet-district-pane path").count(), 7);
  await page.locator(".infraActions button").first().click();
  assert.equal(new URL(page.url()).hash, "#review-lab");
  assert.ok(await page.getByText("Accept 40 ft").isDisabled());
  await press("Hold for review");
  await page.getByLabel(/D02 · Approved/).check();
  await press("Accept 40 ft");
  await press("GIS tools");
  await page.getByText("Layer directory").waitFor();
  await press("Review lab");
  await press("Restore R01");
  const logDownload = page.waitForEvent("download");
  await press("Export log");
  const logged = JSON.parse(
    await readFile(await (await logDownload).path(), "utf8"),
  );
  assert.deepEqual(
    logged.history.map((r) => r.decision),
    ["hold", "accept", "rollback"],
  );
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 800 });
  await page.locator(".jumpPlace select").selectOption("Fremont");
  await press("Layers & counts");
  await page.locator('[data-layer="poles"] b').waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: /With streetlight/ })
      .getAttribute("aria-pressed"),
    "false",
  );
  await page.locator('[data-layer="poles"] .sourceButton').click();
  await source.getByText("Publisher data edit").waitFor();
  assert.ok(await source.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await press("Close source details");
  await press("Close layers");
  await page.locator("nav a").click();
  await page.locator("nav .infraLink").waitFor();
  for (const width of [320, 375, 412, 480, 781, 900, 1050, 1201]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(
      await page
        .locator("header")
        .evaluate((h) => h.scrollWidth <= h.clientWidth),
      "header overflow at " + width,
    );
  }
  assert.deepEqual(errors, []);
  await page.goto(server.resolvedUrls.local[0] + "?view=archive#districts", {
    waitUntil: "domcontentloaded",
  });
  await workspace.getByText("Tree canopy", { exact: true }).waitFor();
  await press("Back to map");
  await page.locator("#coverage").waitFor();
  assert.equal(new URL(page.url()).hash, "");
  assert.deepEqual(await stats(), ["1,638", "453"]);
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser?.close();
  await server.close();
}
