# Load Test Results

## Purpose
Documents k6 load test results for the Dorx API.

## Methodology
- Tool: k6 (`scripts/ops/load-test.k6.js`)
- Target: Staging environment
- Scenarios: baseline (100 RPS / 5min), peak (1000 RPS / 60s), ai_burst (50 concurrent)

---

## Baseline Scenario (100 RPS, 5 min)
| Metric | Result | Target | Status |
|---|---|---|---|
| p99 latency | Run `k6 run --scenario baseline` to populate | < 300ms | ⏳ |
| Error rate | Run test to populate | < 0.1% | ⏳ |
| Date | — | — | — |
| Git SHA | — | — | — |

## Peak Scenario (1000 RPS, 60s)
| Metric | Result | Target | Status |
|---|---|---|---|
| p99 latency | Run `k6 run --scenario peak` to populate | < 800ms | ⏳ |
| Error rate | Run test to populate | < 0.5% | ⏳ |

## AI Burst (50 concurrent)
| Metric | Result | Target | Status |
|---|---|---|---|
| All calls completed | Run `k6 run --scenario ai_burst` to populate | 100% | ⏳ |
| Duplicates | Run test to populate | 0 | ⏳ |

---

## How to Run
```bash
# Install k6: https://k6.io/docs/getting-started/installation/
export BASE_URL=http://your-staging-url
export AUTH_TOKEN=your-test-token
k6 run scripts/ops/load-test.k6.js --scenario baseline
k6 run scripts/ops/load-test.k6.js --scenario peak
k6 run scripts/ops/load-test.k6.js --scenario ai_burst
```

## Performance Budgets
| Endpoint | p99 Target | Notes |
|---|---|---|
| `GET /health/live` | < 10ms | No DB |
| `GET /health/ready` | < 100ms | Pings PG + Mongo + Redis |
| `GET /api/guilds` | < 200ms | With cache hit |
| `GET /api/me` | < 200ms | Session from Redis cache |
| `POST /api/*` (auth) | < 300ms | Includes DB write |
| AI generation queue | < 500ms | Queue dispatch only |

## Recommendations
- Add index on `levels(guild_id, xp)` if leaderboard p99 > 50ms
- Tune `PG_POOL_SIZE` if connection wait > 10ms at 1000 RPS
- Enable Redis pipeline batching for hot-path cache reads
- If p99 exceeds 500ms at 1000 RPS, scale to 2 API instances behind LB
- Monitor `bull:ai-generation:wait` queue depth during AI burst test
