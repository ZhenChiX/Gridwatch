# How Gridwatch updates

[Live map](https://zhenchix.github.io/Gridwatch/) · [December example](https://zhenchix.github.io/Gridwatch/?view=archive) · [Latest grouped file](https://raw.githubusercontent.com/ZhenChiX/Gridwatch/gridwatch-data/latest.json) · [Run history](https://github.com/ZhenChiX/Gridwatch/actions/workflows/refresh.yml)

## What does the time mean?

- **Checked** is when the collector finished reading the utility maps. Every viewer sees the same collection time for a given file. Times on the website are Pacific time.
- **Edited** in Data & coverage is the newest incident edit returned for Seattle or SnoPUD. A two-hour-old outage can still be present in a response collected moments ago. Tacoma displays the collection time.
- **Cached** means this browser could not retrieve the next file. The site temporarily keeps a previously verified response and shows its original timestamp.
- **Stale** means 45 minutes or more since collection, or an implausible future time. Current counts and map markers are withheld. Check the official utility links, or explicitly choose the archive.
- **Archive** always shows the fixed December 23, 2026 example. It never refreshes or fills gaps in the current map.

## When will it change?

| Stage | Timing | What it does |
| --- | --- | --- |
| Utility reporting | Set by each provider | A change can take time to appear in its map. |
| GitHub Actions | Target minutes 07, 22, 37 and 52 each hour | One shared job reads the three sources, even if nobody is viewing the site. |
| File distribution | GitHub can cache responses for several minutes | Only grouped counts and timestamps are distributed. |
| Browser | On opening, then about every 5 minutes while visible | Checks the shared file and resumes when returning to a tab if due. |
| Expiry | Checked about every 30 seconds while visible | Removes outdated totals after the 45-minute threshold. |

Opening or refreshing the page cannot force an upstream update. A typical schedule makes 96 requests per utility per day, plus any manual or collector-code runs. The interval is a project setting. Provider quotas are unconfirmed and refresh times can vary. GitHub can delay or skip scheduled jobs, especially during high load. See [GitHub scheduling notes](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## What is included?

Select **Partial coverage** or the timestamp for official links. An unavailable utility contributes no rows and is labeled unavailable. A successful empty response can display zero. A failed or missing SnoPUD tile layer is treated as unavailable. If all three requests fail, the job fails and the previous file ages out. PSE is link-only. Always check the official utility map for restoration and safety decisions.

**Analytics** follows the selected utilities. Switch between estimated affected customers and report counts. Each bar uses its share of the selected total. Top nearby places shows up to seven entries. CSV export includes all selected groups. This is a single observation, so no historical trend or restoration rate is inferred.

## Operations

- Source lives on [main](https://github.com/ZhenChiX/Gridwatch/tree/main). The [workflow](../.github/workflows/refresh.yml) runs on a schedule, manual dispatch or changes to the specified collector files. Each run uses a read-only collection job and a separate publishing job.
- The collector deduplicates incidents within each utility and groups by nearest place and cause. Data is processed in memory. Only aggregate rows, collection time, source status and latest available edit times go to [gridwatch-data](https://github.com/ZhenChiX/Gridwatch/tree/gridwatch-data). Git retains previous public summary commits. The site consumes only the latest one. There is no historical database.
- GitHub Pages serves the [gh-pages branch](https://github.com/ZhenChiX/Gridwatch/tree/gh-pages) root. Data updates do not rebuild the frontend. For UI changes run `npm ci`, `npm run check` and `npm run test:browser`. Publish the contents of `dist/` plus `.nojekyll` to that branch. Keep the source and data branches separate.
- For a delayed feed, check the last successful run and latest file timestamp. If the source is unavailable, check the provider and schema before rerunning. Do not replace current reports with an archived sample. To stop polling, disable the workflow under Actions. Scheduled jobs in inactive public repositories may be disabled after 60 days.
- To check the collector locally run `node scripts/collect.js`. Each upstream request has a 15-second timeout. There is no immediate retry loop. Error results are retried on the next scheduled run. For a persistent rate-limit response, pause collection and review provider requirements before resuming.
