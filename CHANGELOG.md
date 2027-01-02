# Release notes

## 0.5.0 · 2027-01-02

- [Replay saved checks](docs/HISTORY.md) from a Pacific date or the recent window. Hold the selected time while live polling continues.
- Filter regional increases, decreases, sharp changes and missing coverage. Export the matching checks or map one observation.
- Inspect places and change the radius directly on the map. Keep the printable brief and live monitoring in separate views.
- Reuse the deployed D1 API. No database migration, secret changes or schedule changes are required for the v0.4.7 production installation.

## 0.4.7 · 2027-01-02

- Point the map and freshness probe at the shared Cloudflare Worker. Keep GitHub Pages for static delivery.
- Save grouped observations in D1 and serve [history, health and individual snapshots](docs/WORKER.md). Support a protected manual check with the same cooldown as Cron.
- Keep the GitHub collector available for manual rollback. Never run both collectors together.

## 0.4.6 · 2027-01-01

- Separate delivery failures, late collections and unavailable providers. Preserve the 45-minute expiry rule. Allow a manual recheck of the shared file.
- Record provider timings, sanitized diagnostics and rate-limit cooldowns. Skip clustered collections. Publish all-provider failures before flagging the workflow.
- Add a [status page](https://zhenchix.github.io/Gridwatch/#status), a rolling 24-hour log, CSV export and a standalone freshness check. [Operational notes](docs/MONITORING.md)

## 0.4.5 · 2027-01-01

- Added a neighborhood brief with a north-up locator, a matching table and utility subtotals. Open one from a place popup or the analytics workspace.
- Added dated text copies, shareable selections, printable summaries and direct links to the four utilities.
- Checked each center and radius against both sets of subtotals. Missing, expired and empty feeds retain distinct meanings.

## 0.4.2 · 2026-12-31

- Gave analytics and infrastructure tools full-page views with direct links, persistent section navigation and a return to the existing map.
- Reorganized the same measurements into responsive summaries and charts. Added a visual breakdown of the selected utility totals.
- Moved coverage and source notes to right-side drawers that expand on phones. Kept the GIS review controls accessible while scrolling.
- Extended browser checks for navigation, archive links, source details and retained map state.

## 0.4.1 · 2026-12-31

- Added hover and keyboard summaries plus accessible source panels to outage, infrastructure and analysis views. Each panel provides data links, processing steps, dates and interpretation limits.
- Separated ArcGIS publisher edits, browser retrievals, utility collection times, weather observations and study dates. Standardized the district line count display on Pacific time.
- Added regression checks for missing publisher metadata, archive and stale feeds, keyboard navigation, nested dialogs and phone layouts.

## 0.4.0 · 2026-12-31

- Added the Seattle City Light infrastructure map with six public ArcGIS layers, category filters, neighborhood navigation and per-layer retrieval times.
- Connected district overhead and canopy comparisons to an interactive city map. Suppressed counts for incomplete or invalid responses.
- Added a fictional evidence review, rollback and JSON log, plus ArcGIS Online and Pro workflows and the infrastructure field guide.
- Extended automated and mobile checks for layer failures, filtering, navigation, corrections and exports.

## 0.3.0 · 2026-12-31

- Added an area comparison with coverage checks, time gaps, reported causes and nearby NOAA wind observations. The shared file retains up to 96 checks over 24 hours. The archive uses two fixed checks.
- Added a district comparison of historical Seattle canopy and generalized overhead and underground segment counts.
- Added GIS review flags and filtered GeoJSON downloads for approximate places.
- Documented public utility evidence, field-to-GIS review, limits, tests and the revised roadmap.

## 0.2.0 · 2026-12-31

- Added GitHub Pages hosting and a shared GitHub Actions collector with a 15-minute target interval.
- Added five-minute visible-tab checks, provider status, Pacific timestamps and a 45-minute expiry.
- Expanded Analytics with utility, cause and place comparisons by report or customer count.
- Retained the December 23 example in a separate archive view.

## 0.1.0 · 2026-12-31

First GitHub release of the static Greater Seattle outage viewer.

- Rebuilt the prototype in React and TypeScript with Leaflet and Vite.
- Aggregated the December 23 snapshot into 69 utility, place and cause groups covering 51 nearby places. Individual outage coordinates and incident identifiers stay out of the release.
- Added a sortable place list, service area overlay, utility filters, cause breakdown, CSV export and mobile overview.
- Added a typed snapshot validator, six automated data tests and a Playwright smoke test.
- Documented source constraints, static hosting and proposed API and PostGIS milestones.

### Limits

This build has no live refresh, incident-level outage polygons, restoration predictions or historical database. It loads external Esri basemap tiles. The utility territories are historical and PSE is link-only.
