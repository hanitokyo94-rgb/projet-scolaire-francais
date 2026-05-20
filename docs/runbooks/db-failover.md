# Runbook: PostgreSQL Primary Failover

## Purpose
Respond to a PostgreSQL primary node failure and restore read/write availability.

## Prerequisites
- Access to the server running Patroni or docker-compose
- `patronictl` installed or Docker CLI available
- `PATRONI_SCOPE` env var set (default: `dorx-cluster`)

## Step-by-step Procedure

### 1. Detect the failure
```bash
# Check health endpoint
curl http://localhost:1096/health/ready
# Check Patroni cluster state
patronictl -c /etc/patroni/config.yml list
```
Expected: primary shown as stopped or unhealthy.

### 2. Confirm replica is available
```bash
patronictl -c /etc/patroni/config.yml list
# Should show a replica in `running` state
```

### 3. Trigger failover (Patroni)
```bash
patronictl -c /etc/patroni/config.yml failover dorx-cluster \
  --master dorx-postgres --candidate dorx-postgres-replica --force
```
For docker-compose (single-node dev):
```bash
docker start dorx-postgres
```

### 4. Verify promotion
```bash
# Wait up to 30s for the replica to become primary
watch -n2 patronictl -c /etc/patroni/config.yml list
# Check app health
curl http://localhost:1096/health/ready
```

### 5. Update connection string if static
If `DATABASE_URL` points directly to the old primary IP, update it to point to the new primary and restart the app.

### 6. Verify no data loss
```bash
# Check replication lag on the new topology
psql $DATABASE_URL -c "SELECT * FROM pg_stat_replication;"
```

## Rollback
- If the old primary recovers, Patroni will re-add it as a replica automatically.
- Force re-sync: `patronictl reinit dorx-cluster dorx-postgres`

## Escalation
- On-call lead if RTO exceeds 5 minutes
- DBA team if data loss is suspected
