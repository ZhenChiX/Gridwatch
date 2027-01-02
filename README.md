# Gridwatch

**[Open the live map](https://zhenchix.github.io/Gridwatch/)** · [Update guide](docs/UPDATES.md) · [Archived example](https://zhenchix.github.io/Gridwatch/?view=archive)

Explore reported outages around Puget Sound. Select utilities, compare nearby places, switch between estimated customers and report counts in Analytics, and export selected data. An independent collector runs on a 15-minute target schedule. The page checks the shared summary every five minutes while visible. The timestamp shows collection time. Scheduling and provider delays can affect freshness. For current safety or restoration instructions, use official utility maps.

![Gridwatch desktop view showing collection time, refresh schedule and utility totals](docs/gridwatch.png)

[Utility research and methods](docs/RESEARCH.md) · [Technology and architecture](docs/TECH_STACK.md) · [Data sources and limitations](docs/DATA.md) · [Milestones](docs/ROADMAP.md) · [Release notes](CHANGELOG.md)

## History and replay · v0.5.0

Choose **History** on the [map](https://zhenchix.github.io/Gridwatch/) to step through saved checks or pick a Pacific date. Select a place to inspect nearby reports without leaving the map. In [Analytics](https://zhenchix.github.io/Gridwatch/#analytics), compare regional estimates, filter for sharp changes or missing coverage, then open a row on the map or export a CSV.

[History, calculations and storage](docs/HISTORY.md) · [Worker endpoints](docs/WORKER.md) · [Live monitoring](https://zhenchix.github.io/Gridwatch/#status)

## Cloudflare handoff · v0.4.7

[Worker health](https://gridwatch-data.techdemo.workers.dev/api/v1/health) · [Recent snapshots](https://gridwatch-data.techdemo.workers.dev/api/v1/history) · [Operator guide](docs/WORKER.md)

The Worker collects outage and wind data every 15 minutes when scheduled. D1 saves grouped snapshots. The public map reads the latest summary and up to a day of recent checks. The old GitHub refresh workflow is paused.

## System status · v0.4.6

[Open status](https://zhenchix.github.io/Gridwatch/#status) to check the last collection, provider response times and gaps in the last 24 hours. Export flagged checks or run `npm run monitor` for a single independent freshness check. [Incident report and monitoring guide](docs/MONITORING.md)

## Neighborhood brief · v0.4.5

[Open a current brief](https://zhenchix.github.io/Gridwatch/#brief/Seattle/1) or [try the dated Pinehurst example](https://zhenchix.github.io/Gridwatch/?view=archive#brief/Pinehurst/1). Choose a place, check which utilities reported, and copy a plain-language summary or print a one-page handout. The radius selects approximate **place labels**. Individual outages can be outside it. The brief always includes all reporting feeds. [Walkthrough and checks](docs/NEIGHBORHOOD-BRIEF.md)

## Full-page views

Open [Analytics](https://zhenchix.github.io/Gridwatch/#analytics), [Area study](https://zhenchix.github.io/Gridwatch/#area-study), [Districts](https://zhenchix.github.io/Gridwatch/#districts) or [GIS review](https://zhenchix.github.io/Gridwatch/#gis-review) directly. The infrastructure map has its own [GIS tools](https://zhenchix.github.io/Gridwatch/?map=infrastructure#gis-tools) and [Review lab](https://zhenchix.github.io/Gridwatch/?map=infrastructure#review-lab) pages. **Back to map** restores the open map and its current selections. A shared URL opens the section with default selections. Export review flags before leaving GIS review.

[Try Analytics with fixed sample data](https://zhenchix.github.io/Gridwatch/?view=archive#analytics)

![Archive analytics showing the utility split, reported causes and top nearby places](docs/analytics.png)

## Where does a number come from?

Hover over an **ⓘ** or focus it with Tab for a short explanation. Click, tap or press Enter to open **Source & method**. Try [Distribution lines](https://zhenchix.github.io/Gridwatch/?map=infrastructure) for a layer retrieval time and the publisher’s last data edit, or [Seattle City Light in the archive](https://zhenchix.github.io/Gridwatch/?view=archive) for a collection time and incident edit. On phones, open **Layers & counts** or **Overview** first. [Timestamp definitions](docs/UPDATES.md#source-panels)

## Explore v0.4

Open the **[Seattle infrastructure map](https://zhenchix.github.io/Gridwatch/?map=infrastructure)**. Filter overhead and underground line segments, poles and underground structures, then add streetlight repair tickets. Switch to **[City overview](https://zhenchix.github.io/Gridwatch/?map=infrastructure&scale=city)** for project footprints, service limits and district comparisons. Infrastructure layers come directly from ArcGIS when requested, independently of outage updates.

Try **Review lab** to hold a fictional field note, accept a documented correction, roll it back and export the audit trail. **GIS tools** includes the layer directory and an [18-page field guide](public/Gridwatch-Infrastructure-GIS.pdf). The [walkthrough](docs/INFRASTRUCTURE.md) covers data limitations and where ArcGIS Online or ArcGIS Pro is useful.

## Explore outages and area comparisons

1. Open the [archive](https://zhenchix.github.io/Gridwatch/?view=archive) and choose **Area study**. Compare places by repeated checks, peak estimated customers or the latest observation. Filter by reported cause. The paired samples are a week apart. Live mode uses up to 24 hours of available observations.
2. Select **Districts** for Seattle's historical canopy cover and overhead share of mapped line segments. These describe district context. They cannot establish construction date, physical condition or the cause of an outage. [Seattle City Light notice](public/SCL-NOTICE.txt).
3. Try **GIS review**. Flag a place and download the matching GeoJSON before leaving the tab. The file uses approximate place points in longitude, latitude order. No edits go to a utility.

![Area study with two dated checks and nearby weather](docs/area-study.png)

## Run locally

Use Node.js 24.5+ and npm. No API keys, database, or account required.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To test the static build, run `npm run check` and then `npm run preview`. Any static web host can serve the contents of `dist/` over HTTP. Relative asset paths support a project subdirectory such as `/Gridwatch/`. The basemap loads from Esri and the latest file comes from the Cloudflare Worker. See [operations](docs/UPDATES.md) for branch roles and troubleshooting.

## Try the archived example

Open [the fixed December 23 example](https://zhenchix.github.io/Gridwatch/?view=archive) to reproduce these counts.

1. Select Seattle City Light alone. The summary should show 358 reports and an estimated 1,286 affected customers.
2. Choose a nearby place to see its utility and cause breakdown. Zoom in to separate markers. Circles show affected counts summed across the grouped places.
3. Search for a location with **/** or open **Layers** to compare historical utility footprints. Search changes the map view. Utility checkboxes change the totals.
4. Open **Analytics** to export the selected utility, place and cause groups as CSV.

| Source | Reports | Estimated affected |
| --- | ---: | ---: |
| Seattle City Light | 358 | 1,286 |
| Snohomish County PUD | 40 | 158 |
| Tacoma Power | 55 | 194 |
| **Combined** | **453** | **1,638** |

The markers represent **51 nearby place labels**. They are approximate and cannot establish whether a particular address lost power. PSE is linked separately and excluded from counts. An empty area does not establish that power was on.

## Verify a change

- `npm test` runs the data, spatial, history, layer quality, review and export tests without a browser.
- `npm run check` runs those tests, TypeScript checks and the production build.
- `npm run test:browser` starts a temporary preview of the built files under a subpath. It checks desktop and mobile workflows, captures screenshots in `artifacts/` and exits. It requires Chromium, port 4178 and internet access for map tiles. Set `CHROMIUM_PATH` if Chromium is outside `/usr/bin/chromium`.

## License

[MIT](LICENSE) covers the project code. Third-party data, fonts and map imagery retain their own terms. Review [source notes](docs/DATA.md) before further distribution.
