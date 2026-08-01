# Scope: Feature Completeness

## Architecture
- Audit every feature visible in the admin panel (`/admin`) and dashboard pages.
- Verify UI features are connected to real backend endpoints and affect bot behavior or persist data.
- Dashboard analytics must show live API data.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Admin Panel Audit | Check all admin features and wire unconnected ones | none | BLOCKED: RESOURCE_EXHAUSTED |
| 2 | Dashboard Analytics | Ensure live data for analytics pages | 1 | PLANNED |
| 3 | Verification | Confirm bot behavior updates via IPC | 1, 2 | PLANNED |
