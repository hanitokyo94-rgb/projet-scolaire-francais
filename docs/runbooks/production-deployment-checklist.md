# Production Deployment Checklist

## Pre-Flight

### Infrastructure
- [ ] Docker Compose running: `postgres:16`, `mongo:7`, `redis:7`, `redis-queue:7`
- [ ] `docker compose up -d` — all services healthy
- [ ] PostgreSQL: `pg_isready`
- [ ] MongoDB: `mongosh --eval "db.adminCommand('ping')"`
- [ ] Redis: `redis-cli ping`
- [ ] Redis Queue: `redis-cli -p 6380 ping`
- [ ] MinIO/S3 endpoints accessible

### Environment
- [ ] `.env` has all required variables (see `.env.example`)
- [ ] `DATABASE_URL` points to production PG
- [ ] `MONGO_URI` points to production Mongo
- [ ] `REDIS_URL` and `BULL_REDIS_URL` configured
- [ ] `ENCRYPTION_KEY` and `JWT_SIGNING_KEY` are secure random values
- [ ] `DISCORD_BOT_TOKEN` is valid
- [ ] `SENTRY_DSN` set (if error tracking desired)
- [ ] `OTEL_EXPORTER_OTLP_ENDPOINT` set (if tracing desired)

### Build
- [ ] `npm run build` succeeds (both client + server)
- [ ] `npm run check` passes (TypeScript)
- [ ] `npm audit --audit-level=high` — no high/critical vulnerabilities

---

## Phase 7 — Data Migration

### Step 1: Backfill
```bash
bash scripts/migrate/run-all-backfills.sh
```
- [ ] All 13 backfill scripts complete without errors
- [ ] Each script reports rows migrated

### Step 2: Verify Parity
```bash
npx tsx scripts/ops/smoke-test.ts --strict
```
- [ ] Smoke test exits 0
- [ ] No drift between JSON and DB entity counts

### Step 3: Switch to CLOUD_READS
```bash
bash scripts/migrate/flip-stages.sh --to=cloud_reads
```
- [ ] Server restart applies new stage
- [ ] All reads come from DB, dual-writes continue to JSON
- [ ] Monitor for 3 days: `npx tsx scripts/ops/smoke-test.ts` daily

### Step 4: Switch to CLOUD_ONLY
```bash
# After 3+ days of 0 drift:
bash scripts/migrate/flip-stages.sh --to=cloud_only
```
- [ ] Server restart applies new stage
- [ ] All reads/writes use DB only
- [ ] Monitor for 7 days

### Step 5: Archive JSON
```bash
bash scripts/ops/archive-json.sh
```
- [ ] JSON files copied to `archive/<timestamp>/`
- [ ] Originals remain for 30-day grace period

---

## Phase 8 — Cloud Storage & Secrets

- [ ] `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` configured
- [ ] Existing `uploads/` migrated to S3
- [ ] Doppler/Vault token configured in production
- [ ] Backup scripts tested:
  ```bash
  bash scripts/ops/backup-mongo.sh
  bash scripts/ops/restore-mongo.sh
  ```

---

## Phase 9 — Observability

- [ ] `/metrics` endpoint returns Prometheus metrics
- [ ] Prometheus + Grafana running
- [ ] Grafana dashboards imported from `docs/dashboards/`
- [ ] Alerting rules loaded:
  ```bash
  # PrometheusRule or Alertmanager config from docs/dashboards/alerts.yml
  ```
- [ ] Sentry errors visible in dashboard
- [ ] OpenTelemetry traces flowing (check Jaeger UI)

---

## Phase 10 — Performance Validation

### Load Test
```bash
# Install k6 first: https://k6.io/docs/getting-started/installation/
export BASE_URL=http://localhost:1096
export AUTH_TOKEN=your-test-token

k6 run scripts/ops/load-test.k6.js --scenario baseline
k6 run scripts/ops/load-test.k6.js --scenario peak
k6 run scripts/ops/load-test.k6.js --scenario ai_burst
```
- [ ] Baseline: p99 < 300ms, error rate < 0.1%
- [ ] Peak: p99 < 800ms, error rate < 0.5%
- [ ] AI burst: 100% completion, 0 duplicates

### DR Drill
```bash
# In STAGING ONLY:
bash scripts/ops/dr-drill.sh all
```
- [ ] PG failover RTO ≤ 60s
- [ ] Redis failover RTO ≤ 30s
- [ ] Bot worker recovery ≤ 60s, 0 data loss
- [ ] S3 outage returns 503 (not crash)

---

## Phase 13 — JsonXxxRepo Cleanup

```bash
# After 30 days of CLOUD_ONLY stability:
bash scripts/migrate/remove-json-repos.sh --force
```
- [ ] All JsonXxxRepo classes removed
- [ ] `npm run build` succeeds after cleanup
- [ ] `npm run check` passes

---

## Final Verification

- [ ] Dashboard loads without errors
- [ ] Discord bot connects and responds
- [ ] All features functional (tickets, levels, protection, welcome, notifications)
- [ ] `GET /health/ready` returns 200
- [ ] `GET /metrics` returns Prometheus data
- [ ] No secrets in `.env` committed to repo
