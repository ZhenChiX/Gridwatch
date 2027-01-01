# Monitoring Gridwatch

[System status](https://zhenchix.github.io/Gridwatch/#status) · [Refresh runs](https://github.com/ZhenChiX/Gridwatch/actions/workflows/refresh.yml) · [Data commits](https://github.com/ZhenChiX/Gridwatch/commits/gridwatch-data/) · [Update policy](UPDATES.md)

## December 31 incident, Pacific time

At 8:07 pm PT a fresh read of the published branch and a direct read of the distributed JSON both showed the [6:04 pm collection](https://github.com/ZhenChiX/Gridwatch/commit/90d0f61). [The job](https://github.com/ZhenChiX/Gridwatch/actions/runs/53073312156) completed successfully. The response had a five-minute cache lifetime. The branch itself had no newer observation, so clearing a browser cache could not fix this two-hour gap.

Of eight completed runs since workflow creation roughly 21 hours earlier, three were scheduled, three were manual and two were triggered by code changes. The scheduled runs started around 7:13 am, 1:26 pm and 6:04 pm PT. Every published collection had three successful feeds. No rate limit was evident. The evidence establishes gaps between runs. It does not establish why GitHub omitted particular scheduled starts or the user's exact device time. See [GitHub's scheduling caveats](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

The old display used the number of unexpired sources as the number reporting. Once 45 minutes passed, that display fell to zero even if all three had worked. The map now distinguishes a delayed collection from a download failure and from a failed provider. It still withholds expired totals. The 15-minute target is unchanged. Four hourly entries identify the intended minutes separately. That change alone cannot guarantee dispatch.

## What to monitor

| Signal | What Gridwatch measures | What to do |
| --- | --- | --- |
| Last collection age | UTC check time compared with the viewer or probe clock | At 30 minutes review scheduling. At 45 minutes confirm that counts have disappeared. Check local time before investigating a future timestamp. |
| Missing heartbeat | Successful HTTP response with a collection time that stopped advancing | Compare the run history with data commits. No runs suggests dispatch trouble. A recent failed run calls for inspecting the failed step. A newer branch than file suggests cache delay. |
| Provider status | HTTP codes, timeouts, bad payloads, incomplete GIS results and rate-limit pauses | Check one provider at a time. A permission error needs a source review. Never infer zero from missing data. Honor Retry-After. |
| Duration | Milliseconds from each read's start through parsing, validation and grouping | Compare like sources over time. Older observations and paused requests have no timing. A slow response is distinct from late scheduling. |
| Volume | Report count rises or falls by at least 25 and the larger count is at least three times the smaller | Review only adjacent successful reads under 30 minutes apart. A storm, restoration or change in reporting can be real. Verify with official sources before interpreting. No automatic suppression. |
| Recovery | First successful provider check following an unavailable check | Report the observed time. The service may have recovered earlier. |
| Browser delivery | Failed, invalid, regressed or future shared file, recorded in this tab | Recheck the shared file. Confirm whether other devices see the same issue. No browser telemetry is sent to Gridwatch. |

The status page uses up to 96 observations in the last 24 hours from the shared file. Each strip block covers 15 minutes ending relative to now. An incomplete check takes precedence if two land together. Gray means unknown, including time before monitoring began. The longest gap compares consecutive recorded checks and excludes the still-open gap shown by collection age. The fraction with all feeds measures observed checks only. It is **not** an uptime percentage. The log and CSV use SCL for Seattle City Light, SNO for Snohomish PUD and TPU for Tacoma Power. PSE is link-only. Export uses UTC, one row per visible check. No incidents, addresses or exception text are exported.

## Independent check

Run `npm run --silent monitor` with the project Node version. It requests only the shared GitHub file once and emits structured JSON. Exit 0 indicates a fresh file with all feeds, 1 indicates overdue, expired or missing coverage, and 2 indicates failure to retrieve or validate a file. Recent flags appear in the events field. Recovery and volume flags alone do not make a fresh file fail.

For unattended operation, run this check every five minutes on a separate scheduler with an owner and a private destination for notifications. Alert once per incident, escalate a persistent failure, then send one recovery message. Track the checker's own heartbeat. A monitor on the same schedule as the collector can go silent with it. **No outside scheduler, paging account or continuous alert delivery is configured by this release.** The workflow records warnings on the next run and fails after publishing diagnostics if every provider was unavailable.

For a manual recovery, first check for a queued or running refresh and read the latest file. If overdue and idle, dispatch the existing refresh once. Confirm a newer timestamp on the data branch and status page. Avoid retry bursts. The collector skips a run less than 14 minutes after the previous observation and applies provider cooldowns. Repeated schedule gaps warrant moving the trigger to a monitored scheduler with a narrowly authorized dispatch credential stored outside the frontend.

## How this relates to utility operations

- Software teams monitor request traffic, errors, latency and resource saturation. They combine outside probes with internal metrics, logs and traces. [Google SRE monitoring guidance](https://sre.google/sre-book/monitoring-distributed-systems/) and [OpenTelemetry signals](https://opentelemetry.io/docs/concepts/signals/) describe this approach.
- Utility operators reconcile electrical telemetry and alarms with customer reports, outage records and field verification. A GIS team checks feature IDs, geometry, connectivity, edit history and publication times. [Seattle City Light's restoration process](https://citylink.seattle.gov/city-light/outages/power-restoration) describes public reporting and crew verification. [NIST SP 800-82 Rev. 3](https://csrc.nist.gov/pubs/sp/800/82/r3/final) covers operational technology monitoring and security. Specific internal tools at any of these utilities are unconfirmed.
- Keep security monitoring private. Review authentication failures, unexpected permission changes, unusual request rates and deployment activity in authorized hosting and identity logs. Gridwatch cannot observe visitor traffic patterns from its static files. Public status is limited to aggregate service health.
