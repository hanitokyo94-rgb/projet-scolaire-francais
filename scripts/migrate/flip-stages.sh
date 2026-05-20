#!/usr/bin/env bash
# Phase 7 Cutover — Flip Migration Stages from DUAL_WRITE → CLOUD_READS → CLOUD_ONLY
# Usage:
#   bash scripts/migrate/flip-stages.sh           # interactive
#   bash scripts/migrate/flip-stages.sh --dry-run  # preview only
#   bash scripts/migrate/flip-stages.sh --to=cloud_reads   # flip all to CLOUD_READS
#   bash scripts/migrate/flip-stages.sh --to=cloud_only    # flip all to CLOUD_ONLY
#   bash scripts/migrate/flip-stages.sh --entity=levels --to=cloud_reads  # single entity
set -euo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
log()  { echo -e "${GREEN}[$(date -u +%H:%M:%S)]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
err()  { echo -e "${RED}[ERROR]${NC} $*"; }

ENV_FILE="${ENV_FILE:-.env}"
DRY_RUN=false
TARGET_STAGE=""
SPECIFIC_ENTITY=""

# Parse args
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=true ;;
    --to=*) TARGET_STAGE="${arg#--to=}" ;;
    --entity=*) SPECIFIC_ENTITY="${arg#--entity=}" ;;
    --help|-h)
      echo "Usage: $0 [--dry-run] [--to=cloud_reads|cloud_only] [--entity=levels]"
      exit 0 ;;
  esac
done

if [ -z "$TARGET_STAGE" ] && [ "$DRY_RUN" = false ]; then
  echo "Which stage to flip to?"
  select s in "CLOUD_READS (app reads from DB, dual-writes)" "CLOUD_ONLY (app uses DB only, JSON retired)" "Cancel"; do
    case "$s" in
      *CLOUD_READS*) TARGET_STAGE="CLOUD_READS"; break ;;
      *CLOUD_ONLY*)  TARGET_STAGE="CLOUD_ONLY";  break ;;
      *) exit 0 ;;
    esac
  done
fi

if [ "$TARGET_STAGE" != "CLOUD_READS" ] && [ "$TARGET_STAGE" != "CLOUD_ONLY" ]; then
  err "Invalid stage: $TARGET_STAGE. Use cloud_reads or cloud_only."
  exit 1
fi

# Safety: CLOUD_ONLY requires all backfills to have run
if [ "$TARGET_STAGE" = "CLOUD_ONLY" ] && [ "$DRY_RUN" = false ]; then
  warn "⚠️  CLOUD_ONLY is a POINT OF NO RETURN for each entity."
  warn "    Make sure you have run: bash scripts/migrate/run-all-backfills.sh"
  warn "    And smoke test passed: npx tsx scripts/ops/smoke-test.ts --strict"
  echo ""
  read -rp "Are you sure you want to proceed? (yes/N) " confirm
  if [ "$confirm" != "yes" ]; then
    log "Aborted."
    exit 0
  fi
fi

# Get list of entities
if [ -n "$SPECIFIC_ENTITY" ]; then
  ENTITIES=("$SPECIFIC_ENTITY")
elif [ -f "$ENV_FILE" ]; then
  mapfile -t ENTITIES < <(grep -oP 'MIGRATION_STAGE_\K[^=]+' "$ENV_FILE" || true)
fi

if [ ${#ENTITIES[@]} -eq 0 ]; then
  # Fallback: known entities from the plan
  ENTITIES=(
    autoroles warns character_personas welcome_settings protection
    setup_levels levels custom_actions redeem_codes tickets
    subscriptions users balances ai_conversations
    guild_settings streaming_subscriptions usage transactions
  )
fi

log "=== Migration Stage Flip ==="
log "Target: $TARGET_STAGE"
log "Entities: ${#ENTITIES[@]}"
log "Env file: $ENV_FILE"
[ "$DRY_RUN" = true ] && warn "DRY RUN — no changes will be made"
echo ""

for entity in "${ENTITIES[@]}"; do
  key="MIGRATION_STAGE_${entity}"
  current=$(grep "^${key}=" "$ENV_FILE" 2>/dev/null || echo "not set")

  if [ "$DRY_RUN" = true ]; then
    echo "  $key: $current → $TARGET_STAGE"
  else
    if grep -q "^${key}=" "$ENV_FILE" 2>/dev/null; then
      sed -i "s/^${key}=.*/${key}=${TARGET_STAGE}/" "$ENV_FILE"
    else
      echo "${key}=${TARGET_STAGE}" >> "$ENV_FILE"
    fi
    echo "  ✅ $key → $TARGET_STAGE"
  fi
done

echo ""
if [ "$DRY_RUN" = true ]; then
  log "Dry run complete. Run without --dry-run to apply."
else
  log "Done! All entities flipped to $TARGET_STAGE."
  log "Restart the server to apply: fuser -k 1096/tcp && npm run dev"
  if [ "$TARGET_STAGE" = "CLOUD_ONLY" ]; then
    log ""
    warn "📌 Next step: Archive JSON files"
    echo "  bash scripts/ops/archive-json.sh"
    warn "📌 After 30 days: Remove JsonXxxRepo classes"
    echo "  bash scripts/migrate/remove-json-repos.sh --force"
  fi
fi
