# Gridwatch

**Greater Seattle power outages · v0.1.0 · Static GIS demo**

Explore how outage reports were distributed around Puget Sound at **11:43 a.m. Pacific on December 23, 2026**. Choose utilities, compare reported causes, and download the filtered summary. This independent project uses an archived snapshot. Use your utility’s official map for current conditions.

![Gridwatch desktop view with the December snapshot and selected utility totals](docs/gridwatch.png)

[Technology and architecture](docs/TECH_STACK.md) · [Data sources and limitations](docs/DATA.md) · [Milestones](docs/ROADMAP.md) · [Release notes](CHANGELOG.md)

## Run locally

Use Node.js 24.5+ and npm. No API keys, database, or account required.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To test the static build, run `npm run check` and then `npm run preview`. Any static web host can serve the contents of `dist/` over HTTP. Relative asset paths support a project subdirectory such as `/Gridwatch/`. The basemap loads from Esri over the network.

## Explore the map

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

- `npm test` runs six data and export tests without a browser.
- `npm run check` runs those tests, TypeScript checks and the production build.
- `npm run test:browser` starts a temporary preview of the built files under a subpath. It checks desktop and mobile workflows, captures screenshots in `artifacts/` and exits. It requires Chromium, port 4178 and internet access for map tiles. Set `CHROMIUM_PATH` if Chromium is outside `/usr/bin/chromium`.

## License

[MIT](LICENSE) covers the project code. Third-party data, fonts and map imagery retain their own terms. Review [source notes](docs/DATA.md) before further distribution.
