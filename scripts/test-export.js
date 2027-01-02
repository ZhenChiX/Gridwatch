import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage({ acceptDownloads: true });
  page.setDefaultTimeout(6500);
  const base = "https://gridwatch-data.techdemo.workers.dev/api/v1/";
  const sample = JSON.parse(await readFile("src/sample-later.json", "utf8"));
  const start = Date.UTC(2026, 11, 30);
  const frames = Array.from({ length: 100 }, (_, i) => ({
    ...sample,
    checked: start + i * 900000,
  }));
  let reads = 0;
  const doc = await readFile("tools/archive.html", "utf8");
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.href === "https://example.test/export")
      return r.fulfill({ contentType: "text/html", body: doc });
    assert.ok(u.href.startsWith(base));
    const headers = { "Access-Control-Allow-Origin": "*" };
    if (u.pathname === "/api/v1/history") {
      const from = Number(u.searchParams.get("from")),
        to = Number(u.searchParams.get("to"));
      const records = frames
        .filter((f) => f.checked >= from && f.checked < to)
        .reverse();
      const items = records.slice(0, 96).map(({ checked }) => ({ checked }));
      return r.fulfill({
        headers,
        json: {
          from,
          to,
          items,
          nextTo: records.length > 96 ? items.at(-1).checked : null,
        },
      });
    }
    reads++;
    return r.fulfill({
      headers,
      json: frames.find(
        (f) => f.checked === Number(u.pathname.split("/").pop()),
      ),
    });
  });
  await page.goto("https://example.test/export");
  await page.fill("#from", "2026-12-30");
  await page.fill("#to", "2026-12-31");
  const dl = page.waitForEvent("download", { timeout: 20000 });
  await page.click("#save");
  const file = await (await dl).path();
  const saved = JSON.parse(await readFile(file, "utf8"));
  assert.deepEqual(saved.data.frames, frames);
  assert.equal(reads, 100);
  await page.setInputFiles("#file", file);
  await page.getByText(/Verified 100 snapshots/).waitFor();
  saved.data.frames[0].feeds.sno.rows[0].affected++;
  await page.setInputFiles("#file", {
    name: "changed.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(saved)),
  });
  await page.getByText(/Checksum mismatch/).waitFor();
  await page.fill("#from", "2026-12-01");
  await page.fill("#to", "2026-12-01");
  await page.click("#save");
  await page.getByText(/No recorded snapshots/).waitFor();
  console.log(
    "PASS browser archive pagination, export, checksum, corruption detection and empty dates",
  );
} finally {
  await browser.close();
}
