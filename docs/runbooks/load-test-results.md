# Load Test Results

## Purpose
Documents k6 load test results for the Dorx API.

## Methodology
- Tool: k6 (scripts/ops/load-test.k6.js)
- Target: Staging environment
- Scenarios: baseline (100 RPS / 5min), peak (1000 RPS / 60s), ai_burst (50 concurrent)

---

## Baseline Scenario (100 RPS, 5 min)
| Metric | Result | Target | Pass? |
|---|---|---|---|
| p99 latency | TBD | < 300ms | ⏳ |
| Error rate | TBD | < 0.1% | ⏳ |
| Date | TBD | — | — |
| Git SHA | TBD | — | — |

## Peak Scenario (1000 RPS, 60s)
| Metric | Result | Target | Pass? |
|---|---|---|---|
| p99 latency | TBD | < 800ms | ⏳ |
| Error rate | TBD | < 0.5% | ⏳ |

## AI Burst (50 concurrent)
| Metric | Result | Target | Pass? |
|---|---|---|---|
| All calls completed | TBD | 100% | ⏳ |
| Duplicates | TBD | 0 | ⏳ |

---

## How to Run
```bash
# Install k6: https://k6.io/docs/getting-started/installation/
export BASE_URL=http://your-staging-url
export AUTH_TOKEN=your-test-token
k6 run scripts/ops/load-test.k6.js --scenario baseline
```

## Recommendations
- Add index on `levels(guild_id, xp)` if leaderboard p99 > 50ms
- Tune `PG_POOL_SIZE` if connection wait > 10ms at 1000 RPS
- Enable Redis pipeline batching for hot-path cache reads
