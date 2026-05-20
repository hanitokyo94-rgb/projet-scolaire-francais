#!/usr/bin/env bash
# MongoDB Restore — Phase 8, Cloud DB Migration
# Downloads a backup from S3/MinIO and runs mongorestore.
#
# Usage:
#   bash scripts/ops/restore-mongo.sh <backup-key>
#
# Example:
#   bash scripts/ops/restore-mongo.sh mongo/2025-01-15_03-00-00.tar.gz
#
set -euo pipefail

BACKUP_KEY="${1:-}"
if [ -z "$BACKUP_KEY" ]; then
    echo "Usage: $0 <backup-key>"
    echo "  e.g. $0 mongo/2025-01-15_03-00-00.tar.gz"
    exit 1
fi

MONGO_URI="${MONGO_URI:-mongodb://dorx:dorx_dev@localhost:27017/dorx?authSource=admin}"
S3_ENDPOINT="${S3_ENDPOINT:-http://localhost:9000}"
S3_BUCKET="${S3_BACKUP_BUCKET:-dorx-backups}"
S3_ACCESS_KEY="${S3_ACCESS_KEY:-dorx_minio}"
S3_SECRET_KEY="${S3_SECRET_KEY:-dorx_minio_dev}"

TIMESTAMP=$(date +%Y-%m-%d_%H-%M-%S)
ARCHIVE="/tmp/dorx-restore-${TIMESTAMP}.tar.gz"
RESTORE_DIR="/tmp/dorx-restore-${TIMESTAMP}"

echo "[Restore] Downloading s3://$S3_BUCKET/$BACKUP_KEY"

if command -v mc &>/dev/null; then
    mc alias set backup "$S3_ENDPOINT" "$S3_ACCESS_KEY" "$S3_SECRET_KEY" --quiet
    mc cp "backup/$S3_BUCKET/$BACKUP_KEY" "$ARCHIVE"
elif command -v aws &>/dev/null; then
    AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" \
    AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY" \
    aws s3 cp "s3://$S3_BUCKET/$BACKUP_KEY" "$ARCHIVE" \
        --endpoint-url "$S3_ENDPOINT" --no-progress
else
    echo "[Restore] ❌ Neither 'mc' nor 'aws' found — cannot download backup"
    exit 1
fi

echo "[Restore] Extracting $ARCHIVE"
mkdir -p "$RESTORE_DIR"
tar -xzf "$ARCHIVE" -C "$RESTORE_DIR"

# Find the dump directory inside the extracted archive
DUMP_DIR=$(find "$RESTORE_DIR" -maxdepth 2 -type d -name "dorx" | head -1 || echo "")
if [ -z "$DUMP_DIR" ]; then
    DUMP_DIR=$(find "$RESTORE_DIR" -maxdepth 2 -mindepth 1 -type d | head -1)
fi

echo "[Restore] Running mongorestore from $DUMP_DIR"
echo "⚠️  This will restore INTO the existing database. Data may be overwritten."
read -p "Proceed? (yes/no): " confirm
if [ "$confirm" != "yes" ]; then
    echo "[Restore] Aborted"
    exit 1
fi

mongorestore --uri="$MONGO_URI" --dir="$DUMP_DIR" --drop --quiet
echo "[Restore] ✅ Restore complete"

# Cleanup
rm -rf "$RESTORE_DIR" "$ARCHIVE"
echo "[Restore] Temp files cleaned"
