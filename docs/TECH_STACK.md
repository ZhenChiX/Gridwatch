# Technology and architecture · v0.2.0

## Decisions

| Component | Current choice | Why it fits this release |
| --- | --- | --- |
| UI | React 19, TypeScript 5.9 with strict checks | Utility selection drives the same rows on the map, list, totals and export. |
| Mapping | Leaflet 1.9, GeoJSON, Esri World Topographic tiles | Simple point grouping and a four-feature polygon overlay work without an authenticated map service. |
| Styling | CSS, Inter, Lucide React | Responsive panels and locally bundled fonts and icons. |
| Data | A shared latest JSON file, a bundled archive and a local place index | Current reports and the reproducible example stay separate. |
| Build | Vite 8, npm lockfile, Node.js 24.5+ | Static assets with relative paths. Node also runs the scheduled collector in GitHub Actions. |
| QA | Node test runner and Playwright Core with Chromium | Reconcile counts and verify the built site under a nested base path. |

Gridwatch consumes data originally published through ArcGIS REST and vector tiles. Leaflet renders the map. The ArcGIS Maps SDK and ArcGIS Pro are optional future integration points. The [shared collector](UPDATES.md) runs in GitHub Actions. No application server or database runs on GitHub Pages.

## Data flow

```mermaid
flowchart LR
  U[Three utility sources] --> J[GitHub Actions collector]
  J --> L[Latest grouped JSON]
  L --> C
  A[Local normalized capture] -->|optional offline aggregation| B[Grouped snapshot]
  B --> C[Validate and filter in React]
  C --> D[Map and nearby places]
  C --> E[Analytics by utility, cause and place]
  C --> F[CSV export]
  G[Territory GeoJSON] -->|on demand| D
  H[Esri tiles] --> D
```

The browser validates each current file or the bundled example. It merges selected rows by place for the sidebar, groups close screen points for display and always calculates totals from the underlying selected rows. Markers are anchored at the most affected place in each group. A grouped marker can move when the user filters utilities. The Analytics dialog retains the utility and cause dimensions for export.

The basemap requires an internet connection and sends tile requests for the visible extent to Esri. Place searches and CSV generation stay in the browser. The browser needs no application account and stores the latest result in memory. The shared collector contacts the utilities independently of page views.

## Source guide

| File | Responsibility |
| --- | --- |
| `src/main.tsx` | Selection, sidebar, source notes and navigation |
| `src/Analytics.tsx` | Filtered counts, comparisons and CSV export |
| `scripts/collect.js`, `src/collector.ts` | Scheduled ArcGIS and vector tile reads, deduplication and aggregation |
| `src/live.ts`, `src/useReports.ts` | File validation, polling, expiry and archive selection |
| `src/OutageMap.tsx` | Leaflet lifecycle, zoom grouping, layers, search and popups |
| `src/model.ts` | Data contract, checks, totals, severity breaks and CSV serialization |
| `src/places.ts` | Local place names, coordinates and approximate nearest-place function |
| `src/snapshot.json` | Approved shape for the fixed example, including capture timestamps |
| `public/territories.geojson` | Archived Washington service territory outlines |
| `scripts/snapshot.js` | Optional adapter for a local normalized capture |
| `tests/model.test.js`, `tests/live.test.js`, `scripts/browser.js` | Offline regression checks and browser smoke test |

## Hosting

Build with `npm ci && npm run check`. Publish only the contents of `dist/`. Static hosts must serve the JavaScript modules and GeoJSON over HTTP. The current view needs cross-origin access to raw.githubusercontent.com. No server endpoints are needed on the hosting origin. If a host uses a restrictive content security policy, allow tile images from `https://server.arcgisonline.com`. Keep raw captures outside the published directory. Roll back by redeploying a previously validated build.
