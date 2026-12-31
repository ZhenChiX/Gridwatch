import {
  arcItem,
  catalog,
  detailZoom,
  limit,
  serviceURL,
  type Source,
} from "./layerCatalog.ts";
import { utilities, stamp, fmt, type Snapshot } from "./model.ts";
import { lineDate } from "./study.ts";
import type { Wind } from "./weather.ts";

type Pair = [string, string];
export type Note = {
  title: string;
  brief: string;
  publisher: string;
  dates: Pair[];
  steps: string[];
  caveat: string;
  links: Pair[];
  metadata?: string;
};
const repo = "https://github.com/ZhenChiX/Gridwatch/blob/main/";
const methods: Pair = ["Research and methods", repo + "docs/RESEARCH.md"];
const data: Pair = ["Data and provenance", repo + "docs/DATA.md"];
const infra: Pair = ["Layer methods", repo + "docs/INFRASTRUCTURE.md"];
const canopy: Pair = [
  "Canopy assessment",
  "https://www.arcgis.com/home/item.html?id=a3601075d98f431dae346c57342d1d39",
];
const lines: Pair = ["City Light lines", arcItem("lines")];
const timing = (time?: number) => (time ? stamp(time) : "Unavailable");
const collected = (t: number, archive: boolean): Pair => [
  archive ? "Archive capture" : "Last collection",
  timing(t),
];
const layerMethod: Record<Source, [string, string]> = {
  lines: [
    "Solid purple marks overhead segments. Dashed blue marks underground segments.",
    "Group line features by CONDUCTORTYPE1. Count each returned segment once, regardless of length.",
  ],
  poles: [
    "Each circle is a pole. Yellow means a streetlight is present.",
    "Group poles by HAS_STREETLIGHT. Display positive HEIGHT values in feet and leave unknown heights blank or marked unknown.",
  ],
  structures: [
    "Squares mark published underground structures such as handholes and vaults.",
    "Translate FACILITY_TYPE codes to structure names. Count each returned point once.",
  ],
  repairs: [
    "Colored circles show streetlight repair tickets. A pole can have several tickets.",
    "Group tickets by TROUBLE_TICKET_COLOR. Keep each ticket separate even when several share a location.",
  ],
  boundary: [
    "The dashed outline shows City Light’s published service area.",
    "Draw the generalized boundary from the service area layer. The count represents polygon records, not customers.",
  ],
  projects: [
    "Colored areas show community projects by reported phase.",
    "Use STATUS to assign each project polygon a phase and NAME to label its pop-up. Count polygon records without adding project points.",
  ],
};
export function layerNote(
  id: Source,
  status: string,
  retrieved?: number,
): Note {
  const d = catalog[id],
    street = d.kind !== "Polygon";
  const [brief, method] = layerMethod[id];
  return {
    title: d.name,
    brief,
    publisher: "Seattle City Light · City of Seattle GIS",
    dates: [
      ["Map retrieval", retrieved ? stamp(retrieved) : status],
      [
        "Refresh",
        street ? "On map movement or reload" : "On opening city view or reload",
      ],
    ],
    steps: [
      street
        ? "At zoom " +
          detailZoom +
          " or closer, request features intersecting the visible map. A crossing feature can extend beyond the screen."
        : "Request the full published layer and simplify polygon geometry for display.",
      method,
      "Check coordinates and fields. Withhold incomplete responses and results of " +
        fmt(limit) +
        " or more features. Category filters change the visible count locally.",
    ],
    caveat:
      d.description +
      " The publisher date covers the entire layer. Individual features may be older.",
    links: [
      ["ArcGIS item", arcItem(id)],
      ["Feature service", serviceURL(id)],
      infra,
      ["City Light notice", "./SCL-NOTICE.txt"],
    ],
    metadata: serviceURL(id),
  };
}
export function publisherDate(raw: unknown): number | null {
  const date = (raw as { editingInfo?: { dataLastEditDate?: number } })
    ?.editingInfo?.dataLastEditDate;
  return typeof date === "number" &&
    Number.isSafeInteger(date) &&
    date > 0 &&
    date <= Date.now() + 300000
    ? date
    : null;
}
const utilityDetails: Record<keyof typeof utilities, [string, string, string]> =
  {
    scl: [
      "Seattle’s public outage points use a people count to estimate impact.",
      "Read coordinates, cause, last update and NUM_PEOPLE from Seattle’s public GIS outage layer. Treat NUM_PEOPLE as an estimate of affected customers.",
      "Some underground networks are missing. The impact field cannot establish a unique household count.",
    ],
    sno: [
      "Snohomish PUD reports impacted customers for incidents shown on its map.",
      "Read the regional map tile’s incident layer. Use CustomersImpacted for the estimate and the center of each incident’s bounds for its location.",
      "The utility’s tile format is undocumented and regional coverage may be incomplete.",
    ],
    tpu: [
      "Tacoma’s outage points include the number of customers affected.",
      "Read point locations, OutageID, CustAffected and the reported cause from Tacoma Power’s public ArcGIS service.",
      "“Current Outage” is a utility label without a specific cause. Live collection does not read an incident edit time.",
    ],
    pse: [
      "PSE is linked for reference. Gridwatch excludes it from all totals.",
      "Gridwatch links to PSE’s official map without collecting or processing its reports.",
      "A missing total tells you nothing about service at a PSE address.",
    ],
  };
export function utilityNote(
  key: keyof typeof utilities,
  snapshot: Snapshot,
  archive: boolean,
  status: string,
): Note {
  const [brief, method, caveat] = utilityDetails[key];
  const linked = key === "pse",
    provider = utilities[key];
  const dates: Pair[] = linked
    ? [["Collection", "Link only"]]
    : [
        collected(snapshot.checked, archive),
        ["Feed status", status],
        [
          key === "tpu" ? "Layer edit" : "Latest incident edit",
          timing(snapshot.sources[key]),
        ],
      ];
  return {
    title: provider.name,
    brief,
    publisher: provider.name,
    dates,
    steps: linked
      ? [method]
      : [
          method,
          "Count each incident ID once within this utility. Assign each report to the closest listed place and group by place and reported cause.",
          "Add the impact estimates within each group. Missing or expired feeds contribute no rows.",
        ],
    caveat,
    links: [
      ["Official outage map", provider.url],
      ...(key === "scl" || key === "tpu"
        ? [
            [
              "ArcGIS service",
              key === "scl"
                ? "https://utility.arcgis.com/usrsvcs/servers/e80eb047c2a14bd38111e3ab195afae0/rest/services/secure/SDOT_ActiveITS_SCLOutage/FeatureServer/0"
                : "https://services8.arcgis.com/WmwtIvhWFFy9A5go/arcgis/rest/services/Tacoma_Power_Current_Outages/FeatureServer/2",
            ] as Pair,
          ]
        : []),
      linked
        ? ["Website terms", "https://www.pse.com/pages/terms-of-use"]
        : data,
      ["Update guide", repo + "docs/UPDATES.md"],
    ],
  };
}
const metricDetails = {
  affected: [
    "Customers affected",
    "Estimated impact summed across the selected reporting utilities.",
    "Add Seattle’s NUM_PEOPLE proxy, Snohomish PUD’s CustomersImpacted and Tacoma’s CustAffected for the selected reports.",
    "These estimates cannot identify unique households. Provider units differ.",
  ],
  reports: [
    "Outage reports",
    "Each distinct incident ID counts once per utility at a collection time.",
    "Count distinct incident IDs within each utility. Sum the selected report counts across utilities, places and causes.",
    "Reports can affect many customers. A continuing outage may appear at several checks.",
  ],
  places: [
    "Nearby places",
    "Each place is an approximate label for reports nearby.",
    "Choose the nearest listed place using latitude and longitude adjusted for local distance. Group by label, utility and cause. Zooming out can combine nearby labels into one marker.",
    "Place labels can cross city limits. The map cannot locate a failed asset.",
  ],
  review: [
    "GIS review",
    "GeoJSON includes one point for each matching place and your review flags.",
    "Apply place and cause filters, then group selected rows by place. Export longitude and latitude in WGS84 with observation time, matching counts, district context and review flags.",
    "Review flags are local to this session. The points represent approximate labels.",
  ],
};
export function metricNote(
  key: keyof typeof metricDetails,
  checked: number,
  archive: boolean,
): Note {
  const [title, brief, step, caveat] = metricDetails[key];
  return {
    title,
    brief,
    publisher: "Gridwatch · Seattle City Light, Snohomish PUD and Tacoma Power",
    dates: [
      collected(checked, archive),
      [
        "Refresh",
        archive ? "Fixed example" : "15 min target · 5 min page check",
      ],
    ],
    steps: [
      "Validate each utility feed and remove duplicate IDs within that feed. Keep only selected reporting utilities.",
      step,
      "Chart percentages use the selected total. PSE and overlapping county totals are excluded.",
    ],
    caveat:
      caveat +
      (archive
        ? " This example stays fixed."
        : " Gridwatch hides totals after 45 minutes without a fresh collection."),
    links: [
      data,
      ["Update guide", repo + "docs/UPDATES.md"],
      archive
        ? ["Archived counts", repo + "src/snapshot.json"]
        : [
            "Latest grouped file",
            "https://raw.githubusercontent.com/ZhenChiX/Gridwatch/gridwatch-data/latest.json",
          ],
    ],
  };
}
export function districtNote(theme: "overhead" | "canopy" | "both"): Note {
  const overhead = theme !== "canopy",
    trees = theme !== "overhead";
  const dates: Pair[] = [["Council boundaries", "2016"]],
    links: Pair[] = [canopy, methods];
  const steps = [
    "Use the seven historical council districts. For area comparisons, match each approximate place point to the district containing it.",
  ];
  if (overhead) {
    dates.push(["Line count collected", stamp(Date.parse(lineDate))]);
    steps.push(
      "Count overhead and underground segments intersecting each district. Divide overhead by the sum of both categories and multiply by 100. A crossing segment can count in two districts.",
    );
    links.unshift(lines);
  }
  if (trees) {
    dates.push(["Canopy surveys", "2016 and 2021"]);
    steps.push(
      "Read the published canopy percentages for each district. Shading uses 2021 cover. The comparison uses the same boundaries for both years.",
    );
  }
  return {
    title:
      theme === "both"
        ? "Seattle district context"
        : trees
          ? "Tree canopy"
          : "Overhead share",
    brief:
      theme === "both"
        ? "Historical districts connect place labels with canopy and line counts."
        : trees
          ? "Share of district land covered by tree canopy in 2021."
          : "Percentage of classified segments mapped overhead in each district.",
    publisher:
      "City of Seattle and University of Vermont" +
      (overhead ? " · Seattle City Light" : ""),
    dates,
    steps,
    caveat:
      "These fixed studies use different dates from the outage observations. Segment counts cannot measure mileage or condition. Canopy cannot establish clearance around a line.",
    links,
  };
}
export function comparisonNote(
  first: number,
  last: number,
  archive: boolean,
): Note {
  return {
    title: "Area study",
    brief:
      "Seen counts matching checks. Peak is the largest affected estimate in one check.",
    publisher: "Gridwatch · grouped utility observations",
    dates: [
      ["First comparable check", stamp(first)],
      ["Last comparable check", stamp(last)],
      ["Window", archive ? "Fixed archive pair" : "Up to 24 hours"],
    ],
    steps: [
      "Keep only checks covering all selected reporting utilities. Group cause labels and apply the selected cause filter.",
      "Sum impacts by place within each check. Count matching checks and retain the largest estimate, using the earliest peak in a tie.",
    ],
    caveat:
      "Repeated checks can include the same incident. Gaps may miss short outages. These counts cannot establish outage duration.",
    links: [methods, ["Cause group rules", repo + "src/study.ts"]],
  };
}
export function windNote(peak: number, wind?: Wind): Note {
  return {
    title: "Wind at peak check",
    brief:
      "Airport wind closest to the place label at or before its peak check.",
    publisher: "NOAA Aviation Weather Center · METAR",
    dates: [
      ["Peak check", stamp(peak)],
      [
        "Station observation",
        wind ? stamp(wind.observed) : "No qualifying reading",
      ],
      ["Station", wind?.station ?? "Unavailable"],
    ],
    steps: [
      "Keep the newest valid reading per station at or before the selected check, up to 90 minutes old.",
      "Choose the closest station within 30 km of the approximate place. Show wind speed and available gusts in knots.",
    ],
    caveat:
      "Local gusts can differ from the airport reading. A nearby wind observation cannot establish the cause.",
    links: [
      ["NOAA METAR data", "https://aviationweather.gov/data/api/"],
      methods,
    ],
  };
}
export const territories: Note = {
  title: "Utility territories",
  brief: "Historical utility boundaries provide geographic context only.",
  publisher: "Washington Utilities and Transportation Commission",
  dates: [["Layer retired", "February 26, 2024"]],
  steps: [
    "Select the four published service territory features and simplify their outlines for display in WGS84.",
    "Draw the archived boundaries without changing which utility owns each report.",
  ],
  caveat:
    "Boundaries may have changed. Confirm address-level service with the provider.",
  links: [
    [
      "ArcGIS item",
      "https://www.arcgis.com/home/item.html?id=33b52fe491e349f096df494bcb73c328",
    ],
    data,
  ],
};
export const basemap: Note = {
  title: "Basemap",
  brief: "Esri supplies the background streets, geographic labels and terrain.",
  publisher: "Esri · World Topographic Map and contributors",
  dates: [
    ["Map tiles", "Requested as you navigate"],
    ["Survey date", "Varies by location"],
  ],
  steps: [
    "Load tiles for the current zoom and viewport. Gridwatch applies display filters locally and draws separate data layers above them.",
  ],
  caveat:
    "A street label or building may have a different date from the features above it.",
  links: [
    [
      "Esri map service",
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer",
    ],
  ],
};
