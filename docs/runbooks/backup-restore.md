# Backup & Restore Runbook

**Phase 8 — Cloud DB Migration**

## MongoDB Backups

Backups run daily at 03:00 UTC via BullMQ `cleanup` queue job `daily-backup`.
They can also be triggered manually.

### Manual Backup

```bash
# Ensure env vars are set (MONGO_URI, S3_*, etc.)
bash scripts/ops/backup-mongo.sh
```

The script will:
1. Run `mongodump` against `MONGO_URI`
2. Compress the dump to a `.tar.gz` archive
3. Upload to `$S3_BACKUP_BUCKET/mongo/<timestamp>.tar.gz`
4. Clean up local temp files

### Restore

```bash
# List available backups (using mc)
mc ls backup/dorx-backups/mongo/

# Restore a specific backup
bash scripts/ops/restore-mongo.sh mongo/2025-01-15_03-00-00.tar.gz
```

> **Warning:** Restore with `--drop` will replace existing collections.
> Always verify data integrity after restore.

---

## PostgreSQL Backups

```bash
# Backup
pg_dump "$DATABASE_URL" | gzip > /tmp/postgres-backup.sql.gz

# Restore
gunzip -c /tmp/postgres-backup.sql.gz | psql "$DATABASE_URL"
```

---

## Local MinIO (Dev)

```bash
# Start with docker-compose
docker-compose up minio minio-init

# Access MinIO Console: http://localhost:9001
# User: dorx_minio / Password: dorx_minio_dev
```

---

## Production

- Use MongoDB Atlas automated backups (point-in-time recovery)
- Use AWS S3 versioning + lifecycle policies for backup retention
- Keep at least 7 daily + 4 weekly backups
- Test restores monthly in a staging environment

---

## Backup Retention Policy

| Frequency | Retention |
|-----------|-----------|
| Daily     | 7 days    |
| Weekly    | 4 weeks   |
| Monthly   | 3 months  |
