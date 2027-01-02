# Scheduled Worker and D1

The `cloudflare-collector` branch contains an opt-in alternative to the GitHub Actions collector. Both use the same ingestion, validation, rate-limit and freshness rules. Production remains on the GitHub file until a deliberate cutover. A branch push with no stage change does not deploy anything.

## Verify offline

With Node 24.5+ and the lockfile, run `npm ci`, `npm run check` and `npm run worker:check`. Wrangler builds locally. Miniflare injects simulated responses for all outbound calls. The integration test covers D1 setup, the initial 503, a rejected POST, duplicate triggers, a valid empty result, an unavailable feed, recovery of history and rate-limit cooldown. No Cloudflare token or real utility reads are required for these tests.

## Operating contract

- The cron schedule runs at minutes 07, 22, 37 and 52 UTC each hour. The configuration defaults to standby. A disabled trigger never fetches a provider.
- A conditional D1 write claims the slot for two minutes. Reads within 14 minutes of the last observation are suppressed. A generation check prevents a delayed writer from replacing a newer result. Inspect a failed trigger before rerunning.
- A single D1 row holds the latest grouped JSON and up to 95 earlier frames from the prior day. Keep the payload below D1's row limit and measure CPU with storm-size data before production. This is a bounded window, not a long-term archive.
- Only GET /latest.json serves data. A missing publication or database failure returns 503. The endpoint permits public reads and does not expose writes or trigger collection. A valid old file is returned for diagnostics. Clients enforce the 45-minute rule using checked. HTTP 200 alone cannot indicate freshness.
- This pilot makes one database read per valid GET. Cache configuration is a separate decision. It has no new private alerting or customer records.

## Account setup and cutover

1. Check that the intended account has a workers.dev subdomain and that the names gridwatch-collector and gridwatch-data are reserved for this project. Store CLOUDFLARE_ACCOUNT_ID and a short-lived account-scoped CLOUDFLARE_API_TOKEN in GitHub Actions secrets. The deployment needs D1 Edit and Workers Scripts Edit. Keep keys outside the repository and chat.
2. On the cloudflare-collector branch create .github/gridwatch-stage with only the word standby and push that change. The deployment job tests the bundle, creates or looks up D1, applies its migration and deploys with collection disabled. Check the deployment log and URL. A new empty database should return 503 at /latest.json.
3. During a controlled handoff, suspend the legacy schedule, wait for in-flight work to finish and respect any existing provider cooldowns. Do not run two live collectors. Keep the prior file available. Change the stage file to live and push. Verify two successive timestamps, counts, credentials, actual CPU budget and file size before routing users. If verification fails, revert the stage to standby and resume the original collector.
4. Build the Pages client with VITE_GRIDWATCH_SUMMARY_URL set to the full HTTPS Worker URL ending in /latest.json. Run the probe with GRIDWATCH_SUMMARY_URL pointing to the same file. The default build still reads GitHub. Roll back by rebuilding without the override and restoring the earlier collector only after disabling the Worker. Check freshness again.
5. Run an independent freshness probe every five minutes from separate infrastructure. Alert on a missing heartbeat even if the map loads. Track errors, CPU, response size, delivery age and observed gaps over a full week. Revoke temporary deployment credentials afterward.

## Reproduce the recorded baseline

Fetch the public gridwatch-data branch to include the historical commit. The following reads the grouped data from Git without calling a provider.

```sh
git show abc34cf2bcd97de6be3dfcf327f843f71b996629:latest.json | node scripts/freshness-audit.js 2027-01-02T04:17:09.630Z
```

Nine observations were recorded over the 24 hours beginning at the first post-release check. All three providers reported at every check. The sum of the nonoverlapping periods with all feeds less than 45 minutes old was 267.4 minutes, 18.57% of the day. This assumes instantaneous publication. See the branch log through the end of the window to verify no later check was omitted. A rolling file can miss earlier history, so the script requires a record exactly at the selected start and a known complete window. It does not measure website uptime, a utility interruption rate or customer service.
