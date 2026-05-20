#!/usr/bin/env bash
# Phase 13 — Remove JsonXxxRepo classes after all entities reach CLOUD_ONLY
# Usage: bash scripts/migrate/remove-json-repos.sh [--force]
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()  { echo -e "${GREEN}[$(date -u +%H:%M:%S)]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
err()  { echo -e "${RED}[ERROR]${NC} $*"; }

FORCE="${1:-}"

# ── Safety checks ──────────────────────────────────────────────────────────
if [ "$FORCE" != "--force" ]; then
  log "Checking migration stages..."
  STILL_DUAL=$(grep "MIGRATION_STAGE.*=DUAL_WRITE" .env 2>/dev/null || true)
  STILL_JSON=$(grep "MIGRATION_STAGE.*=JSON_ONLY" .env 2>/dev/null || true)

  if [ -n "$STILL_DUAL" ] || [ -n "$STILL_JSON" ]; then
    err "Some entities are still in DUAL_WRITE or JSON_ONLY stage!"
    echo "$STILL_DUAL"
    echo "$STILL_JSON"
    echo ""
    warn "Set ALL entities to CLOUD_ONLY in .env first, then re-run with --force"
    echo ""
    warn "  for key in \$(grep -o 'MIGRATION_STAGE_[a-zA-Z_]*' .env); do"
    warn "    sed -i \"s/^\$key=.*/\$key=CLOUD_ONLY/\" .env"
    warn "  done"
    exit 1
  fi
fi

# ── Confirm ─────────────────────────────────────────────────────────────────
JSON_DIR="shared/repos/json"
ARCHIVE_DIR="archive/json-repos-$(date +%Y%m%d_%H%M%S)"

log "This will DELETE all JsonXxxRepo classes in $JSON_DIR/"
log "A backup will be saved to $ARCHIVE_DIR/"
echo ""
read -rp "Continue? (y/N) " confirm
if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
  log "Aborted."
  exit 0
fi

# ── Backup ──────────────────────────────────────────────────────────────────
mkdir -p "$ARCHIVE_DIR"
cp -r "$JSON_DIR" "$ARCHIVE_DIR/"
cp shared/repos/registry.ts "$ARCHIVE_DIR/"
log "Backup saved to $ARCHIVE_DIR/"

# ── Delete all JsonXxxRepo files ───────────────────────────────────────────
rm -f "$JSON_DIR"/json-*.ts
rm -f "$JSON_DIR"/json-*.test.ts
rm -f "$JSON_DIR"/json-store.ts
rm -f "$JSON_DIR"/json-store.test.ts
log "Deleted all JsonXxxRepo files from $JSON_DIR/"

# ── Update barrel export ───────────────────────────────────────────────────
cat > "$JSON_DIR/index.ts" << 'EOF'
export {};
EOF
log "Updated $JSON_DIR/index.ts to empty export"

# ── Update registry ────────────────────────────────────────────────────────
cat > shared/repos/registry.ts << 'REGEOF'
// Repository Registry — Phase 13: Cloud-Only
// All JsonXxxRepo classes have been removed.
// All entities use cloud DB repositories (PostgreSQL/MongoDB).
// See shared/repos/interfaces.ts for interface definitions.

export function createRegistry() {
  return {};
}
REGEOF
log "Updated shared/repos/registry.ts"

# ── Summary ────────────────────────────────────────────────────────────────
echo ""
log "=== Phase 13 Complete ==="
log "JsonXxxRepo classes backed up to: $ARCHIVE_DIR/"
log "JSON repos removed from: $JSON_DIR/"
log ""
log "Next steps:"
log "  1. Run 'npm run build' to verify no broken imports"
log "  2. Run 'npm run check' to verify TypeScript"
log "  3. Archive JSON data files: bash scripts/ops/archive-json.sh"
log "  4. Commit changes"
