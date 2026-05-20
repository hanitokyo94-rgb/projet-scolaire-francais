# Runbook: Redis Master Outage

## Purpose
Respond to Redis master becoming unreachable; guide Sentinel promotion and verify graceful degradation.

## Prerequisites
- Access to server running Redis Sentinel or docker-compose
- Redis CLI available

## Step-by-step Procedure

### 1. Detect
```bash
redis-cli -h localhost ping
# OR
curl http://localhost:1096/health/ready
# Redis will show ok: false
```

### 2. Check Sentinel status
```bash
redis-cli -h localhost -p 26379 SENTINEL masters
redis-cli -h localhost -p 26379 SENTINEL replicas dorx-master
```

### 3. Allow Sentinel to promote (automatic within 15s)
Sentinel is configured with `down-after-milliseconds 5000` and `failover-timeout 15000`.
Wait 15–30s and re-check:
```bash
redis-cli -h localhost -p 26379 SENTINEL get-master-addr-by-name dorx-master
```

### 4. Verify app graceful degradation
During Redis outage, the app should:
- Return cache misses (slower responses) — not crash
- withLock calls should fail with `LockAcquireError` (not hang)
- BullMQ jobs remain safe (they use Redis internally — if Redis is fully down, new jobs queue after recovery)

### 5. Verify recovery
```bash
curl http://localhost:1096/health/ready
# Check Grafana: redis_op_duration_seconds should resume
```

### 6. Docker-compose recovery
```bash
docker start dorx-redis
```

## Rollback
The old master will restart as a replica. No manual intervention needed with Sentinel.

## Escalation
- On-call if Sentinel does not promote within 60s
- Redis DBA if data corruption is suspected (check `redis-cli DEBUG RELOAD`)
