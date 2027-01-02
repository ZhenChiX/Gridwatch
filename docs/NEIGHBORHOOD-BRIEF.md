# Neighborhood brief

[Current Seattle brief](https://zhenchix.github.io/Gridwatch/#brief/Seattle/1) · [Reproduce the Pinehurst example](https://zhenchix.github.io/Gridwatch/?view=archive#brief/Pinehurst/1)

## A request from a community group

“Can we give neighbors a dated update for the area around our meeting point, with a way to check their own utility?” Use this independent summary for general awareness. Confirm service, restoration or safety information with the appropriate authorities.

1. Search a place or select a marker or nearby-place row. Choose a label radius in the map inspector, then **Full brief**. Or use **Neighborhood brief** in the sidebar. On phones the sidebar opens from **Overview**.
2. Pick a named center and a one, two or three mile radius. Match the numbers in the diagram to the table. The center is number 1. The diagram faces north. Blue indicates reports assigned to that label.
3. Check the timestamp, available feeds and affected estimate. **All reporting feeds count**, even if someone filtered the parent map. A link preserves a location and radius. Replay offers copy and print for the selected check.
4. **Copy brief** keeps that check as text for a message. **Copy link** opens the same center and radius with the latest available counts, or the fixed example in archive mode. If clipboard access fails, select the supplied text. **Print / PDF** produces a copy with the collection date, coverage and utility URLs. Check the print preview and keep the limitations with the figures.

## What the circle means

The public summary contains grouped place labels. It cannot support address searches or a true incident buffer. The collector allocates each report to its nearest entry in the [place list](../src/places.ts) after deduplicating by ID within a provider. See [source units and grouping](DATA.md). The brief uses the haversine distance from the center to each label in WGS84, with an Earth radius of 3,958.76 miles. It uses the full precision distance for inclusive selection, then rounds for display. Direction uses the initial bearing. No incident locations, customer addresses or browser location permissions are needed.

Sum each selected provider, place and cause group once. “Estimated affected” is the sum of provider impact values. Seattle’s people count is a proxy. Totals do not identify unique households, customer status, line condition or dispatch priority. An outage can be grouped across the edge of the circle. Two overlapping briefs can include the same reports. Never add them together.

## Acceptance check

Use the December 23, 2026 archive, 11:43 AM Pacific. A one-mile search around Pinehurst yields the following breakdown.

| Place label | Reports | Estimated affected |
| --- | ---: | ---: |
| Pinehurst | 10 | 310 |
| Northgate | 14 | 69 |
| Haller Lake | 15 | 70 |
| **Total** | **39** | **449** |

At three miles the same check includes ten place labels, 172 reports and 991 estimated affected. The change comes from the search area. Time did not advance. Reconcile the provider subtotal and the place subtotal before sharing. All three reporting utilities were available at capture. PSE stays link-only.

If a feed fails, the brief excludes it and marks partial coverage. No feeds or an expired collection suppress totals. A valid feed with no matching rows can contribute zero. Browser copies include a status and observation time. Saved paper and text cannot update. Read [collection rules](UPDATES.md) before comparing checks.

## Official reporting links

The brief links to [Seattle City Light](https://seattle.gov/city-light/outages), [Snohomish County PUD](https://reportoutage.snopud.com/reportoutage/searchaddress), [Tacoma Power](https://www.mytpu.org/outages-safety/power-outages/) and [Puget Sound Energy](https://www.pse.com/outage). Use the utility on your bill. City Light and SnoPUD warn people to stay away from downed lines. Call 911 for immediate danger. Gridwatch does not accept or forward outage reports.

The [unit tests](../tests/brief.test.js) check all 86 labels across the three radii, both subtotals, orientation, malformed links, missing feeds and expiry. [Browser checks](../scripts/browser.js) cover map entry, both copy actions and the unavailable state. The print layout was checked at Letter size for the Pinehurst one-mile and three-mile samples.
