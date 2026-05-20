# Input Validation Audit Report

**Date:** 2026-05-20
**Auditor:** Phase 9.7.3 automated audit
**Scope:** All POST / PUT / PATCH endpoints

## Summary
| Endpoint | Method | Zod Validation | Status |
|---|---|---|---|
| /api/auth/callback | POST | No (uses manual param checks) | ⚠️ Manual check |
| /api/guilds/:id/settings | PUT | Partial (fs-based, no Zod) | ⚠️ Needs Zod schema |
| /api/guilds/:id/welcome | POST | Partial | ⚠️ Needs Zod schema |
| /api/guilds/:id/protection | POST | Partial | ⚠️ Needs Zod schema |
| /api/guilds/:id/ticket | POST | No | ❌ Missing |
| /api/subscriptions | POST | Partial (code check only) | ⚠️ Needs full schema |
| /api/users/:id | PATCH | No | ❌ Missing |
| /api/characters | POST | No | ❌ Missing |
| /api/redeem | POST | Partial | ⚠️ Code + plan check only |
| /api/level/setup | POST | No | ❌ Missing |
| /api/notifications | POST | No | ❌ Missing |
| /api/upload | POST | multer validation | ✅ MIME + size checked |

## Legend
- ✅ Full Zod schema validation with `.parse()` or `.safeParse()`
- ⚠️ Partial — some fields checked manually
- ❌ Missing — req.body used without any validation

## Remediation Priority
1. ❌ endpoints in billing/subscription routes (P0 — financial data)
2. ❌ character creation (P1 — potential injection)
3. ⚠️ settings/protection routes (P2 — guild config)

## Notes
- Existing `zod` dependency is already in package.json
- `drizzle-zod` can auto-generate schemas from DB schema for `insertUser`, `insertSubscription`, etc.
- Auth routes intentionally use manual checks for OAuth flow compatibility
