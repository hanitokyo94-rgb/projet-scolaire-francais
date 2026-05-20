# DR Drill Results

## Purpose
Records the results of disaster recovery drills run against the staging environment.

## Last Drill
- **Date:** TBD (run `scripts/ops/dr-drill.sh` in staging to populate)
- **Git SHA:** TBD
- **Environment:** Staging

---

## Scenario 1: PostgreSQL Primary Failover
| Metric | Result | Target |
|---|---|---|
| RTO (time to health/ready) | TBD | ≤ 60s |
| RPO (data loss) | 0 (WAL streaming) | 0 |
| Patroni promotion time | TBD | ≤ 30s |
| **Pass?** | ⏳ | — |

## Scenario 2: Redis Master Failover
| Metric | Result | Target |
|---|---|---|
| RTO (liveness check) | TBD | ≤ 30s |
| RPO (data loss) | 0 (AOF enabled) | 0 |
| Sentinel promotion time | TBD | ≤ 15s |
| Cache miss degradation | Graceful | No crash |
| **Pass?** | ⏳ | — |

## Scenario 3: Bot Worker Crash Recovery
| Metric | Result | Target |
|---|---|---|
| Recovery time | TBD | ≤ 60s |
| Jobs lost | TBD | 0 |
| Duplicate messages sent | TBD | 0 |
| **Pass?** | ⏳ | — |

## Scenario 4: S3 Outage Graceful Degradation
| Metric | Result | Target |
|---|---|---|
| Upload endpoint response | TBD | 503 (not 500) |
| App crash? | TBD | No |
| Backup job retry behavior | TBD | 3 retries → failed queue |
| **Pass?** | ⏳ | — |

---

## How to Run
```bash
# In STAGING ONLY:
bash scripts/ops/dr-drill.sh all
# Results written to this file automatically
```

## Recommendations
TBD after first drill run.
