# Gridwatch v0.5 · History and replay

[Live map](https://zhenchix.github.io/Gridwatch/) · [Regional history](https://zhenchix.github.io/Gridwatch/#analytics) · [Live monitoring](https://zhenchix.github.io/Gridwatch/#status) · [API and operator guide](WORKER.md)

## Find a particular check

1. Open **History** in the map header. **Recent** uses the latest summary plus up to 95 earlier checks within a day of that collection. It costs no additional history requests. The summary can contain fewer records during busy periods.
2. Select a Pacific calendar date for the full day, including older dates. The map stays on its current observation until you choose a saved time. The arrows move one saved check at a time. Desktop bars represent the estimated regional impact, oldest first. A bar represents one saved observation, so spacing does not measure elapsed time. Amber bars indicate incomplete reporting.
3. **Replay** holds the selected timestamp even while live polling continues. Select utilities and inspect places at that time. Choose **Return live** to resume the latest view. Expired live counts are hidden after 45 minutes. Explicit historical views keep their timestamp. The December example is a separate static fixture.
4. Replay is local to this page. Reloading the live map returns to the current feed. Use the dated CSV or copy or print a brief to keep a particular observation. Review GeoJSON records the mode and UTC timestamp. Infrastructure layers and Status retain their own timestamps.

## Investigate a change

Open **Analytics → Overview → Regional history**. Choose estimated customers or reports. Filter for increases, decreases, sharp changes or gaps and missing feeds. Select any row to replay that observation. **History CSV** exports the filtered rows with UTC timestamps, both counts, reporting coverage, change in the selected measure and flags.

- The history table uses all reporting utilities. The map and current breakdowns respect the utility checkboxes. PSE remains link only. A partial count describes a subset. Zero reporting feeds yield blank counts.
- Compare adjacent records in chronological order before applying a filter. A change requires all three feeds at both endpoints and less than 30 minutes between them. A blank change means no comparable predecessor in that window. No rows are synthesized for missed checks.
- **Sharp change** means an absolute difference of at least 25 and a larger value at least three times the smaller. A jump from zero to 25 qualifies. This screening rule helps review unusual observations. A weather event, restoration, provider change or data issue can all affect counts.
- Peak uses only checks with all three feeds in the chosen window. Bar lengths use the largest observed value including partial checks. Do not sum successive counts to infer unique outages, customer interruptions or outage duration.
- **Area study** compares detailed frames already in the recent summary up to the displayed check. An older replay can have only one detailed frame. The historical index contains regional totals, so the app does not fabricate earlier place-level values or download a full day of details.

## Inspect a place

Use search, a single map marker or a nearby-place row. The inspector keeps the map visible and draws a one, two or three mile radius around the chosen label. It includes groups whose **place labels** fall inside that radius. The inspector follows selected reporting utilities. **Full brief** carries the center and radius into the printable report and explicitly includes all reporting feeds. These groupings cannot confirm power at an address or diagnose equipment condition.

## What gets stored

Cron and the protected manual form share one collector. A two-minute lease prevents overlapping work. Requests within 14 minutes of the prior check are skipped. A skipped request saves no observation. A manual collection can cause the following Cron invocation to skip.

The collector validates source data, deduplicates incident IDs per utility and groups by place and cause. It preserves estimated counts, report counts, available source edit times, feed diagnostics and validated wind observations. The raw responses, individual incident coordinates and manual key do not belong in the archive.

| D1 object | Meaning |
| --- | --- |
| `summary` | One mutable row, id 1. `body` is the JSON served by `/latest.json`. The lease and checked columns coordinate writes. |
| `snapshots` | One row per saved check, keyed by UTC milliseconds. Each body holds only that frame. Index columns record coverage and totals. |
| `collection_logs`, `outage_groups`, `weather_observations` | SQL views that expand the same archived JSON for analysis. They do not duplicate each observation. |

The Worker updates both tables in a D1 batch. Even a check with all sources unavailable can record useful diagnostics. A failed transaction leaves the prior published data in place. The timestamp records when Gridwatch checked, even when counts and incident edits are unchanged. The rows alone do not identify manual versus scheduled triggers. Use Workers Logs to verify invocation type. **Check again** on the public map only reads the saved summary.

## Time ranges, retention and cost

- `maxQueryDays: 30` limits one request's span. A one-day window from any retained year is eligible. Use `from` inclusive and `to` exclusive in UTC milliseconds. History returns at most 96 rows newest first. Continue with the same lower bound and `to=nextTo` until the cursor is null. Move to the adjacent window for larger exports.
- A normal 15-minute day has 96 target checks. The Pacific clock change creates 92 or 100 slots. The date picker resolves both midnights separately and follows the second page on a long day. Overlapping checks already in memory require no detail request. Otherwise the client fetches one snapshot and checks its timestamp, feed count and totals against the index.
- `automaticDeletion: false` means there is no cleanup schedule. Storage remains finite. At 96 checks per day, 35,040 rows accumulate in a 365-day year. At an illustrative 4 KiB per check that is roughly 137 MiB per year before overhead. Measure actual D1 growth over weeks including storms. The early database size includes schema pages and the growing summary.
- Check the [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and the [export procedure](CLOUDFLARE.md) before the storage warning. Verify exported records and budget additional capacity before the database fills. A downloaded copy does not free D1 space. This release does not automatically delete or move data.

### Verify a rollout

Run `npm run check`, `npm run test:browser`, `npm run worker:check` and `node scripts/test-export.js`. Use `npm run monitor` to read production health without starting a collection. Compare the latest check in [history](https://gridwatch-data.techdemo.workers.dev/api/v1/history?limit=6), [health](https://gridwatch-data.techdemo.workers.dev/api/v1/health) and the [summary](https://gridwatch-data.techdemo.workers.dev/latest.json). A rollback to the v0.4.7 client keeps the same D1 data and scheduled Worker.
