#!/usr/bin/env bash
# Run all backfill scripts in sequence.
# Phase 6 — Cloud DB Migration
#
# Usage:
#   bash scripts/migrate/run-all-backfills.sh           # live run
#   bash scripts/migrate/run-all-backfills.sh --dry-run # dry run only
#
set -euo pipefail

DRY=${1:-}
RUNNER="npx tsx"

SCRIPTS=(
  "backfill-guild-settings.ts"
  "backfill-tickets.ts"
  "backfill-levels.ts"
  "backfill-subscriptions.ts"
  "backfill-warns.ts"
  "backfill-autorole.ts"
  "backfill-custom-actions.ts"
  "backfill-welcome.ts"
  "backfill-protection.ts"
  "backfill-character-personas.ts"
  "backfill-redeem-codes.ts"
  "backfill-streaming-subs.ts"
  "backfill-users.ts"
  "backfill-interactions.ts"
)

FAILED=0
for script in "${SCRIPTS[@]}"; do
  echo ""
  echo "▶  $script $DRY"
  if $RUNNER "scripts/migrate/$script" $DRY; then
    echo "   ✅ $script done"
  else
    echo "   ❌ $script FAILED"
    FAILED=$((FAILED + 1))
  fi
done

echo ""
if [ "$FAILED" -gt 0 ]; then
  echo "❌ $FAILED script(s) failed — check output above"
  exit 1
else
  echo "✅ All backfill scripts completed successfully"
fi
