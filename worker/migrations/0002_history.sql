CREATE TABLE IF NOT EXISTS snapshots (
  checked INTEGER PRIMARY KEY CHECK (checked > 0),
  reporting INTEGER NOT NULL CHECK (reporting BETWEEN 0 AND 3),
  reports INTEGER CHECK (reports >= 0),
  affected INTEGER CHECK (affected >= 0),
  body TEXT NOT NULL CHECK (json_valid(body) AND json_extract(body,'$.checked') IS checked AND json_type(body,'$.history') IS NULL),
  CHECK ((reporting = 0 AND reports IS NULL AND affected IS NULL) OR (reporting > 0 AND reports IS NOT NULL AND affected IS NOT NULL))
);

CREATE VIEW IF NOT EXISTS collection_logs AS
SELECT s.checked, f.key AS utility,
       json_extract(f.value,'$.state') AS state,
       json_extract(f.value,'$.modified') AS source_modified,
       json_extract(f.value,'$.elapsedMs') AS elapsed_ms,
       json_extract(f.value,'$.issue.kind') AS issue,
       json_extract(f.value,'$.issue.status') AS http_status,
       json_extract(f.value,'$.issue.retryAt') AS retry_at
FROM snapshots AS s, json_each(s.body,'$.feeds') AS f;

CREATE VIEW IF NOT EXISTS outage_groups AS
SELECT s.checked, f.key AS utility,
       json_extract(g.value,'$.place') AS place,
       json_extract(g.value,'$.cause') AS cause,
       json_extract(g.value,'$.reports') AS reports,
       json_extract(g.value,'$.affected') AS affected
FROM snapshots AS s, json_each(s.body,'$.feeds') AS f,
     json_each(f.value,'$.rows') AS g;

CREATE VIEW IF NOT EXISTS weather_observations AS
SELECT s.checked, json_extract(w.value,'$.station') AS station,
       json_extract(w.value,'$.observed') AS observed,
       json_extract(w.value,'$.lat') AS lat,
       json_extract(w.value,'$.lng') AS lng,
       json_extract(w.value,'$.knots') AS knots,
       json_extract(w.value,'$.gust') AS gust
FROM snapshots AS s, json_each(s.body,'$.wind') AS w;
