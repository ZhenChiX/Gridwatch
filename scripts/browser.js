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
  await page.goto(server.resolvedUrls.local[0], {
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
  await page.getByText("Analytics").click();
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
  await page.locator(".popup").waitFor();
  await page.locator("#find").fill("Everett");
  await page.locator("#find").press("Enter");
  await page.setViewportSize({ width: 390, height: 820 });
  await page.locator("#home").click();
  await page.waitForLoadState("networkidle", { timeout: 20000 });
  await page.screenshot({ path: "artifacts/mobile.png" });
  await page.locator("#mobile").click();
  await page.locator(".record").first().click();
  await page.locator(".popup").waitFor();
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser?.close();
  await server.close();
}
