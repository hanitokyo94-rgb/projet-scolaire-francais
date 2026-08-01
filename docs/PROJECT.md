# Project: Dorx Discord Bot Refactoring

## Architecture
- Backend: Express.js (TypeScript), MongoDB + PostgreSQL + Redis
- Frontend: React 18, Vite, Wouter, TanStack Query, Tailwind CSS, Radix UI
- Bot: discord.js (JavaScript), child process IPC
- Interfaces: API must return `{ success, data?, error? }`

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Exploration | Map codebase structure | none | DONE |
| 2 | Backend Restructuring | Extract routes to Controller/Service/Repo layers | 1 | IN_PROGRESS |
| 3 | Frontend Design System | Create tokens and shared components library | 1 | IN_PROGRESS |
| 4 | Page Decomposition | Split 32+ large .tsx files into directories | 1 | IN_PROGRESS |
| 5 | Unified i18n | Extract hardcoded translation to locales JSON | 1 | IN_PROGRESS |
| 6 | Feature Completeness | Wire UI to Backend endpoints & bot IPC | 2, 4 | PLANNED |
| 7 | Tests | Vitest smoke & unit tests | 6 | PLANNED |

## Interface Contracts
### Client ↔ Server
- Server responses match `{ success: boolean, data?: any, error?: string }`
### Server ↔ Bot
- IPC messaging for config changes within 10s

## Code Layout
- `client/src/pages/`
- `client/src/components/`
- `client/src/locales/ar|en|fr/`
- `server/src/routes/`
- `server/src/controllers/`
- `server/src/services/`
- `server/src/repositories/`
