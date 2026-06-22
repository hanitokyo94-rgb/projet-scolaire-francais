# Run all backfill scripts in sequence.
# Phase 6 — Cloud DB Migration
#
# Usage:
#   .\scripts\migrate\run-all-backfills.ps1           # live run
#   .\scripts\migrate\run-all-backfills.ps1 --dry-run # dry run only

$Dry = $args[0]

$Scripts = @(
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

$Failed = 0
foreach ($script in $Scripts) {
  $scriptPath = "scripts/migrate/$script"
  Write-Host ""
  if ($Dry) {
    Write-Host ">>> Run: $script $Dry" -ForegroundColor Cyan
  } else {
    Write-Host ">>> Run: $script" -ForegroundColor Cyan
  }

  if (-not (Test-Path $scriptPath)) {
    Write-Host "   [SKIP] Skipping: $script (File not found)" -ForegroundColor Yellow
    continue
  }

  if ($Dry) {
    npx tsx $scriptPath $Dry
  } else {
    npx tsx $scriptPath
  }

  if ($LASTEXITCODE -eq 0) {
    Write-Host "   [OK] $script done" -ForegroundColor Green
  } else {
    Write-Host "   [FAIL] $script FAILED" -ForegroundColor Red
    $Failed++
  }
}

Write-Host ""
if ($Failed -gt 0) {
  Write-Host "[FAIL] $Failed script(s) failed - check output above" -ForegroundColor Red
  exit 1
} else {
  Write-Host "[OK] All backfill scripts completed successfully" -ForegroundColor Green
}
