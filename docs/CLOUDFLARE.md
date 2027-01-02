# Gridwatch | Manual Cloudflare setup

Use the existing Worker at https://gridwatch-data.techdemo.workers.dev and the D1 database bound to it. This manual route uses your Cloudflare login. No token, CLI, GitHub secret, billing upgrade or additional Worker is needed.

**Existing production installation** · The steps below document the original migration. The map and monitor now default to the Worker. For routine checks use the [operator guide](WORKER.md). Leave the GitHub collector disabled. For a full rollback, restore the previous scheduled workflow definition before re-enabling it.

## Stage 1 • Install without changing the public site

1. In Cloudflare, open **Compute → Workers & Pages → gridwatch-data → Bindings**. Confirm the D1 binding variable is exactly **DB**. Note the database it points to. Leave Cron off. Keep the existing Worker version available for rollback.
2. Open **Storage & databases → D1 → that database → Console**. Paste the entire contents of **schema.sql** and execute. If the console accepts a single statement per run, paste each statement through its semicolon separately. The script creates missing objects and keeps the existing row. It contains no DROP or DELETE. Do not rerun the old sample script.
3. Return to **Workers & Pages → gridwatch-data → Edit code**. Replace the entire module with **worker.js**, then Deploy. In Settings → Variables and Secrets, leave COLLECTION_ENABLED unset or set it to the plain text false. Verify DB is still bound in the production environment.
4. Open [the health check](https://gridwatch-data.techdemo.workers.dev/api/v1/health). Expect schemaReady true, collection standby, automaticDeletion false and lastSnapshot null on first setup. Status unarchived means the original lab sample remains readable but has never been added to the new history. Status empty also works for an unseeded table. A 404 here means the new Worker has not reached this URL. A 503 means check DB, the console statements and logs.
5. Stop here until the old schedule can be paused. The existing GitHub Pages site still reads its GitHub file.

## Stage 2 • Coordinate the switch

1. Check the [old summary](https://raw.githubusercontent.com/ZhenChiX/Gridwatch/gridwatch-data/latest.json) for active provider retry deadlines. Under [GitHub Actions](https://github.com/ZhenChiX/Gridwatch/actions/workflows/refresh.yml), use the workflow menu to disable Refresh regional outage summary. Allow any running jobs to finish. Wait at least 15 minutes after a recent attempt and honor all later retry deadlines. The lab database has no record of GitHub rate limits.
2. In Worker Settings → Variables and Secrets set **COLLECTION_ENABLED** to the lowercase text **true**. Deploy the change. Under Settings → Trigger Events add a single Cron Trigger with custom expression `7,22,37,52 * * * *`. Save. Minutes are UTC. Allow time for the new trigger to propagate. Do not enable a second collector.
3. Check Workers logs and [health](https://gridwatch-data.techdemo.workers.dev/api/v1/health). The collection setting alone does not prove Cron ran. Confirm two advancing lastSnapshot timestamps, feed coverage and CPU usage at two successive checks. Verify [latest](https://gridwatch-data.techdemo.workers.dev/latest.json) and [the last day of history](https://gridwatch-data.techdemo.workers.dev/api/v1/history). No writes occur from opening these links.
4. Publish the prepared Pages build only after the new readings are verified. Use the cloudflare-collector branch and set VITE_GRIDWATCH_SUMMARY_URL to https://gridwatch-data.techdemo.workers.dev/latest.json at build time. Use the same URL for GRIDWATCH_SUMMARY_URL in the monitor. Verify browser requests after publishing.
5. If collection fails, turn the Worker variable back to false, remove the Cron trigger and let active work finish before resuming GitHub. Respect any active retry deadlines in the new summary. Restore the previous Pages build if switched. Keep the D1 archive.

## Review the history in D1 Console

Run this after actual scheduled observations arrive. Times are UTC. Counts include only reporting feeds. Zero reporting feeds produce null counts.

```sql
SELECT datetime(checked / 1000, 'unixepoch') AS checked_utc,
       reporting, reports, affected
FROM snapshots ORDER BY checked DESC LIMIT 12;
```

The summary table stores a fast copy for the existing frontend. The snapshots table stores one immutable observation per recorded time. The collection_logs, outage_groups and weather_observations views extract details from those records. Queries should use a bounded date range for large collections. An outage seen in several snapshots is not necessarily several separate incidents.

## Long-term storage

The Worker never deletes historical observations. The 30-day limit applies to individual index queries. The current summary contains at most the last 24 hours and up to 95 prior observations, subject to size limits. Archived records remain independently readable. Only successful D1 commits are retained. A missed run creates a gap.

Cloudflare Free allows 500 MB per database and 5 GB across the account. At 96 observations per day the annual target is 35,040. Two local SQLite estimates for 2,880 observations follow.

| Snapshot workload | 30 days, archive only | Approximate time to 400 MB | Approximate time to 500 MB |
| --- | ---: | ---: | ---: |
| Repeated quiet-day observations, average 1.48 kB | 5.93 MB | 5.5 years | 6.9 years |
| Larger simulated observations, average 7.07 kB | 23.65 MB | 1.4 years | 1.7 years |

These estimates exclude the rolling summary, temporary storage, other tables and traffic variation. Track actual D1 size after storms. The health endpoint and logs flag 400 MB when D1 reports size metadata. Unknown metrics appear as null. This warning does not send a notification. Check the Cloudflare dashboard as well. Plan capacity before reaching the hard limit, since additional writes can fail.

Each full collection normally changes three rows including the lease. At 96 checks this is roughly 288 row writes per day before Cloudflare billing details, indexes and retries. Visitors read published results. They do not run ingestion. Monitor Worker CPU, incoming request volume, row reads and writes independently of storage.

## Keep independent copies

Open archive.html in a modern browser. It contacts only the deployed public Worker. Choose a completed UTC week or month and export the records. It checks the index twice, downloads each stored snapshot once, and adds a SHA-256 checksum. A full 31 days at the target cadence takes about 3,040 requests. Shorter periods reduce the cost of interrupted downloads. Select the downloaded JSON in the validation section before storing two independent copies. Missing scheduled runs cannot be recovered from this export. No history exists in the new table until the first successful write.

The export is manual. It does not create a backup service or automatically provision more D1 databases. At 400 MB, verify copies, keep the old database intact and plan a new database with a date-based archive directory or a storage upgrade. Keep a full database backup before any migration. Cloudflare's short Time Travel window alone cannot preserve years of history.

[Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [Pricing](https://developers.cloudflare.com/d1/platform/pricing/)
