# Gridwatch milestones

Each milestone has a testable outcome. The static demo and shared GitHub Actions collector are implemented. Future stack and hosting choices are proposals.

## v0.1.0 · Static regional viewer — complete

- [x] Render one dated, aggregated three-utility snapshot with source notes and official links.
- [x] Filter and inspect nearby places, toggle historical service territories and export selected cause totals.
- [x] Reconcile all utility combinations and exercise the production build on desktop and mobile.
- [x] Build a static directory usable at the root or a project subpath.

**Acceptance** — The included example reconciles to 453 reports and 1,638 estimated affected customers without calling a live outage API.

## v0.2 · Shared live summary — implemented

- [x] Serve the browser application on GitHub Pages with a separate scheduled data branch.
- [x] Display check times, explain refresh intervals and hide expired counts.
- [x] Compare impact, reports and nearby places in Analytics.

## v0.2.x · GIS quality and reproducible updates

- [ ] Verify coverage, field units, update terms and reuse permissions with data publishers. Keep unsupported utilities link-only.
- [ ] Replace the archived boundary layer with a maintained, licensed alternative. Record publication date, source CRS and simplification tolerance.
- [ ] Make capture date, attribution, filters, download names and tests driven by snapshot metadata.
- [ ] Compare a fixed set of place assignments and totals with an ArcGIS Pro or QGIS workflow. Document discrepancies near boundaries.

**Acceptance** — A second authorized snapshot can be validated, substituted and built with a reconciliation report and no application code edits.

## v0.3 · Migrate the shared collector to a hosted API

- [ ] Retain the static React frontend. Evaluate a Node.js/TypeScript API with a separate scheduled collector. Publish a versioned JSON schema for observations, coverage and errors.
- [ ] Set a provider-specific polling budget. Start with a ten-minute interval only where permitted. Honor retry instructions and avoid duplicate upstream requests.
- [ ] Expose last successful checks and stale-source warnings. Never substitute a zero count for an unavailable source.
- [ ] Add contract tests for schema changes, partial pages, retries and one-provider failures.

**Acceptance** — Browsers share a cached result. An unavailable utility is clearly indicated while unaffected sources remain usable. Repeated page loads do not trigger additional upstream requests.

## v0.4 · Managed PostgreSQL and PostGIS

- [ ] Separate utility, capture, incident revision and geometry tables. Scope identifiers to the utility and account for reused IDs.
- [ ] Store observation and source timestamps in UTC. Add spatial and temporal indexes, versioned migrations and idempotent ingestion.
- [ ] Set access controls, retention limits and backup policies. Run a restore drill before retaining history.
- [ ] Compare managed hosting options for a static frontend, scheduler, API and PostGIS. Document a monthly budget, region, monitoring and rollback plan before committing to a provider.

**Acceptance** — Replaying an import creates no duplicate observations. A restored database reproduces the same historical summary and spatial query.

## v1.0 · Historical dashboard and operations

- [ ] Add a dated time slider, restoration curves and comparisons by utility. Distinguish missing intervals from verified zeroes.
- [ ] Measure update delays and failed collections. Document field definitions and publish coverage caveats.
- [ ] Test keyboard and screen-reader navigation, mobile layouts, peak traffic, data rights and incident response.

**Acceptance** — A reviewer can reproduce a storm replay from retained observations and identify gaps. Publish only metrics supported by the available data and customer denominators.
