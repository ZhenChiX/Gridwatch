# Seattle City Light infrastructure explorer

[Street detail](https://zhenchix.github.io/Gridwatch/?map=infrastructure) · [City overview](https://zhenchix.github.io/Gridwatch/?map=infrastructure&scale=city) · [18-page field guide](../public/Gridwatch-Infrastructure-GIS.pdf) · [Source notice](../public/SCL-NOTICE.txt)

## Three-minute walkthrough

1. Start in Ballard. Solid purple segments are overhead. Dashed blue segments are underground. Select **Overhead** in the legend to hide that category. The layer heading now shows the filtered count and the original number of returned features. Category counts always show the full response. On a phone, open **Layers & counts**.
2. Pick a pole. Inspect approximate height, streetlight indicator, retrieval time and source. Enable **Streetlight repairs** separately. Compare the number of tickets to the number of poles with lights. A single pole can have multiple tickets and the map does not assign tickets to the nearest pole.
3. Choose **City overview**, then switch **District shading** from overhead share to tree canopy. Select a district to read both values. Turn off **Community projects** if a project covers the district you want. Turn off district shading to isolate the service outline and project footprints.
4. Open **Review lab**. Hold the ambiguous F01 field note. The approved D02 drawing identifies fictional pole P3 and its height in feet. Accept the height only, restore R01, then export the JSON log. Verify the old and new values, evidence, UTC times and unchanged geometry. The lab stays in memory until you leave or reload. It is a training example, with no utility connection or approval authority.
5. Open **GIS tools** for source items, REST endpoints, the reference web map and a desktop exercise. The district comparison in **Area study** also links to the map with the selected metric.

## What Gridwatch reads

The six links below open publisher items. The [layer catalog](../src/layerCatalog.ts) pairs each item with its public FeatureServer layer, queried fields and symbols. See pages 4–11 of the field guide for source checks. A dated map can differ from the current publisher response.

| ArcGIS Online item | How to read it | Limits |
| --- | --- | --- |
| [Lines](https://www.arcgis.com/home/item.html?id=652e1d3862324dffab8ef896180cf547) | CONDUCTORTYPE1 splits OH and UG segments | Several wires may be represented together. Rights-of-way coverage limits underground interpretation. |
| [Poles](https://www.arcgis.com/home/item.html?id=77ca711f2fb448b48ff8b914d6499ead) | HAS_STREETLIGHT and approximate HEIGHT in feet | Unknown heights stay unknown. No construction date is inferred. |
| [Underground structures](https://www.arcgis.com/home/item.html?id=dfec1a06dd9d4e8997816fd93d52f41d) | FACILITY_TYPE distinguishes handholes, vaults, pads and other symbols | General locations in rights of way. Depth and contents are unknown. |
| [Streetlight repairs](https://www.arcgis.com/home/item.html?id=2805bcbb61e04a5786c7f46b59ce58ab) | TROUBLE_TICKET_COLOR groups reports by repair category | Optional ticket overlay. These records cannot count distribution outages. |
| [Service area](https://www.arcgis.com/home/item.html?id=10cf67329cf641919d31ab1ca9bcc60a) | Generalized City Light outline | Confirm service at a specific address with the utility. The outage viewer still has its own dated regional layer. |
| [Community projects](https://www.arcgis.com/home/item.html?id=42fa1ffc44b44bf68c67033ed36ebfb3) | STATUS and NAME describe project polygons | A phase or footprint cannot establish when a specific asset entered service. |

The district view uses seven historical 2016 council districts, [2021 canopy](https://www.arcgis.com/home/item.html?id=a3601075d98f431dae346c57342d1d39) and a December 2026 count of overhead and underground segments. Overhead share is OH divided by OH plus UG. A segment touching two districts can be counted twice across districts. Canopy measures land cover. It cannot measure wire clearance. See [calculation and provenance](RESEARCH.md#computation-and-limits).

**Why there is no vulnerability score.** The separate pole export inspected for the field guide had just one populated installation date among 112,367 rows. Of 170 trimming features, 154 lacked a status and the newest update among coded records was in December 2023. Gridwatch omits both as current indicators. Approximate outage labels cannot locate failed equipment. A condition study would require dated inspection evidence, consistent geography, comparable outage histories and customer denominators. Use official channels for safety and service information. Never use this map to dig, switch equipment or dispatch a crew.

## Request and failure behavior

- The infrastructure page queries Seattle's public ArcGIS services directly in the browser. At zoom 16.5 and above, enabled street layers request only features intersecting the viewport in WGS84. A feature crossing an edge counts once in that request. The service receives the map extent. City view requests two generalized polygon layers across their published extents. District shading ships with the app.
- Requests wait 400 ms after a change. Moving again cancels obsolete street requests. **Reload** requests enabled layers again. **Retry** targets one unavailable layer. A category filter runs locally. There is no timer for these six layers. A retrieval time in Pacific time tells when this browser received a response. Check the item and layer metadata for publisher edit dates.
- Each layer has a 15-second timeout. Failed requests, unexpected schemas, invalid coordinates and incomplete responses do not produce totals. A transfer-limit flag or 1,500 returned records withholds the layer even if the count happens to equal the cap exactly. Zoom in on the street map. A legitimate empty response shows zero. Unknown category codes stay visible as unclassified.
- [Outage collection and expiry](UPDATES.md) run separately. Opening infrastructure from an archived example still requests current public layers. Returning to the outage map preserves archive mode. Export any in-memory reviews before navigating away.

## Which tool fits the work?

| Task | Recommended workflow | Evidence to keep |
| --- | --- | --- |
| Public layer discovery and sharing | **ArcGIS Online**. Inspect [City Light’s web map](https://www.arcgis.com/home/item.html?id=6d40ecc60eb746dd869375145188bc7c), check ownership and sharing, configure scale visibility, symbols and pop-ups in Map Viewer. Save a permitted copy under an account with content privileges. Test in a signed-out session before sharing. | Web map item ID, source IDs, scale ranges and dated screenshot |
| Geometry, attributes and map production | **ArcGIS Pro**. Add the REST layers by path. Check the native coordinate system and transformation before measuring. For the exercise, create synthetic feature classes in a private file geodatabase. Apply coded domains, check keys, snapping and topology, compare a drawing against the baseline and export a layout. Use Pro for CAD alignment and map series. | Private practice geodatabase, validation report, revision log and before/after sheets |
| Browser demonstration | **Gridwatch**. Compare map symbols and counts, investigate source limits and rehearse an evidence-based correction. | Exported practice log and a reproducible walkthrough |

Pages 12–16 of the guide give the hands-on steps. This release uses public read-only services. It creates no hosted ArcGIS item, desktop project or utility edit. A real utility workflow depends on its own permissions and review procedures.
