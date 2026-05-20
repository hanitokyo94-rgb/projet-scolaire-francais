# JSON Archive & Rollback Runbook

**Phase 7 — Cloud DB Migration Cutover**

## Overview

This runbook describes how to archive the legacy JSON data files, verify the MongoDB backfill, and roll back if needed.

---

## Pre-Archive Checklist

Before running the archive script, ensure:

- [ ] All backfill scripts have completed without errors (`bash scripts/migrate/run-all-backfills.sh`)
- [ ] Smoke test passes (`npx ts-node scripts/ops/smoke-test.ts --strict`)
- [ ] Migration stage is set to `cloud_reads` and validated for at least 24 hours
- [ ] A recent MongoDB Atlas snapshot (or `mongodump`) is available
- [ ] The discord bot is **NOT** actively writing to JSON (maintenance mode enabled or bot stopped)

---

## Archiving

```bash
# 1. Enable maintenance mode (stops new writes)
MAINTENANCE_MODE=true  # set in .env or environment

# 2. Run final backfill to catch any last-minute writes
bash scripts/migrate/run-all-backfills.sh

# 3. Validate data with smoke test
npx ts-node scripts/ops/smoke-test.ts --strict

# 4. Archive JSON files (copy to archive/, originals untouched)
bash scripts/ops/archive-json.sh

# 5. Advance migration stage to cloud_only (edit shared/migration/migration.ts)
# 6. Restart services
# 7. Disable maintenance mode
```

---

## Rollback

If issues arise after cutover:

```bash
# 1. Enable maintenance mode
# 2. Revert migration stage back to dual_write or json_only
#    in shared/migration/migration.ts
# 3. Restore JSON files from archive/
cp archive/<TIMESTAMP>/settings.json discord_bot/data/settings.json
cp archive/<TIMESTAMP>/ticket-store.json discord_bot/data/ticket-store.json
# ... repeat for all files

# 4. Restart services
# 5. Disable maintenance mode
```

---

## Archive Structure

```
archive/
└── YYYY-MM-DD_HH-MM-SS/
    ├── settings.json
    ├── ticket-store.json
    ├── level.json
    ├── subs.json
    ├── warn.json
    ├── autorole.json
    ├── custom-actions.json
    ├── welcome.json
    ├── protection.json
    ├── charcters.json
    ├── codes.json
    └── droxy/
```

---

## Notes

- JSON files are **never deleted**; they are only copied to `archive/`
- The `archive/` directory is gitignored (contains live data)
- After successful cutover and a 30-day grace period, you may safely delete the archive
