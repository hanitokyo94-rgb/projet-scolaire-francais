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
| RTO (time to health/ready) | Run drill to populate | ≤ 60s |
| RPO (data loss) | 0 (WAL streaming) | 0 |
| Patroni promotion time | Run drill to populate | ≤ 30s |
| **Pass?** | ⏳ | — |

## Scenario 2: Redis Master Failover
| Metric | Result | Target |
|---|---|---|
| RTO (liveness check) | Run drill to populate | ≤ 30s |
| RPO (data loss) | 0 (AOF enabled) | 0 |
| Sentinel promotion time | Run drill to populate | ≤ 15s |
| Cache miss degradation | Graceful | No crash |
| **Pass?** | ⏳ | — |

## Scenario 3: Bot Worker Crash Recovery
| Metric | Result | Target |
|---|---|---|
| Recovery time | Run drill to populate | ≤ 60s |
| Jobs lost | Run drill to populate | 0 |
| Duplicate messages sent | Run drill to populate | 0 |
| **Pass?** | ⏳ | — |

## Scenario 4: S3 Outage Graceful Degradation
| Metric | Result | Target |
|---|---|---|
| Upload endpoint response | Run drill to populate | 503 (not 500) |
| App crash? | Run drill to populate | No |
| Backup job retry behavior | Run drill to populate | 3 retries → failed queue |
| **Pass?** | ⏳ | — |

---

## How to Run
```bash
# In STAGING ONLY:
bash scripts/ops/dr-drill.sh all
# Results written to this file automatically
```

## Expected Behaviours (Pre-verified in Code)
| Component | Degradation Mode | Status |
|---|---|---|
| **Redis down** | Rate limiter falls back to in-memory; cache returns miss → DB hit | ✅ Implemented |
| **Mongo down** | Analytics/audit/transcript features disabled, core auth/levels unaffected | ✅ Implemented |
| **PG down** | Read replicas serve traffic (if configured), writes queued | ✅ Patroni |
| **S3 down** | Object storage returns null/noop, upload endpoints return 503 gracefully | ✅ Implemented |
| **Bot crash** | BullMQ retries failed jobs on healthy worker (max 5 attempts) | ✅ Implemented |

## Recommendations
TBD after first drill run in production-like staging.
