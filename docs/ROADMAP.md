# Gridwatch roadmap

The first goal is a defensible area comparison and a repeatable map request workflow. A public outage display, an analyst's draft and an accepted asset revision have different requirements. Keep those records separate as the project grows.

## Released

| Version | Result | Evidence |
| --- | --- | --- |
| 0.1 | Static viewer, grouping, utility filters, archived territories and CSV | 453 reports and 1,638 estimated customers in the original example |
| 0.2 | Shared GitHub Actions collector, GitHub Pages, availability and expiry | [Update guide](UPDATES.md) and partial-feed browser test |
| 0.3 | Rolling area study, airport wind, canopy and public line mix, review flags and GeoJSON | [Research and walkthrough](RESEARCH.md), archive comparison, GIS export and mobile checks |
| 0.4 | Infrastructure map with six ArcGIS sources, historical shading, GIS directory and a correction lab | [Walkthrough](INFRASTRUCTURE.md), service checks, mocked failures and rollback tests |
| 0.4.5 | Printable local brief with utility reporting links and a reproducible place selection | [Community request and subtotal checks](NEIGHBORHOOD-BRIEF.md) |
| 0.4.6 | Identify delays, failed requests, recoveries and volume anomalies | [Status log and monitor](MONITORING.md) |
| 0.4.7 | Switch live reads to Cloudflare and store snapshots in D1 | [Worker and history API](WORKER.md) |

## Next five working days

| Day | Deliverable | Done when |
| --- | --- | --- |
| 1 · Source audit | Record actual run gaps, payload size, rate limits, provider permissions, unit definitions and failure states. | A 24-hour log distinguishes scheduled runs, successful observations, missing intervals and valid zeroes. If delays routinely exceed expiry, prioritize a monitored scheduler. |
| 2 · GIS validation | Import the archive GeoJSON into QGIS or ArcGIS Pro. Repeat the district join and compare attribution against original boundaries. | Document coordinate order, boundary differences and unmatched labels. Verify 51 exported places and 1,638 affected with all filters cleared to show all providers. |
| 3 · Practice map request | Prepare a dated map, legend, coverage note, filtered data and a one-page handoff for a fictional internal customer. | Another analyst can reproduce the Pinehurst selection and explain why the map cannot identify a damaged line. |
| 4 · Field correction exercise | Rebuild the browser exercise in ArcGIS Pro with the fictional drawing and field note. Stage the original, proposed change, evidence, reviewer decision and revision. | Rejected edits leave the baseline intact. Accepted edits produce a before/after map, audit record and rollback. No operational assets are edited. |
| 5 · Portfolio QA | Test mobile, keyboard navigation, stale sources, repeated observations and a fully quiet interval. Record a short demo. | A reviewer can go from the map to the area comparison and a GIS file, and identify the limitations without assistance. |

## v0.4.x · Evidence quality

- Verify provider-specific units and reuse terms. Resolve Seattle's customer proxy and SnoPUD tile coverage. Keep PSE link-only pending a permitted source.
- Compare coverage against a maintained service territory layer. Replace the archived reference only after validating dates, coordinate reference systems and terms.
- Request aggregated inspection cohorts, replacement completions, customer denominators and annual interruption statistics by consistent geography. Document rejected and incomplete sources.
- Add automated comparison checks for schema changes, coordinate validity, unusually large payloads and schedule drift.

**Exit test** — Publish a coverage report and reconciliation results. No district has an inferred construction date or condition grade.

## v0.5 · History and map inspection

The API is in place. Remaining work includes selecting a recorded time from the header, returning to live mode, comparing changes in Analytics with coverage and gap checks, and bringing the neighborhood brief into the map inspector. Verify unattended scheduling and recovery before release.

- Preserve the observation contract in [architecture](TECH_STACK.md). Add a versioned endpoint for bounded time ranges with feed status, observation times, source versions and missing intervals.
- Evaluate a monitored scheduler with per-provider budgets, timeout handling, Retry-After support and alerting. Cache public summaries independently of user traffic. Move history out of the latest payload as it grows.
- Add contract tests for multiple pages, failed providers, zero observations, replay and out-of-order delivery. Compare hosting cost and rollback options before deployment.

**Exit test** — The static fixture and an API response produce identical place rows, filters and comparisons. A stale or missing source is visible and a page reload generates no utility calls.

## v0.6 · PostgreSQL and PostGIS

- Separate utility, observation, grouped impact, weather reading, geography version and layer provenance. Store UTC time, add unique keys and spatial indexes, define retention and run a backup restore drill.
- Keep incident identity and asset revisions in separately permissioned tables only with authorized source data. Never identify an incident using a place label alone.
- For authorized review workflows, add role-based controls, decisions, conflict detection, immutable history and rollback. Keep public outputs aggregated.

**Exit test** — Replaying an import creates no duplicate observations. A restored database reproduces the same study for the same date, geography and provider set. Draft edits leave published data unchanged.

## v1.0 · Comparable reliability and condition studies

- Support time selection, outage-free intervals, coverage plots and repeated-event studies using verified interruption identities. Separate planned events, storm days and ordinary operations.
- Add customer-normalized metrics only after validating customers served, interruption counts and duration. Compare against published utility summaries.
- Compare area-level inspection cohorts and completed work only when dated evidence supports it. Control for geography, exposure and observation coverage. Document confounders and uncertainty.

**Exit test** — Reproduce a published area result with source dates, units, exclusions and uncertainty. Missing evidence disables the affected metric.
