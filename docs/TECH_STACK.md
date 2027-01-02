# Technology and architecture · v0.4.7

## Decisions

| Component | Current choice | Why it fits this release |
| --- | --- | --- |
| UI | React 19, TypeScript 5.9 with strict checks | Utility selection drives the same rows on the map, list, totals and export. |
| Mapping | Leaflet 1.9, GeoJSON, Esri World Topographic tiles | Simple point grouping and a four-feature polygon overlay work without an authenticated map service. |
| Styling | CSS, Inter, Lucide React | Responsive panels and locally bundled fonts and icons. |
| Data | A shared latest JSON file, a bundled archive and a local place index | Current reports and the reproducible example stay separate. |
| Build | Vite 8, npm lockfile, Node.js 24.5+ | Static assets with relative paths. Cloudflare Workers runs the scheduled collector. |
| QA | Node test runner and Playwright Core with Chromium | Reconcile counts and verify the built site under a nested base path. |

Gridwatch consumes data originally published through ArcGIS REST and vector tiles. Leaflet renders the map. The ArcGIS Maps SDK and ArcGIS Pro are optional future integration points. The [shared collector](UPDATES.md) runs on Cloudflare and saves observations in D1. No application server or database runs on GitHub Pages.

## Data flow

```mermaid
flowchart LR
  U[Three utility sources] --> J[Cloudflare Worker Cron]
  W[NOAA station observations] --> J
  J --> DB[D1 summary and snapshots]
  DB --> L[Worker read API]
  L --> C
  A[Local normalized capture] -->|optional offline aggregation| B[Grouped snapshot]
  B --> C[Validate and filter in React]
  C --> D[Map and nearby places]
  C --> E[Analytics by utility, cause and place]
  C --> F[CSV export]
  P[Seattle ArcGIS feature services] --> Q[Validate layers by scale and extent]
  Q --> M[Infrastructure explorer]
  I --> M
  G[Territory GeoJSON] -->|on demand| D
  H[Esri tiles] --> D
  I[Historical canopy and line summaries] --> S[Area study and districts]
  C --> S
  C --> R[Review flags and GeoJSON]
```

The browser validates each current file or the bundled example. It merges selected rows by place for the sidebar, groups close screen points for display and always calculates totals from the underlying selected rows. Markers are anchored at the most affected place in each group. A grouped marker can move when the user filters utilities. The Analytics page retains the utility and cause dimensions for export.

The basemap requires an internet connection and sends tile requests for the visible extent to Esri. Place searches and CSV generation stay in the browser. The browser needs no application account and stores the latest result in memory. The shared collector contacts the utilities independently of page views.

## Source guide

| File | Responsibility |
| --- | --- |
| `src/SourceInfo.tsx`, `src/sourceNotes.ts` | Shared hover and keyboard summaries, source panels and on-demand publisher metadata. See [time definitions](UPDATES.md#source-panels). |
| `src/Infrastructure.tsx`, `src/layerCatalog.ts` | Scale switching, bounded ArcGIS reads, validation, legends, feature pop-ups and district shading |
| `src/ToolsPage.tsx`, `src/reviewLab.ts` | ArcGIS handoff, synthetic correction exercise and audit export |
| `src/main.tsx` | Selection, sidebar, source notes and navigation |
| `src/Workspace.tsx`, `src/workspace.css` | Full-page layout, hash navigation, map return and responsive source drawers |
| `src/brief.ts`, `src/NeighborhoodBrief.tsx` | [Neighborhood brief](NEIGHBORHOOD-BRIEF.md), distance calculations, subtotals, copy and print |
| `src/Analytics.tsx` | Filtered counts, comparisons and CSV export |
| `scripts/collect.js`, `src/collector.ts` | Scheduled ArcGIS and vector tile reads, deduplication and aggregation |
| `src/monitor.ts`, `src/SystemStatus.tsx`, `scripts/monitor.js` | [Status timeline, flags and standalone freshness probe](MONITORING.md) |
| `src/live.ts`, `src/delivery.ts`, `src/failure.ts`, `src/useReports.ts` | File validation, polling, expiry and archive selection |
| `src/OutageMap.tsx` | Leaflet lifecycle, zoom grouping, layers, search and popups |
| `src/model.ts` | Data contract, checks, totals, severity breaks and CSV serialization |
| `src/places.ts` | Local place names, coordinates and approximate nearest-place function |
| `src/snapshot.json` | Approved shape for the fixed example, including capture timestamps |
| `public/territories.geojson` | Archived Washington service territory outlines |
| `scripts/snapshot.js` | Optional adapter for a local normalized capture |
| `tests/model.test.js`, `tests/live.test.js`, `scripts/browser.js` | Offline regression checks and browser smoke test |

## Moving from files to a service

- `src/history.ts` normalizes the file and fixed examples to an ordered list of observations. An observation contains a UTC millisecond timestamp, reporting utility keys, rows and optional station readings represented by a possibly empty array. The current file adds optional wind and a flat history of up to 95 older collections. The current collection stays at the root for v0.2 compatibility. Git keeps prior public commits even after observations leave the rolling window.
- `src/weather.ts` validates station identifiers, coordinates, speeds and times. A missing weather response cannot suppress good outage data. Fixed sample weather was backfilled by observation time and may have arrived after the original collection.
- `src/study.ts` consumes observations without network or storage dependencies. It applies coverage and cause rules, joins label points to historical districts and creates GIS review exports. `src/AreaTools.tsx` renders these results. `tests/study.test.js` covers comparison, weather, spatial matching, retention and export.
- A future adapter can replace the file fetch in `src/delivery.ts` with a versioned API, validate the response and pass the same observation list to the views. Preserve ordering, UTC units, the unavailable versus zero distinction, place index version and layer dates. Never mix archived and live observations.
- Static layers are rebuilt by `scripts/canopy.js` and `scripts/district-lines.js`. See the [method and Seattle notice](RESEARCH.md#computation-and-limits) before redistributing. The mini-map displays projected district rings in SVG with the same selection available through buttons.

## Page navigation

The map query parameters still select the outage or infrastructure map and archive mode. Hashes identify the active section on each map. Opening a workspace from the map adds a single history entry. Moving between sections updates that entry so browser Back returns to the map. The Back to map control also works for a direct link with no prior map entry. No hosting rewrites are required.

Leaflet stays mounted and sized while the map is hidden and inert. This retains map position, utility selections and layer settings within the tab. Links do not serialize these settings or review flags. Source and coverage details use native dialogs aligned to the right edge on desktop and the full screen on narrow phones. They return focus to the prior control on dismissal.

## Hosting

Build with `npm ci && npm run check`. Publish only the contents of `dist/`. Static hosts must serve the JavaScript modules and GeoJSON over HTTP. The [infrastructure map](INFRASTRUCTURE.md) requires HTTPS connections to services.arcgis.com for the six public layers. The current outage view needs cross-origin access to raw.githubusercontent.com. No server endpoints are needed on the hosting origin. If a host uses a restrictive content security policy, allow tile images from `https://server.arcgisonline.com`. Keep raw captures outside the published directory. Roll back by redeploying a previously validated build.
