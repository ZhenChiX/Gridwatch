// Produce a paste-ready Cloudflare module and repeat-safe SQL for the dashboard.
import { readFile, writeFile, mkdir } from "node:fs/promises";
const out = "artifacts/dashboard";
await mkdir(out, { recursive: true });
const read = (path) => readFile(path, "utf8");
const built = await read("artifacts/worker/index.js");
const banner = `// Gridwatch | Manual dashboard deployment | History API v1
// Run schema.sql, bind D1 as DB and test /api/v1/health before enabling collection.
// No credential belongs here. COLLECTION_ENABLED defaults to standby.
// Schedule 7,22,37,52 * * * * only after retiring the old collector.
`;
const notices = await Promise.all(
  [
    "LICENSE",
    "node_modules/@mapbox/point-geometry/LICENSE",
    "node_modules/@mapbox/vector-tile/LICENSE.txt",
    "node_modules/pbf/LICENSE",
  ].map(async (p) => p + "\n" + (await read(p))),
);
const bundle = built.replace(/^\/\/# sourceMappingURL=.*$/m, "");
if (!bundle.includes("as default") || /^import /m.test(bundle))
  throw Error("Unexpected Wrangler output, inspect module before publishing.");
await writeFile(
  out + "/worker.js",
  banner + bundle + "\n/*\n" + notices.join("\n") + "*/\n",
);
const sql = await Promise.all(
  ["0001_summary", "0002_history"].map((n) =>
    read("worker/migrations/" + n + ".sql"),
  ),
);
await writeFile(out + "/schema.sql", sql.join("\n"));
