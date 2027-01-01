# How Gridwatch updates

[Live map](https://zhenchix.github.io/Gridwatch/) · [December example](https://zhenchix.github.io/Gridwatch/?view=archive) · [Latest grouped file](https://raw.githubusercontent.com/ZhenChiX/Gridwatch/gridwatch-data/latest.json) · [Run history](https://github.com/ZhenChiX/Gridwatch/actions/workflows/refresh.yml)

**[Infrastructure](INFRASTRUCTURE.md)** has its own update rules. The browser requests public ArcGIS features on demand. Reload requests the active layers again. The retrieval time is separate from the publisher’s last edit and the outage collector. Historical district measures are fixed.

[System status](https://zhenchix.github.io/Gridwatch/#status) shows recent checks, missing intervals and provider results. See [monitoring and incident response](MONITORING.md) for the December 31 investigation and standalone check.

## Source panels

The **ⓘ** buttons explain each measure, its units, publisher, processing steps, limits and links. Hover or focus for a summary. Click, tap or press Enter for details. Escape dismisses the tooltip or closes the active panel. Closing a source opened inside Analytics keeps the current study tab and filters intact.

| Label | Meaning |
| --- | --- |
| Last collection / Archive capture | The grouped observation used for the outage map. An old timestamp can remain visible when totals have expired. |
| Latest incident edit / Layer edit | The most recent returned update for Seattle or Snohomish, or Tacoma's archived layer edit. Live Tacoma supplies no edit date to Gridwatch. An incident date cannot verify a feed’s freshness. |
| Map retrieval | When the browser received and validated a feature response for the current extent or city layer. A disabled, incomplete or failed layer has no retrieval time for that view. |
| Publisher data edit | Opening an infrastructure source panel requests ArcGIS layer metadata on demand. Gridwatch reads only `editingInfo.dataLastEditDate`. It applies to the whole layer. Metadata unavailable, invalid or more than five minutes ahead of the browser clock displays as unavailable. A schema change or map download cannot supply this date. |
| Station observation / Peak check | The time the weather station observed conditions and the collection when the selected place had its peak estimate. These can differ by up to 90 minutes. |
| Historical context | The district comparison reports the 2016 boundary vintage, the 2016 and 2021 canopy surveys and the separate grouped line count time. These inputs stay fixed when live reports change. |

Times in the source panels use Pacific time, including daylight saving changes. Source metadata can update after a map request. Use **Reload** in the layer drawer to request fresh features. Opening a source panel does not refresh map data, trigger the outage collector or record a new outage observation.

## What does the time mean?

- **Checked** is when the collector finished reading the utility maps. Every viewer sees the same collection time for a given file. Times on the website are Pacific time.
- **Edited** in Data & coverage is the newest incident edit returned for Seattle or SnoPUD. A two-hour-old outage can still be present in a response collected moments ago. Tacoma displays the collection time.
- **Cached** means this browser could not retrieve the next file. The site temporarily keeps a previously verified response and shows its original timestamp.
- **Stale** means 45 minutes or more since collection. A file dated more than five minutes in the future is rejected and prompts a clock check. Current counts and map markers are withheld. Check the official utility links, or explicitly choose the archive.
- **Archive** uses December 23, 2026 on the map and pairs it with a December 30 PT observation in Area study. It never refreshes or fills gaps in the current map.

## When will it change?

| Stage | Timing | What it does |
| --- | --- | --- |
| Utility reporting | Set by each provider | A change can take time to appear in its map. |
| GitHub Actions | Target minutes 07, 22, 37 and 52 each hour | One shared job reads the three utilities and regional METAR weather, even if nobody is viewing the site. |
| File distribution | GitHub can cache responses for several minutes | One shared file contains aggregate observations, station wind readings and status. Browsers share a five-minute cache key. Check again uses a separate 30-second key and a cooldown. |
| Browser | On opening, then about every 5 minutes while visible | Checks the shared file and resumes when returning to a tab if due. |
| Expiry | Checked about every 30 seconds while visible | Removes outdated totals after the 45-minute threshold. |

Opening or refreshing the page cannot force an upstream update. A typical schedule makes 96 requests per utility per day, plus any manual or collector-code runs. The interval is a project setting. Provider quotas are unconfirmed and refresh times can vary. GitHub can delay or skip scheduled jobs, especially during high load. See [GitHub scheduling notes](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## What is included?

Select the coverage badge or timestamp for official links and **System status**. An unavailable utility contributes no rows and is labeled unavailable. A successful empty response can display zero. A failed or missing SnoPUD tile layer is treated as unavailable. If all three requests fail, the job publishes a no-count diagnostic record before marking the run failed. Older checks remain in the rolling history. PSE is link-only. Always check the official utility map for restoration and safety decisions.

**Analytics → Overview** follows the selected utilities. Switch between estimated affected customers and report counts. Each bar uses its share of the selected total. Top nearby places shows up to seven entries. CSV export includes all selected groups. This is a single observation, so no historical trend or restoration rate is inferred.

**Area study** uses up to 96 recorded collections within the 24 hours ending at the latest check. Each point is a check, including checks with no change. Source failures can reduce the usable sample. The study flags gaps over 30 minutes and excludes historical observations lacking any of the currently selected reporting providers. The header shows the actual first and last times. A schedule is not evidence of uninterrupted coverage. Stale live data suppresses the comparison too.

**Districts** uses fixed, independently dated layers. **GIS review** applies to the map observation. Export before switching tabs or when a new collection is due. Flags stay in memory and are cleared when the panel reopens or its input changes. See [methods](RESEARCH.md) for weather matching, the two archive observations, district context and review steps.

## Deployment observation

The first v0.3 [collector run](https://github.com/ZhenChiX/Gridwatch/actions/runs/52926434175) read all three providers and 11 valid station observations. It inherited the previous v0.2 frame. At verification the two checks were about 55 minutes apart, both triggered by code changes. The site flagged the gap. This verified the data path, while sustained 15-minute scheduling remains unconfirmed. Consult the run history for current performance.

## Operations

- Source lives on [main](https://github.com/ZhenChiX/Gridwatch/tree/main). The [workflow](../.github/workflows/refresh.yml) runs on a schedule, manual dispatch or changes to the specified collector files. Each run uses a read-only collection job and a separate publishing job.
- The collector deduplicates incidents within each utility and groups by nearest place and cause. Data is processed in memory. Aggregate rows, timestamps, source status, station weather and a bounded history go to [gridwatch-data](https://github.com/ZhenChiX/Gridwatch/tree/gridwatch-data). Git retains previous public summary commits. The site consumes only the latest one. There is no historical database.
- GitHub Pages serves the [gh-pages branch](https://github.com/ZhenChiX/Gridwatch/tree/gh-pages) root. Data updates do not rebuild the frontend. For UI changes run `npm ci`, `npm run check` and `npm run test:browser`. Publish the contents of `dist/` plus `.nojekyll` to that branch. Keep the source and data branches separate.
- For a delayed feed, check the last successful run and latest file timestamp. If the source is unavailable, check the provider and schema before rerunning. Do not replace current reports with an archived sample. To stop polling, disable the workflow under Actions. Scheduled jobs in inactive public repositories may be disabled after 60 days.
- To check the collector locally run `node scripts/collect.js`. Utility requests time out after 15 seconds. Optional weather times out after 12 seconds. Pass a path to the previous latest.json as the first argument to build the rolling window. Runs starting within 14 minutes of the last recorded check skip all upstream requests. HTTP 429 pauses that provider for at least an hour. A longer Retry-After extends the pause. HTTP 503 with Retry-After also pauses collection for that provider. There is no immediate retry loop. Error results are retried on the next scheduled run. For a persistent rate-limit response, pause collection and review provider requirements before resuming.
