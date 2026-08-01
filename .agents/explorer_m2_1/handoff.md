# Handoff Report: Unified Section Card

## 1. Observation
- Investigated the `colors` token format across `client/src/`. It is provided by the `useAppTheme()` hook (`const { isDark, colors } = useAppTheme();`).
- Widespread inline styling boilerplate `style={{ background: colors.card, border: \`1px solid ${colors.border}\` }}` is used in multiple files, notably:
  - `client/src/ServerWelcome.tsx`
  - `client/src/pages/Permissions/index.tsx`
  - `client/src/pages/Protection/components/*.tsx`
- Discovered that a component matching this exact requirement already exists at `client/src/components/dashboard/SectionCard.tsx` and is exported via `client/src/components/dashboard/index.ts`. It is already used by `Applications`, `AutoSystems`, `CustomizeMsg`, and `Welcome` pages.

## 2. Logic Chain
- The widespread use of inline styles for cards confirms the need for a unified wrapper component as scoped in Milestone 2.
- Since `client/src/components/dashboard/SectionCard.tsx` already implements the correct `colors.card` and `colors.border` logic using `useAppTheme`, the goal is to centralize it into the `ui` folder (`components/ui/section-card.tsx`) to follow the design system architecture.
- Moving it directly would break existing pages importing from `@/components/dashboard`. We must re-export it from the dashboard index to maintain backwards compatibility during the refactoring process.
- The remaining manual inline styled `div`s should then be replaced with the new `<SectionCard>` component.

## 3. Caveats
- I did not inspect every single file with `colors.card` (there are over 50). The implementer should prioritize major standalone files like `ServerWelcome.tsx`, `Permissions/index.tsx`, and `Protection/*`.
- `SectionCard` from the dashboard directory currently includes some dashboard-specific props (like `accent` with a brand color border, and `title`/`description` sub-headers). It is safe to keep these in the UI component as they are generic enough for general use.

## 4. Conclusion
**Proposed Implementation Strategy:**
1. **Create/Move File:** Move the contents of `client/src/components/dashboard/SectionCard.tsx` to the target location: `client/src/components/ui/section-card.tsx`.
2. **Update Dashboard Export:** Update `client/src/components/dashboard/index.ts` to export `SectionCard` from the new UI path (`export { SectionCard } from "@/components/ui/section-card";`), ensuring we don't break existing imports.
3. **Refactor Inline Styles:** Update key target files to use `<SectionCard>` instead of manual `div`s with inline styles. Prime targets include:
   - `client/src/ServerWelcome.tsx`
   - `client/src/pages/Permissions/index.tsx`
   - `client/src/pages/Protection/components/AutoRestoreSection.tsx` (and other protection components)

## 5. Verification Method
- **Static Check:** Run `rg "style=\{\{ background: colors.card"` in `client/src/` and ensure the occurrences in the targeted files are replaced by `<SectionCard>`.
- **Build Check:** Run `cd client && npm run build` to ensure no import paths are broken and the app compiles successfully.
