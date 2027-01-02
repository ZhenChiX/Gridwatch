# Cloudflare Worker and D1 history

[Worker health](https://gridwatch-data.techdemo.workers.dev/api/v1/health) · [Recent snapshots](https://gridwatch-data.techdemo.workers.dev/api/v1/history)

The live map reads the gridwatch-data Worker. Its DB binding points to gridwatch_data in D1. The similarly named GitHub branch is frozen. The optional automated deployment targets a separate Worker. Keep just one collector enabled.

## Manual deployment

Follow [the dashboard guide](CLOUDFLARE.md). For a fresh build on Node 24.5 or later use `npm ci`, `npm run check` and `npm run worker:check`. The last command generates artifacts/dashboard/worker.js and schema.sql and exercises the generated module with temporary D1 and simulated upstreams. The optional offline data export is [tools/archive.html](../tools/archive.html). Use `node scripts/test-export.js` with Chromium to verify it.

## Manual refresh

Open [the operator form](https://gridwatch-data.techdemo.workers.dev/manual) directly. The deployed Worker checks the submitted key against the production secret MANUAL_REFRESH_KEY. Use 32–128 random printable ASCII characters without spaces. Keep it out of the frontend, Git, chat and URLs. Remove the secret to disable the form.

A successful POST saves one check. HTTP 409 means another run holds the lease or the previous check was less than 14 minutes ago. The form also works during Cron standby. A manual check can cause the next scheduled check to skip. To verify Cron, leave the form alone for two scheduled slots and compare scheduled events in Cloudflare logs with D1 timestamps. Snapshot records alone cannot distinguish the trigger.

## Read API

See [History and replay](HISTORY.md) for the v0.5 client, cursor rules and retention. The 30-day range limit is independent of data retention.

- GET / returns the endpoint directory. GET /latest.json preserves the existing contract and 45-minute display rule. Clients must check the observation time and coverage even on HTTP 200.
- GET /api/v1/health reports binding and schema readiness, collection setting, latest snapshot timestamp, feed states and storage when available. Enabled is a configuration setting. Verify Cron with advancing observations.
- GET /api/v1/history?from=START&to=END&limit=96 returns newest first, inclusive start and exclusive end, in UTC milliseconds. The default is 24 hours. Request up to 30 days at a time. On each subsequent page keep from fixed and set to to the previous nextTo until null. Missing intervals stay absent. A zero-feed snapshot has null totals.
- GET /api/v1/snapshots/ID reads one flat snapshot by checked timestamp. Older observations remain accessible. A missing record returns 404.
- Public endpoints expose only grouped public summaries, weather and operational status. Never place private records or credentials here. A GET cannot trigger ingestion.

## Write path and guardrails

The scheduled handler claims a two-minute lease, rejects retries under 14 minutes and honors per-feed backoff. A D1 batch inserts one immutable snapshot and updates the summary together. The summary includes up to 95 earlier checks from the last day within a byte budget. It never ingests a manual lab seed into the archive. Complete provider failure still records diagnostics. A failed batch retains the previous publication. No cleanup job deletes observations.

## Optional automated installation on a separate deployment

1. Check that the intended account has a workers.dev subdomain and that the names gridwatch-collector and gridwatch-data are reserved for this project. Store CLOUDFLARE_ACCOUNT_ID and a short-lived account-scoped CLOUDFLARE_API_TOKEN in GitHub Actions secrets. The deployment needs D1 Edit and Workers Scripts Edit. Keep keys outside the repository and chat.
2. On the cloudflare-collector branch create .github/gridwatch-stage with only the word standby and push that change. The deployment job tests the bundle, creates or looks up D1, applies its migration and deploys with collection disabled. Check the deployment log and URL. A new empty database should return 503 at /latest.json. Confirm /api/v1/health reports schemaReady true and collection standby.
3. During a controlled handoff, suspend the legacy schedule, wait for in-flight work to finish and respect any existing provider cooldowns. Do not run two live collectors. Keep the prior file available. Change the stage file to live and push. Verify two successive timestamps, counts, credentials, actual CPU budget and file size before routing users. If verification fails, revert the stage to standby and resume the original collector.
4. Build the Pages client with VITE_GRIDWATCH_SUMMARY_URL set to the full HTTPS Worker URL ending in /latest.json. Run the probe with GRIDWATCH_SUMMARY_URL pointing to the same file. The default build uses the production Worker. For a rollback to GitHub, stop Cloudflare collection, restore the previous workflow and verify a fresh GitHub summary before restoring the earlier Pages build. Check freshness again.
5. Run an independent freshness probe every five minutes from separate infrastructure. Alert on a missing heartbeat even if the map loads. Track errors, CPU, response size, delivery age and observed gaps over a full week. Revoke temporary deployment credentials afterward.

## Reproduce the recorded baseline

Fetch the public gridwatch-data branch to include the historical commit. The following reads the grouped data from Git without calling a provider.

```sh
git show abc34cf2bcd97de6be3dfcf327f843f71b996629:latest.json | node scripts/freshness-audit.js 2027-01-02T04:17:09.630Z
```

Nine observations were recorded over the 24 hours beginning at the first post-release check. All three providers reported at every check. The sum of the nonoverlapping periods with all feeds less than 45 minutes old was 267.4 minutes, 18.57% of the day. This assumes instantaneous publication. See the branch log through the end of the window to verify no later check was omitted. A rolling file can miss earlier history, so the script requires a record exactly at the selected start and a known complete window. It does not measure website uptime, a utility interruption rate or customer service.
