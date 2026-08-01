# BRIEFING — 2026-07-19T06:05:00Z

## Mission
Propose a detailed implementation strategy to decompose `client/src/pages/Login/index.tsx` and map out the file paths for the extracted components.

## 🔒 My Identity
- Archetype: Teamwork explorer
- Roles: Read-only investigation
- Working directory: `d:\Malek-3mk\proj\dorx\.agents\explorer_m2_login_1`
- Original parent: `4a210e73-58cc-4912-b882-19bf668da5ad`
- Milestone: Login Page Decomp

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- CODE_ONLY network mode

## Current Parent
- Conversation ID: `4a210e73-58cc-4912-b882-19bf668da5ad`
- Updated: not yet

## Investigation State
- **Explored paths**: `client/src/pages/Login/index.tsx`, `client/src/components/ui/animations/index.tsx`, `client/src/pages/Login/components/`
- **Key findings**: `Login/index.tsx` is 1320 lines. It has numerous inline components (`HeroDashboard`, `SystemsStack`, etc.) and data arrays containing JSX (`FEATURES`). The animations `Reveal` and `FadeUp` are already extracted into `@/components/ui/animations`.
- **Unexplored areas**: None required for this scope.

## Key Decisions Made
- `FEATURES` and `SYSTEMS_CARDS` should be moved to a new `data.tsx` file instead of the existing `constants.ts` because they contain JSX (`<BotPreviewPlaceholder />`).
- Tightly coupled child components like `SidebarItem` should live in the same file as their parent (`HeroDashboard.tsx`).

## Artifact Index
- `handoff.md` — Proposed architecture, implementation steps, and verification commands.
