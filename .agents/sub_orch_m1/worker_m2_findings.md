# Explorer Findings Synthesis

## Consensus
- Create `client/src/components/ui/section-card.tsx` to standardize `colors.card` and `colors.border` usage.
- Move the existing `client/src/components/dashboard/SectionCard.tsx` to `client/src/components/ui/section-card.tsx` to preserve its features (`title`, `description`, `icon`, `actions`, `accent`) and avoid breaking existing consumers.
- Update all existing import paths that point to `components/dashboard/SectionCard` to point to `@/components/ui/section-card`.
- Delete the old file `components/dashboard/SectionCard.tsx`.
- Refactor at least the following files to use the new `<SectionCard>` instead of inline `style={{ background: colors.card, border: \`1px solid ${colors.border}\` }}`:
  - `client/src/components/dashboard/ServerWelcome.tsx` (if it exists and has inline styles)
  - `client/src/components/dashboard/RuleCard.tsx` (if it exists)
  - `client/src/pages/Billing/components/OverviewTab.tsx` (if it exists)

## Constraints
- Do not break existing features of `SectionCard`.
- Verify the build via `npm run build` inside `client/`.
- Ensure proper use of `useAppTheme()` to get `colors.card` and `colors.border`.
