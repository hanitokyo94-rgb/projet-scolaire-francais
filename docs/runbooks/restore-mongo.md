# Runbook: Restore MongoDB from S3 Backup

## Purpose
Restore MongoDB data from an S3 backup.

## Prerequisites
- `mongorestore` CLI installed (mongodump tools)
- `aws` CLI or `mc` client with S3 credentials
- Maintenance mode enabled

## Step-by-step Procedure

### 1. Enable maintenance mode
```bash
MAINTENANCE_MODE=true && docker compose restart dorx-api
```

### 2. List backups
```bash
aws s3 ls s3://$S3_BACKUP_BUCKET/mongo/ --recursive | tail -20
```

### 3. Download backup archive
```bash
BACKUP_FILE="mongo-backup-2026-05-20T03-00-00.tar.gz"
aws s3 cp "s3://$S3_BACKUP_BUCKET/mongo/$BACKUP_FILE" /tmp/mongo-backup.tar.gz
cd /tmp && tar -xzf mongo-backup.tar.gz
```

### 4. Stop app (optional — mongorestore can run live with care)
```bash
docker compose stop dorx-api dorx-bot
```

### 5. Restore
```bash
mongorestore \
  --uri="$MONGO_URI" \
  --db=dorx \
  --drop \
  /tmp/mongo-backup/dorx/
```

### 6. Verify collections
```bash
mongosh "$MONGO_URI" --eval "
  db = db.getSiblingDB('dorx');
  ['ai_conversations','audit_logs','usage_events'].forEach(c => {
    print(c + ': ' + db.getCollection(c).countDocuments());
  });
"
```

### 7. Restart
```bash
MAINTENANCE_MODE=false && docker compose up -d dorx-api dorx-bot
curl http://localhost:1096/health/ready
```

## Rollback
Use an earlier backup file. See `scripts/ops/backup-mongo.sh` for backup schedule.

## Escalation
- DBA team if data corruption spans multiple backups
- Use `scripts/ops/restore-mongo.sh` for automated restore
