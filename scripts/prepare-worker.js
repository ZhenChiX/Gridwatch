// Create or reuse only the Gridwatch D1 database. Keep the binding ID out of Git.
import { readFile, writeFile } from "node:fs/promises";
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } =
  process.env;
if (!account || !token) throw Error("Missing Cloudflare Actions secrets");
const config = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
const db = config.d1_databases[0];
const endpoint =
  "https://api.cloudflare.com/client/v4/accounts/" +
  encodeURIComponent(account) +
  "/d1/database";
async function api(path, init = {}) {
  const res = await fetch(endpoint + path, {
    ...init,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) throw Error("D1 provisioning returned HTTP " + res.status);
  const data = await res.json();
  if (!data.success) throw Error("D1 provisioning failed");
  return data.result;
}
const name = db.database_name;
const list = await api("?name=" + encodeURIComponent(name));
const entry =
  list.find((row) => row.name === name) ??
  (await api("", { method: "POST", body: JSON.stringify({ name }) }));
if (!entry.uuid || entry.name !== name) throw Error("D1 binding did not match");
db.database_id = entry.uuid;
await writeFile("wrangler.deploy.json", JSON.stringify(config), {
  mode: 0o600,
});
