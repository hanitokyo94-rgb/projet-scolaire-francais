# Scope: Frontend Refactoring

## Architecture
- Define design tokens, shared component library (`Button`, etc.).
- Decompose `.tsx` files > 300 lines.
- Replace inline `_(ar, en)` with JSON file lookups.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Design System | Setup tokens and UI primitives | none | DONE |
| 2 | Page Decomp - Phase 1 | Decompose TicketPanel, Login, Sidebar, Chat | 1 | IN_PROGRESS |
| 3 | Page Decomp - Phase 2 | Decompose other large files | 2 | PLANNED |
| 4 | Unified i18n | Refactor useTranslation and migrate strings | 3 | PLANNED |
