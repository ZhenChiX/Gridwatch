# Snapshot and GIS methodology

## Area study and GIS outputs

See the [source audit and measurement guide](RESEARCH.md) for the independent Seattle / UVM canopy layer, grouped City Light line counts, NOAA weather and the two dated archive observations. The original capture figures below apply to the December 23 map. The review export represents one GeoJSON feature per matching place label in WGS 84, with the observation time, source names, cause labels, counts, historical district and canopy where available, and review flag. An unmatched district is null. [City Light notice](../public/SCL-NOTICE.txt).

## Latest observations

Read the [update guide](UPDATES.md) for timing, failures and the live file. Live collection uses the three provider sources below. The 45-minute freshness rule applies to **collection time**. An incident's edit date alone is insufficient to determine whether power has been restored. The snapshot validator and original figures below describe the fixed example only.

## Archive provenance

The earlier Gridwatch prototype collected an example at **2026-12-23 19:43:31 UTC**. The static release preserves grouped counts from this single observation. It contains no provider incident IDs, individual incident locations or estimated restoration times.

| Input | Fields and interpretation |
| --- | --- |
| [Seattle City GIS](https://utility.arcgis.com/usrsvcs/servers/e80eb047c2a14bd38111e3ab195afae0/rest/services/secure/SDOT_ActiveITS_SCLOutage/FeatureServer/0) | ID, latitude, longitude, cause and NUM_PEOPLE. The latter is treated as a proxy for impacted customers. [City Light](https://www.seattle.gov/city-light/outages) excludes some underground networks. |
| [Snohomish County PUD](https://outagemap.snopud.com/) | The prototype read the unclustered incidents layer in a regional vector tile, used the center of IncidentBounds and counted CustomersImpacted once per IncidentId. The map format is undocumented. |
| [Tacoma Power](https://services8.arcgis.com/WmwtIvhWFFy9A5go/arcgis/rest/services/Tacoma_Power_Current_Outages/FeatureServer/2) | Point geometry, OutageID and CustAffected. “Current Outage” is an original category without a specific cause. |
| [Puget Sound Energy](https://www.pse.com/outage) | Link only. [Website terms](https://www.pse.com/pages/terms-of-use) restrict automated extraction. |
| [ORNL ODIN](https://openenergyhub.ornl.gov/explore/assets/odin-real-time-outages-county/) | Excluded. County-level figures were older than the snapshot and could overlap individual utilities. |
| [Washington UTC service areas](https://www.arcgis.com/home/item.html?id=33b52fe491e349f096df494bcb73c328) | Historical display layer only. End of life February 26, 2024. FIDs 11, 22, 38 and 62, EPSG:4326, simplified to 0.0008 degrees with five decimal places. Boundaries do not determine outage attribution. |
| [Esri World Topographic Map](https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer) | Background imagery and labels fetched at view time. The basemap date may differ from the capture. |

## How to interpret the numbers

1. The capture used the newest incident edit for Seattle and SnoPUD and the layer edit for Tacoma. The sample validator accepts source edits from one hour before to five minutes after capture. A quiet utility can appear stale, and a recent edit cannot establish completeness.
2. Each provider's incident identifiers were deduplicated separately. Counts estimate affected customers as reported by the providers. They are not verified unique households, county-wide totals or official reliability metrics.
3. Each incident was assigned to the closest entry in a curated local list using squared latitude difference plus squared longitude difference scaled by 0.68 before squaring. This approximates local distances. A nearby place can fall across a city or service boundary. Use these labels for navigation only.
4. A row is one utility, place and reported cause. The 69 summary rows represent 453 reports across 51 place labels. Reports and estimated affected customers are separate measures. Summing the cause groups preserves both totals.
5. Click a utility link for official updates. Do not use this example for address-level decisions, emergency response or infrastructure condition assessments.

## Reproducing the static build

The grouped file is checked in. No original feed is needed to build or run the demo. To create a candidate summary from a separately obtained, authorized capture with the earlier prototype’s format, run from the project root:

```sh
node scripts/snapshot.js data/raw/capture.json > data/candidate.json
```

The input must contain a numeric `checked` time in milliseconds and `feeds.scl`, `feeds.sno`, `feeds.tpu`. Each feed needs `state: "recent"`, numeric `modified` time and a `rows` array with `id`, `lat`, `lng`, integer `n` and optional `cause`. The adapter keeps the first row per source ID and rejects incomplete feeds. Inspect a candidate's timestamps, totals, locations, cause values and usage terms before replacing the example. Update date labels, export filename, test fixtures and documentation together. The original raw capture is excluded from source control.
