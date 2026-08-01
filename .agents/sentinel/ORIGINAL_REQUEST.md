# Original User Request

## Initial Request — 2026-07-19T08:30:49+03:00

Full-stack production refactoring of the **Dorx Discord Bot** project. This is a live production bot with a web dashboard — the refactoring must preserve all existing functionality while restructuring both backend and frontend for professional quality, maintainability, and extensibility.

Working directory: `d:\Malek-3mk\proj\dorx`
Integrity mode: development

### Technology Context

| Layer | Stack |
|-------|-------|
| Backend | Express.js (TypeScript), MongoDB + PostgreSQL + Redis |
| Frontend | React 18, Vite, Wouter, TanStack Query, Tailwind CSS, Radix UI |
| Bot | discord.js (JavaScript), forked child process communicating via IPC |
| Languages | Arabic (ar), English (en), French (fr) |

### Current Issues
- Route files mix routing, business logic, and data access (e.g. `ai-agent.routes.ts` at 96KB)
- No consistent API response format or centralized error handling
- 20+ frontend files exceed 300 lines (largest: `TicketPanel.tsx` at 1413 lines)
- Translation is done with inline `_(ar, en, fr?)` calls with hardcoded strings — no JSON locale files
- Scattered design patterns — components duplicated across pages with varying styles
- Some dashboard features may be UI-only without actual backend/bot wiring
- `App.tsx` is 738 lines containing routing, layout, header, and guards in one file

---

## Requirements

### R1. Backend Restructuring (Separation of Concerns)
Restructure the Express backend (`server/`) so that large route files are split into clean layers: **routes** (HTTP handling only) → **controllers** (request/response logic) → **services** (business logic) → **repositories** (data access). Unify error handling with a centralized error-handling middleware that produces a consistent API response format across all endpoints. Extract any duplicated logic into shared services/utilities. Standardize naming conventions across all files. Ensure the admin dashboard's config changes propagate to the bot via the existing IPC mechanism in real-time (within ~10 seconds) without requiring manual restarts unless technically unavoidable.

### R2. Frontend Design System & Shared Component Library
Establish a unified design system: define design tokens (CSS variables or theme config) for colors, typography, spacing, border-radii, shadows, and use them everywhere. Build a shared, reusable component library (Button, Input, Modal/Dialog, Table, Card, Toggle/Switch, Badge, Select, Form elements, etc.) that every page uses — eliminate ad-hoc duplicated UI elements. Enforce the existing dark theme consistently across all dashboard pages with zero exceptions. Standardize the dashboard layout (Sidebar / Header / Content) so every page uses the same layout shell.

### R3. Large Page Decomposition
Split every UI file exceeding 300 lines into a dedicated page directory (e.g., `pages/Tickets/index.tsx` + `TicketList.tsx` + `TicketForm.tsx` + `TicketRow.tsx` + `hooks/` + `types/`). Separate logic (hooks/state management) from presentation (UI/JSX) in every decomposed page. Each sub-component must be self-contained and understandable independently. Apply the exact same decomposition pattern uniformly across all large pages — not just one. The following files are known to be over 300 lines and must all be decomposed:

- `TicketPanel.tsx` (1413), `Login/index.tsx` (1326), `app-sidebar.tsx` (1078)
- `ai-chat-assistant.tsx` (994), `EmbedEditor.tsx` (920), `custom-actions/index.tsx` (838)
- `Permissions/index.tsx` (770), `App.tsx` (738), `Applications/index.tsx` (728)
- `sidebar.tsx` (673), `subscriptions/index.tsx` (603), `MessageEditor.tsx` (585)
- `Settings/index.tsx` (548), `ImagePreview.tsx` (543), `character-ai/index.tsx` (513)
- `Docs/content.tsx` (497), `useAdminApi.ts` (484), `scheduler/index.tsx` (480)
- `Serverlevel/index.tsx` (463), and all AdminPanel tab components (300-424 lines each)

### R4. Unified i18n System
Replace the current inline `_(ar, en, fr?)` translation pattern with a proper JSON-based locale system. Create a `client/src/locales/` directory structure with per-page translation files:
```
locales/ar/tickets.json, locales/en/tickets.json, locales/fr/tickets.json
locales/ar/dashboard.json, locales/en/dashboard.json, locales/fr/dashboard.json
... (same pattern for all pages)
```
Every visible string in the UI — including error messages, alerts, placeholders, tooltips — must go through the translation system. The system must be extensible: adding a new language requires only adding JSON files to `locales/<lang>/`, with zero changes to component source code. Refactor the existing `useTranslation` hook to load from JSON locale files instead of accepting inline strings.

### R5. Feature Completeness & Live Data Verification
Audit every feature visible in the admin panel (`/admin`) and all dashboard pages. Verify that each feature is actually connected to a working backend endpoint and that the endpoint actually affects bot behavior or persists data correctly. Any feature that exists in the UI but is not wired to real functionality must be fully integrated (bot + backend + database). Dashboard overview and analytics pages must display real, live data from the API — not hardcoded or static placeholder data. The bot must behave according to settings saved from the admin dashboard with no disconnect between configuration UI and actual bot behavior.

### R6. Basic Test Coverage
Write basic automated tests (using the existing `vitest` setup) covering:
- API endpoint smoke tests (each route returns expected response format)
- Critical business logic services (subscription, billing, permissions)
- Build verification (project compiles without errors)

---

## Acceptance Criteria

### Backend Quality
- [ ] No route file contains mixed routing + business logic + data access in the same function — each layer has clear separation
- [ ] Every API endpoint returns responses in a consistent format (e.g., `{ success: boolean, data?: any, error?: string }`)
- [ ] A centralized error-handling middleware catches and formats all errors — no unhandled promise rejections leak to clients
- [ ] Changing a setting via the admin dashboard API is reflected in bot behavior within 10 seconds without manual restart
- [ ] No duplicate utility functions exist across route files — shared logic is in a common services/utils layer
- [ ] Naming conventions (camelCase for variables/functions, PascalCase for types/classes) are consistent across all backend files

### Frontend Design Consistency
- [ ] A design-tokens file (CSS variables or Tailwind config extension) defines all colors, spacing, typography and is referenced by all components
- [ ] Every dashboard page uses the same standardized Sidebar/Header/Content layout shell — no page defines its own custom layout
- [ ] A shared component library directory exists with at minimum: Button, Input, Modal/Dialog, Table, Card, Toggle/Switch, Badge, Select components — and every page uses these shared components
- [ ] Dark theme is applied consistently on every page — zero visible light-theme styling leaks

### Page Decomposition
- [ ] No single `.tsx` file in `client/src/pages/` or `client/src/components/` exceeds 300 lines
- [ ] Every decomposed page has its own directory with `index.tsx` + sub-components + `hooks/` + `types/` as applicable
- [ ] Logic hooks (data fetching, state management) are in separate files from presentation components in every large page
- [ ] All 20+ files listed in R3 have been decomposed following the same structural pattern

### i18n System
- [ ] A `client/src/locales/` directory exists with per-page JSON files for Arabic (ar), English (en), and French (fr)
- [ ] Zero hardcoded UI strings remain in any `.tsx` page or component file — all visible text goes through the translation system
- [ ] The `useTranslation` hook loads translations from JSON locale files, not inline string arguments
- [ ] Adding a fourth language (e.g., Spanish) requires only adding `locales/es/*.json` files — zero changes to component code

### Feature Completeness
- [ ] Every toggle, form, and setting in the admin panel (`/admin`) successfully persists to the database AND affects actual bot behavior
- [ ] Dashboard overview/analytics pages show real live data fetched from the API — not hardcoded or static placeholder values
- [ ] No UI-only features exist — every interactive element triggers a real backend operation
- [ ] A brief changelog documents any features that were found disconnected and have been wired up

### Testing & Build
- [ ] Basic vitest smoke tests exist for API endpoints (at least 1 test per route module verifying response format)
- [ ] Critical service logic has unit tests (subscription, billing, permissions — at least 3 test files)
- [ ] `npm run build` completes successfully with zero errors
- [ ] `npm run dev` starts the dev server successfully
- [ ] `npm run check` (TypeScript type check) passes with zero errors

### Delivery
- [ ] All files are complete — no stubs, `// TODO` markers, or placeholder implementations for core functionality
- [ ] Free-tier infrastructure is preserved — no new paid service dependencies added
- [ ] No existing functionality is broken or removed — the project is fully backward compatible

---

## Verification Plan

### Automated Verification
```bash
# 1. TypeScript compilation
npm run check

# 2. Build verification
npm run build

# 3. Run tests
npx vitest run

# 4. Dev server starts
npm run dev
```

### Structural Verification (can be scripted)
```bash
# No .tsx file over 300 lines in pages/ or components/
find client/src/pages client/src/components -name "*.tsx" | xargs wc -l | awk '$1 > 300 {print}'

# Locales directory exists with expected structure
ls client/src/locales/ar/ client/src/locales/en/ client/src/locales/fr/

# No hardcoded translation calls remaining
grep -r "_(\"" client/src/pages/ client/src/components/ | wc -l  # should be 0
```

### Manual Verification
- Start the dev server and navigate every dashboard page to confirm no visual regressions
- Toggle settings in the admin panel and verify the bot responds accordingly
- Switch between Arabic, English, and French languages and verify all text translates correctly
- Check that the admin panel displays real data (guild counts, user counts, subscription stats)
