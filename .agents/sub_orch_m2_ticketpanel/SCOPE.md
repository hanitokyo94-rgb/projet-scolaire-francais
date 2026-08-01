# Scope: TicketPanel Decomposition

## Architecture
- Decompose `pages/tickets/TicketPanel.tsx` (1413 lines).
- Extract inline tab contents into `TicketAppearanceTab.tsx`, `TicketOptionsTab.tsx`, etc.
- Move the monolithic state to a `TicketConfigProvider` context.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | TicketPanel Decomp | Run Explorer -> Worker -> Reviewer cycle to decompose TicketPanel.tsx | none | DONE |
