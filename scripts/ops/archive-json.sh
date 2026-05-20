#!/usr/bin/env bash
# Archive JSON data files to archive/ directory (Phase 7 — cutover).
# This runs AFTER all data has been backfilled into MongoDB.
# JSON files are NEVER deleted — they are copied to archive/ with a timestamp.
#
# Usage: bash scripts/ops/archive-json.sh
#
set -euo pipefail

ARCHIVE_DIR="archive/$(date +%Y-%m-%d_%H-%M-%S)"
DATA_DIR="discord_bot/data"

mkdir -p "$ARCHIVE_DIR"

echo "[Archive] Copying $DATA_DIR → $ARCHIVE_DIR"

JSON_FILES=(
  "settings.json"
  "ticket-store.json"
  "level.json"
  "subs.json"
  "warn.json"
  "autorole.json"
  "custom-actions.json"
  "welcome.json"
  "protection.json"
  "charcters.json"
  "codes.json"
  "giveaway.json"
  "invites.json"
  "playlists.json"
  "role_backup.json"
  "setup-level.json"
)

COPIED=0
MISSING=0
for f in "${JSON_FILES[@]}"; do
  src="$DATA_DIR/$f"
  if [ -f "$src" ]; then
    cp "$src" "$ARCHIVE_DIR/$f"
    echo "  ✅ $f"
    COPIED=$((COPIED + 1))
  else
    echo "  ⚠️  $f — not found (skipped)"
    MISSING=$((MISSING + 1))
  fi
done

# Archive droxy subdirectory if present
if [ -d "$DATA_DIR/droxy" ]; then
  cp -r "$DATA_DIR/droxy" "$ARCHIVE_DIR/droxy"
  echo "  ✅ droxy/"
fi

echo ""
echo "[Archive] Done: $COPIED files copied, $MISSING missing"
echo "[Archive] Archive location: $ARCHIVE_DIR"
echo ""
echo "⚠️  IMPORTANT: Do NOT delete the original JSON files until you have"
echo "   verified the MongoDB backfill is complete and correct."
echo "   See docs/runbooks/json-archive.md for rollback instructions."
