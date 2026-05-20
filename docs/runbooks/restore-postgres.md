# Runbook: Restore PostgreSQL from S3 Backup (PITR)

## Purpose
Restore PostgreSQL data from an S3 backup in the event of data loss.

## Prerequisites
- `aws` CLI or `mc` (MinIO client) configured with S3 credentials
- `pg_restore` installed
- Maintenance mode enabled (MAINTENANCE_MODE=true)
- Target database accessible

## Step-by-step Procedure

### 1. Enable maintenance mode
```bash
# Set in .env or via Doppler
MAINTENANCE_MODE=true
docker compose restart dorx-api
```

### 2. List available backups
```bash
aws s3 ls s3://$S3_BACKUP_BUCKET/postgres/ --recursive | tail -20
# OR with MinIO:
mc ls local/dorx-backups/postgres/
```

### 3. Download the desired backup
```bash
BACKUP_FILE="postgres-backup-2026-05-20T03:00:00.dump"
aws s3 cp "s3://$S3_BACKUP_BUCKET/postgres/$BACKUP_FILE" /tmp/pg-restore.dump
```

### 4. Stop the application
```bash
docker compose stop dorx-api dorx-bot
```

### 5. Restore (custom format)
```bash
pg_restore \
  --host=$PG_HOST \
  --port=5432 \
  --username=dorx \
  --dbname=dorx \
  --no-owner \
  --clean \
  --if-exists \
  /tmp/pg-restore.dump
```

### 6. Verify row counts
```bash
psql $DATABASE_URL -c "SELECT 'users' AS tbl, COUNT(*) FROM users UNION ALL SELECT 'subscriptions', COUNT(*) FROM subscriptions UNION ALL SELECT 'transactions', COUNT(*) FROM transactions;"
```

### 7. Restart application
```bash
MAINTENANCE_MODE=false docker compose up -d dorx-api dorx-bot
curl http://localhost:1096/health/ready
```

## Rollback
If restore worsens the situation, restore from a more recent backup timestamp.

## Escalation
- DBA team if WAL-based PITR is needed for sub-minute recovery
