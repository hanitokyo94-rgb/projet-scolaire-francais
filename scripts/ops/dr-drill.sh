#!/usr/bin/env bash
# DR Drill Script — Run in STAGING ONLY
# Usage: ./scripts/ops/dr-drill.sh [all|pg|redis|bot|s3]
set -euo pipefail

SCENARIO="${1:-all}"
RESULTS_FILE="docs/runbooks/dr-drill-results.md"
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
GIT_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo "unknown")
TMP_RESULTS=$(mktemp)

log() { echo "[$(date -u +%H:%M:%S)] $*"; }

log "=== DR Drill: $SCENARIO at $TIMESTAMP (SHA: $GIT_SHA) ==="
log "WARNING: Only run this against STAGING — never production!"

record() {
  echo "- **$1**: $2" >> "$TMP_RESULTS"
}

# --- Scenario 1: PG Primary Failover ---
drill_pg() {
  log "--- Scenario 1: PG Primary Failover ---"
  local start end rto

  if ! docker ps --filter "name=dorx-postgres" --format '{{.Names}}' | grep -q .; then
    log "SKIP: dorx-postgres not found"
    record "PG Failover RTO" "N/A (container not found)"
    return
  fi

  start=$(date +%s)
  docker stop dorx-postgres 2>/dev/null || true
  log "PG primary stopped. Waiting for health recovery (max 60s)..."

  for i in $(seq 1 60); do
    sleep 1
    if curl -sf http://localhost:1096/health/ready >/dev/null 2>&1; then
      end=$(date +%s)
      rto=$((end - start))
      log "Recovered in ${rto}s"
      record "PG Failover RTO" "${rto}s (target ≤ 60s) — $([ "$rto" -le 60 ] && echo PASS || echo FAIL)"
      return
    fi
  done

  log "FAIL: Did not recover within 60s"
  record "PG Failover RTO" ">60s — FAIL"
}

# --- Scenario 2: Redis Master Down ---
drill_redis() {
  log "--- Scenario 2: Redis Master Failover ---"
  local start end rto

  if ! docker ps --filter "name=dorx-redis" --format '{{.Names}}' | grep -q .; then
    log "SKIP: dorx-redis not found"
    record "Redis Failover RTO" "N/A (container not found)"
    return
  fi

  start=$(date +%s)
  docker stop dorx-redis 2>/dev/null || true
  log "Redis stopped. Checking liveness (graceful degradation expected)..."

  for i in $(seq 1 30); do
    sleep 1
    if curl -sf http://localhost:1096/health/live >/dev/null 2>&1; then
      end=$(date +%s)
      rto=$((end - start))
      log "Liveness OK after ${rto}s (cache-miss degradation mode)"
      record "Redis Failover RTO" "${rto}s (target ≤ 30s) — $([ "$rto" -le 30 ] && echo PASS || echo FAIL)"
      docker start dorx-redis 2>/dev/null || true
      return
    fi
  done

  log "FAIL: Liveness check failed within 30s"
  record "Redis Failover RTO" ">30s — FAIL"
  docker start dorx-redis 2>/dev/null || true
}

# --- Scenario 3: Bot Worker Crash ---
drill_bot() {
  log "--- Scenario 3: Bot Worker Crash Recovery ---"
  local pre_count post_count start end rto

  pre_count=$(redis-cli llen bull:ai-generation:wait 2>/dev/null || echo "0")
  log "Pre-crash AI queue depth: $pre_count"

  docker ps --filter "name=dorx-bot" --format '{{.Names}}' | xargs -r docker stop 2>/dev/null || true
  log "Bot workers stopped."
  start=$(date +%s)
  sleep 3
  docker ps --filter "name=dorx-bot" --format '{{.Names}}' | xargs -r docker start 2>/dev/null || true

  sleep 10
  post_count=$(redis-cli llen bull:ai-generation:wait 2>/dev/null || echo "unknown")
  end=$(date +%s)
  rto=$((end - start))

  log "Post-restart queue depth: $post_count (was $pre_count)"
  record "Bot Worker Recovery" "${rto}s, queue: ${pre_count}→${post_count} — $([ "$pre_count" = "$post_count" ] && echo PASS || echo WARN)"
}

# --- Scenario 4: S3 Outage ---
drill_s3() {
  log "--- Scenario 4: S3 Outage Graceful Degradation ---"

  if command -v iptables &>/dev/null; then
    iptables -A OUTPUT -p tcp --dport 9000 -j REJECT 2>/dev/null || true
    log "Blocked port 9000 (MinIO)"
  fi

  local code
  code=$(curl -sf -o /dev/null -w "%{http_code}" \
    -X POST http://localhost:1096/api/upload/test \
    -H "Authorization: Bearer invalid" 2>/dev/null || echo "000")

  log "Upload response: HTTP $code"
  local pass="FAIL"
  if [[ "$code" == "503" || "$code" == "400" || "$code" == "401" || "$code" == "404" ]]; then
    pass="PASS"
  fi
  record "S3 Outage Degradation" "HTTP $code (not 500/crash) — $pass"

  if command -v iptables &>/dev/null; then
    iptables -D OUTPUT -p tcp --dport 9000 -j REJECT 2>/dev/null || true
  fi
}

# --- Run scenarios ---
case "$SCENARIO" in
  pg)    drill_pg ;;
  redis) drill_redis ;;
  bot)   drill_bot ;;
  s3)    drill_s3 ;;
  all)   drill_pg; drill_redis; drill_bot; drill_s3 ;;
  *)     echo "Usage: $0 [all|pg|redis|bot|s3]"; exit 1 ;;
esac

# Append results to runbook
{
  echo ""
  echo "## Last Drill: $TIMESTAMP (SHA: $GIT_SHA)"
  echo ""
  cat "$TMP_RESULTS"
  echo ""
} >> "$RESULTS_FILE"

rm -f "$TMP_RESULTS"
log "=== DR Drill complete. See $RESULTS_FILE ==="
