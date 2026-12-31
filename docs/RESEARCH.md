# What a utility GIS team can learn from an outage map

Public evidence reviewed December 31, 2026. Gridwatch is independent. The utility accounts below document particular dates and programs. They do not establish the current configuration of an internal system.

## Start with the work

Seattle City Light's [Network GIS Assistant I posting, 2026-01640](https://www.governmentjobs.com/careers/seattle/jobs/5589579-0/network-gis-assistant-i) places the job in the GIS Mapping group. The role prepares, maintains and revises data, maps and viewers. The posting names ArcGIS and AutoCAD Map, internal customer support, scheduled updates, production maintenance and accuracy. It describes primarily office work, possible field assignments and a required emergency role usually aligned with regular duties. It does not specify emergency field deployment for every assistant, repair authority or a particular database product.

The following is a **proposed workflow for practice**. Each row identifies the deliverable that another person would need.

| Situation | Work to practice | Handoff and quality check |
| --- | --- | --- |
| Someone asks where effects are concentrated | Clarify time, area, intended audience, responsible utility and whether the measure is reports or customers. | A dated map and filtered table. Reconcile the subtotal with the source and identify omitted areas. |
| Routine layer update | Check schema, timestamps, coordinate system, duplicate IDs and blank values. Compare additions, removals and changes. | Counts before and after, exceptions and a rollback reference. A missing layer must never silently become a zero. |
| Storm response | Prepare a time-stamped situation map for the assigned role. Distinguish observed reports, unconfirmed information and data gaps. | A shift handoff listing sources, last checks, known omissions and open questions. The largest symbol does not establish dispatch priority. |
| A field record conflicts with the map | Preserve the original observation, collection time, positional accuracy and source document. Flag uncertain matches. | Review queue for the responsible data steward. A field observation is evidence for a possible correction. |
| An approved construction change arrives | Reconcile the accepted as-built drawing with the correct asset, revision and related records. Check geometry, attributes and connectivity where authorized. | Independent review, controlled publication and verification in downstream maps. Close the request only after the revision is visible. |

**Why separate records?** A reported outage is a time-dependent event. An inspection describes condition as of a date. A work order records an action. The GIS inventory represents a maintained asset. Updating an estimate, closing an incident or installing a new meter does not in itself change a line's installation date. A sound data model preserves those distinctions.

In a real field assignment, follow the employer's assignment, training and safety procedures. This viewer provides no directions for working around equipment. Practice the handoff with generalized or synthetic records.

## How the three utilities describe their work

### Seattle City Light

- [2010 outage management system announcement](https://powerlines.seattle.gov/2010/11/04/new-outage-management-system-enhances-city-light-storm-response/) describes calls and feeder monitoring, an Oracle-based system, information shared among dispatchers, crews and customer service, and public map updates. This is historical evidence. It does not establish today's database or vendor.
- [2019 windstorm timeline](https://powerlines.seattle.gov/2019/01/09/jan-6-8-windstorm-outage-summary/) documents damage assessment while restoration was in progress. Restoration estimates shifted with field findings. [The January 2026 notification pilot](https://powerlines.seattle.gov/2026/01/21/seattle-city-light-testing-new-unplanned-outage-notifications/) had volume and underground network exclusions. Notification coverage, map coverage and physical service are different questions.
- [2014 test-and-treat program](https://powerlines.seattle.gov/2014/09/15/testing-program-saves-money-extends-life-of-poles/) describes entering visual and core-test observations into software to estimate remaining strength. [2021 program update](https://powerlines.seattle.gov/2021/04/05/despite-pandemic-city-light-meets-2020-pole-replacement-goals/) describes revised strength categories, exchanges with joint owners and over 1,500 pole replacements in 2020. These are program findings. The reports do not give today's condition of a particular pole.
- [2025 vegetation work](https://powerlines.seattle.gov/2025/08/08/how-city-lights-vegetation-management-team-uses-lidar-to-keep-the-grid-safe/) combines airborne LiDAR with ground inspections for transmission vegetation clearance. A tree canopy percentage cannot measure conductor clearance. The [public trimming map](https://www.arcgis.com/home/item.html?id=7f0d3d5bf650478d917e7af4246dbff2) provides a separate planning reference.

### Snohomish County PUD

- [Restoration sequence](https://www.snopud.com/outages-safety/outage-center/how-we-restore-your-power/) distinguishes safety hazards and upstream repairs from smaller downstream work. The [2025 outage map description](https://www.snopud.com/improved-outage-map-to-help-pud-customers-navigate-storm-season/) describes grouping by incident. The [outage center](https://www.snopud.com/outages-safety/outage-center/) explains why restoration estimates can be unavailable. A blank estimate cannot be interpreted as zero minutes.
- [Pole inspections](https://www.snopud.com/community-environment/our-energy-future/reliability/system-improvements/pole-inspections/) gives approximate annual averages of 25,000 inspected and 500 replaced out of 112,000 poles. The linked [work-area map](https://www.snopud.com/wp-content/uploads/2025/12/WorkArea_Inspections.pdf) describes a schedule. It cannot identify failed inspections or establish which replacements came from the same inspection cohort.
- [SnoSMART](https://www.snopud.com/community-environment/our-energy-future/reliability/system-improvements/snosmart/) describes an advanced distribution management system and automation plans. [Connect Up](https://www.snopud.com/community-environment/our-energy-future/projects/connect-up/connect-up-benefits/) describes meter-based outage detection as a phased capability. Neither source confirms full deployment at every location.

### Puget Sound Energy

- [PSE testimony RBB-1T, UE-240004](https://apiproxy.utc.wa.gov/cases/GetDocument?docID=872&year=2024&docketNumber=240004), p. 13, describes using GIS for project alternatives, siting and community impacts. Page 36 includes a project-specific inspection finding. Pages 30–32 list model validation, reliability index validation and outage cause prediction among **emerging** advanced-metering applications. Listing an application does not prove it is operating.
- [Washington UTC final order, January 2025](https://apiproxy.utc.wa.gov/cases/GetDocument?docID=3417&year=2024&docketNumber=240004), paragraphs 159–160, describes PSE's mapping of highly impacted communities and calls for stronger analysis of benefits and burdens. Social vulnerability and physical asset condition require different evidence.
- [WAC 480-100-398](https://app.leg.wa.gov/WAC/default.aspx?cite=480-100-398) describes annual reporting, baselines, methodology changes and geographic concerns for regulated electric utilities. This is useful guidance on comparability. Do not assume identical reporting rules for municipal utilities or PUDs. Gridwatch keeps [PSE](https://www.pse.com/outage) link-only under its [website terms](https://www.pse.com/pages/terms-of-use).

**Industry example, not a local implementation claim.** [Esri network topology validation](https://doc.esri.com/en/arcgis-pro/latest/help/data/utility-network/validate-a-network-topology.html) explains why a map edit can leave the network representation out of date. Rechecking connectivity before analysis is a separate task from visually checking a line. Gridwatch has no network connectivity model.

## Audit of public City Light layers

The following checks used the catalog, REST schemas and grouped queries. Planning maps do not establish present engineering condition.

| Public evidence | What was verified | Appropriate use |
| --- | --- | --- |
| [Lines](https://www.arcgis.com/home/item.html?id=652e1d3862324dffab8ef896180cf547) · [schema](https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/SCL_Lines_1/FeatureServer/0) | Generalized segments with OH and UG codes. Public underground coverage is limited to rights of way. No installation date or condition grade. | Broad segment mix, with the [source notice](../public/SCL-NOTICE.txt). |
| [Poles](https://www.arcgis.com/home/item.html?id=77ca711f2fb448b48ff8b914d6499ead) · [underground structures](https://www.arcgis.com/home/item.html?id=dfec1a06dd9d4e8997816fd93d52f41d) · [viewer](https://experience.arcgis.com/experience/b0bfdc2f7ed34408b6f2ca338207a315) | Approximate pole heights, streetlight indicator and facility types. Neither schema provided a condition rating or installation year. | Interpret layer coverage. Underground status alone cannot establish age, redundancy or reliability. |
| [Energization projects](https://www.arcgis.com/home/item.html?id=e34c416f444d4f018bf366bcd318716a) · [tables](https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Seattle_City_Light_Energization_Projects/FeatureServer) | Three nonspatial tables. Created, energized and pending service request counts by date. No location or asset join key. | System-wide activity. A completion count cannot locate a rebuilt line. |
| [Lake Forest Park heat map](https://seattlecitygis.maps.arcgis.com/apps/instant/sidebar/index.html?appid=a76ee217801e46aeb0573e3b654dc4c7) · [item](https://www.arcgis.com/home/item.html?id=ad460b88a88143d6abb71c44c582c9cd) | City Light describes 2021–26 history for this area. The schema repeats event fields and the grouped year field was blank in the query. | Link to the original map. Verify record grain, duplicates, dates and coverage with the publisher before counting events. Do not extrapolate region-wide. |

No verified citywide installation-year or current section condition layer was located in the reviewed sources. The suggested UW mapping hub and the reason these fields are absent remain unverified.

### What does the ZIP-code research actually show?

Chelminski, Wei and Bellocca, [Energy Policy 212, 115096 (2026)](https://doi.org/10.1016/j.enpol.2026.115096), study Seattle and Portland. The [published abstract](https://ideas.repec.org/a/eee/enepol/v212y2026ics0301421526000303.html) reports longer average restoration times in disadvantaged Seattle ZIP codes. It also reports that after adjusting for geographic variables, socioeconomic associations with reliability were no longer statistically significant. Distance to the nearest hospital was associated with interruption duration and frequency across both cities. This does not establish why a place experiences outages. The abstract alone cannot verify a universal downtown-to-periphery gradient or rank particular neighborhoods. Gridwatch uses no coefficients from the paper.

## Reproduce an area comparison

1. Open the [archive](https://zhenchix.github.io/Gridwatch/?view=archive) and select **Area study**. Keep all three utilities. The map and GIS review use December 23. The study pairs that sample with the [December 30 PT observation](https://github.com/ZhenChiX/Gridwatch/blob/9ae42ce0616833d4b7af0c8ae51c35d0402fd6b4/latest.json).
2. Sort by **Highest peak**. Pinehurst shows 310 estimated affected at the first check. Its label falls in historical District 5. That district had 34.5% canopy in 2021 and 73.8% of counted line segments were overhead in the later public layer. Those are three different spatial and temporal measurements. Select **Vegetation** and the count drops to one. The other 309 were still labeled Investigating. Assigning the full 310 to nearby trees would misrepresent the source. Restore **All causes** before continuing.
3. Sort by **Most checks**. Tukwila and Lynnwood occur in both observations among 54 place labels. The separation is more than seven days. Two matches cannot distinguish a continuing outage from two unrelated outages. Only 17 of the 54 labels fall inside the seven Seattle districts. Leave the remainder unmapped for this measure.
4. Under **GIS review**, filter Pinehurst, choose **Check cause**, and download GeoJSON. Check that there is one approximate place point, a UTC observation time and 10 reports. Select a cause to narrow the counts. The flag describes a reviewer question and has no effect on the utility record.

### Computation and limits

- **Availability.** Take the currently selected reporting utilities. Compare only frames covering that entire set. A verified empty feed may contribute zero. Count each collection once. Never add affected counts across times. See [collection and expiry](UPDATES.md).
- **Observed burden.** For each label, sum the selected rows per check. Seen counts matching checks. Peak is the largest observed affected count. Last minus first is a net difference, and is unavailable for one sample. The first occurrence wins ties for peak weather. Repeated checks overrepresent long outages. Uneven sampling can miss short events. More populated areas can have higher totals even at equal individual risk.
- **Cause.** Keep provider text for audit. The [explicit lookup](../src/study.ts) groups vegetation, weather, equipment and planned labels. Generic or pending labels are unresolved. Other strings remain in Other label. Equipment failure does not establish aging.
- **Wind.** One [NOAA Aviation Weather Center METAR](https://aviationweather.gov/data/api/) query covers 12 regional stations. Keep the newest valid observation per station at or before collection, no older than 90 minutes. Use the closest within 30 km of the **place label** by great-circle distance. Wind and gusts are in knots. A missing gust is unknown. Archive lookups used UTC query dates 20261223_1943 and 20261231_0655, with two-hour windows. This is airport weather at observation time. Local gusts and outage onset can differ.
- **Geography.** The [Seattle / University of Vermont canopy assessment](https://www.arcgis.com/home/item.html?id=a3601075d98f431dae346c57342d1d39) reports 2016 and 2021 percentages on 2016 council district boundaries. Use for general mapping only. The join uses a point-in-polygon test on the generalized place label with polygon holes excluded. The actual incidents can lie across a boundary. The diagram uses a local equirectangular projection. Current district boundaries may differ.
- **Line mix.** ArcGIS counts generalized features intersecting each district by conductor type. Overhead share equals OH divided by OH plus UG. A crossing feature can count in two districts. Never sum districts as a unique regional inventory. Geometry generalization, omitted underground lines and segment lengths affect the comparison. Line shares are not mileage or customer exposure. [City Light disclaimer](../public/SCL-NOTICE.txt).
- **Rebuild.** Run `node scripts/canopy.js > artifacts/canopy.json` after creating the artifacts directory. Inspect all seven records before updating `src/canopy.json`. Then run `node scripts/district-lines.js > artifacts/line-mix.json` and review category coverage, dates, counts and terms before updating `src/line-mix.json`. The latter requests only grouped statistics. Neither job is part of the live polling cycle.

## What would support a defensible comparison?

Request published, non-sensitive area totals for sustained interruptions, customer-minutes, customers served, overhead and underground mileage, inspection coverage, condition bands and completed replacement cohorts by year. Ask for definitions, effective dates, boundary versions, exclusions, revisions and missing intervals. Separate planned outages and major storms. Compare matched time periods and weather exposure, including periods with no outages. Report customer burden alongside normalized rates. Suppress sparse cells and document geographic uncertainty.

The [EIA definitions](https://www.eia.gov/electricity/annual/html/epa_11_01.html) of SAIDI and SAIFI require duration or interruption counts on a consistent customer basis. The current grouped samples cannot produce either. An area with high observed impact merits further study. A finding of poor physical condition requires inspection or engineering evidence.
