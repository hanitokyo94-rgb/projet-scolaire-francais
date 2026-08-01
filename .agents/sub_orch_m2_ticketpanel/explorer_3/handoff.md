# Handoff Report: TicketPanel Decomposition

## Observation
- `TicketPanel.tsx` is a ~1,500 line monolithic React component handling 6 distinct steps of ticket panel configuration.
- It maintains all local state for configuration (`config`), UI state (`step`, `expandedOption`, etc.), and fetched guild data (`roles`, `channels`, `serverEmojis`).
- The component currently maps over an array `STEPS` (which contains 5 elements) for its tabs, but internally manages up to `step === 6` (Destination tab).
- Handlers like `updateEmbed`, `updateOption`, `updateQuestion`, `addReward`, etc., are defined inline and bloat the main component.

## Logic Chain
1. **Separation of Concerns**: Decomposing this into individual tab components will significantly reduce the size of `TicketPanel.tsx` and make each step easier to maintain.
2. **Context API**: Because the `config` state and guild data (`roles`, `channels`, etc.) are needed across all steps, moving them to a React Context (`TicketConfigProvider`) prevents deep prop-drilling.
3. **Tab Components**: We can create isolated components for each step (`TicketAppearanceTab`, `TicketOptionsTab`, `TicketPermissionsTab`, `TicketPointsTab`, `TicketFeaturesTab`, `TicketDestinationTab`) that consume the context.
4. **Shared Handlers**: Helper functions to update deeply nested config properties (like `updateOption`, `updateEmbed`) should also be provided by the context or custom hooks to keep tab components clean.

## Caveats
- Moving to Context will cause all tab components consuming the context to re-render when `config` changes. For a configuration panel, this performance impact is negligible, but it's something to be aware of.
- The `isDraftRestore` and auto-save effects should probably stay in the main provider/container, as they manage the global `config` state.
- The `STEPS` constant should likely be updated to include Step 6 if it's meant to be visible in the tabs, or left as is if Step 6 is intentionally treated as a distinct "finalize" screen.

## Conclusion
**Step-by-step fix strategy**:

1. **Create Context**: 
   - Create `client/src/pages/tickets/TicketConfigProvider.tsx`.
   - Move the `config`, `step`, and UI-related state (`isSaving`, etc.), along with the `useEffect` hooks for fetching `roles`, `channels`, `categories`, and `serverEmojis`, into this provider.
   - Expose these values and the update handlers (`updateOption`, `updateEmbed`, etc.) via a custom hook `useTicketConfig()`.

2. **Extract Tab Components**:
   - Create a `tabs/` subdirectory: `client/src/pages/tickets/tabs/`.
   - Create `TicketAppearanceTab.tsx` containing the UI for `step === 1`.
   - Create `TicketOptionsTab.tsx` containing the UI for `step === 2`.
   - Create `TicketPermissionsTab.tsx` for `step === 3`.
   - Create `TicketPointsTab.tsx` for `step === 4`.
   - Create `TicketFeaturesTab.tsx` for `step === 5`.
   - Create `TicketDestinationTab.tsx` for `step === 6`.
   - Replace the inline `step === X` checks in `TicketPanel.tsx` with these components.

3. **Refactor Main Panel**:
   - Update `TicketPanel.tsx` to serve purely as the layout shell (displaying the top tabs, auto-save badges, and navigation buttons).
   - Wrap `TicketPanel.tsx` (or its child routes) with the `TicketConfigProvider` or provide it at a higher route level.

## Verification Method
- After applying the refactoring, run the build using `npm run build` or the project's equivalent build command.
- Ensure there are no TypeScript errors.
- Start the dev server (`npm run dev`) and test creating/editing a ticket panel, verifying that data persists across tabs and that auto-save functionality still works.
