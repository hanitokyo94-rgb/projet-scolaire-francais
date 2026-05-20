#!/usr/bin/env bash
# MongoDB Backup — Phase 8, Cloud DB Migration
# Creates a mongodump and uploads to S3/MinIO backup bucket.
#
# Usage:
#   bash scripts/ops/backup-mongo.sh
#
# Required env vars:
#   MONGO_URI           — MongoDB connection URI
#   S3_ENDPOINT         — MinIO/S3 endpoint (optional for AWS)
#   S3_BACKUP_BUCKET    — target S3 bucket (default: dorx-backups)
#   S3_ACCESS_KEY       — S3 access key
#   S3_SECRET_KEY       — S3 secret key
#
set -euo pipefail

MONGO_URI="${MONGO_URI:-mongodb://dorx:dorx_dev@localhost:27017/dorx?authSource=admin}"
S3_ENDPOINT="${S3_ENDPOINT:-http://localhost:9000}"
S3_BUCKET="${S3_BACKUP_BUCKET:-dorx-backups}"
S3_ACCESS_KEY="${S3_ACCESS_KEY:-dorx_minio}"
S3_SECRET_KEY="${S3_SECRET_KEY:-dorx_minio_dev}"

TIMESTAMP=$(date +%Y-%m-%d_%H-%M-%S)
DUMP_DIR="/tmp/dorx-backup-${TIMESTAMP}"
ARCHIVE="/tmp/dorx-backup-${TIMESTAMP}.tar.gz"

echo "[Backup] Starting MongoDB dump → $DUMP_DIR"
mongodump --uri="$MONGO_URI" --out="$DUMP_DIR" --quiet
echo "[Backup] Dump complete"

echo "[Backup] Compressing → $ARCHIVE"
tar -czf "$ARCHIVE" -C "$(dirname $DUMP_DIR)" "$(basename $DUMP_DIR)"

SIZE=$(du -sh "$ARCHIVE" | cut -f1)
echo "[Backup] Archive size: $SIZE"

# Upload with mc (MinIO client) if available, else aws CLI
if command -v mc &>/dev/null; then
    mc alias set backup "$S3_ENDPOINT" "$S3_ACCESS_KEY" "$S3_SECRET_KEY" --quiet
    mc cp "$ARCHIVE" "backup/$S3_BUCKET/mongo/${TIMESTAMP}.tar.gz"
    echo "[Backup] Uploaded via mc to $S3_BUCKET/mongo/${TIMESTAMP}.tar.gz"
elif command -v aws &>/dev/null; then
    AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" \
    AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY" \
    aws s3 cp "$ARCHIVE" "s3://$S3_BUCKET/mongo/${TIMESTAMP}.tar.gz" \
        --endpoint-url "$S3_ENDPOINT" --no-progress
    echo "[Backup] Uploaded via aws CLI to $S3_BUCKET/mongo/${TIMESTAMP}.tar.gz"
else
    echo "[Backup] ⚠️  Neither 'mc' nor 'aws' found — archive left at $ARCHIVE"
fi

# Cleanup temp files
rm -rf "$DUMP_DIR"
[ -f "$ARCHIVE" ] && rm -f "$ARCHIVE" && echo "[Backup] Temp files cleaned"

echo "[Backup] ✅ Done: $TIMESTAMP"
