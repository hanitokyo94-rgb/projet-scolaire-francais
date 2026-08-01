# Scope: Backend Restructuring

## Architecture
- Extract `server/routes/*.ts` into `server/controllers/`, `server/services/`, and `server/repositories/`.
- Ensure centralized error handling middleware.
- Ensure API returns `{ success, data?, error? }`.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Setup Layers | Create base controller/service/repo/middleware | none | DONE |
| 2 | Refactor ai-agent | Restructure ai-agent.routes.ts | 1 | DONE |
| 3 | Refactor others | Restructure subscription, billing, admin routes | 1 | IN_PROGRESS |
