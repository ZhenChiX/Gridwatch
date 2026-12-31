# Release notes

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
