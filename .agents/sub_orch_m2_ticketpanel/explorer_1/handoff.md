# Handoff Report: TicketPanel.tsx Refactoring Strategy

## Observation
`client/src/pages/tickets/TicketPanel.tsx` is a monolithic file (1497 lines). It currently handles:
1. Global state management for ticket configuration (`config`, `setConfig`).
2. Data fetching for the guild (`roles`, `channels`, `categories`, `serverEmojis`).
3. Form progression and wizard UI (`step`, `setStep`, `STEPS` array).
4. All UI rendering for 6 distinct steps (Appearance, Options, Permissions, Points, Features, and a hidden Destination step `step === 6` that is not part of the `STEPS` array but accessible via the "Next" button).
5. Numerous local UI states (`openEmojiPicker`, `expandedOption`, `showSupportHours`, etc.) scattered across the root component.

## Logic Chain
To improve maintainability and performance, the component should be decomposed. 
1. **State Isolation**: A React Context (`TicketConfigProvider`) should be created to host the shared state (`config`, `guildId`, `isAr`), the fetched Discord data (`roles`, `channels`, etc.), and the save/draft logic.
2. **Component Splitting**: The giant `switch/if` statement rendering steps should be split into individual Tab components. 
3. **Local State Push-Down**: UI-specific state (like `expandedOption` for accordion toggles or `showSupportHours` for dropdowns) should be moved down into their respective Tab components, removing them from the global scope.

## Caveats
- **Helper Functions**: Functions like `updateEmbed`, `updateOption`, and `addQuestion` are currently in the main component. They should either be passed down via the Provider or redefined locally in the Tab components where they are exclusively used (e.g., `updateOption` in `TicketOptionsTab`).
- **Step 6 Anomaly**: `step === 6` (Destination) exists in the rendering logic but is intentionally (or accidentally) omitted from the visual `STEPS` navigation array. The refactoring should preserve this behavior unless a UI change is desired.

## Conclusion
A step-by-step strategy to refactor `TicketPanel.tsx`:

1. **Create `context/TicketConfigProvider.tsx`**:
   - Define `TicketConfigContext`.
   - Move the `config` state, `initConfig`, `defaultConfig`, and the `useEffect` that fetches `roles`, `channels`, etc., into this provider.
   - Expose these values and setter functions.

2. **Extract Tab Components**:
   Create a new folder `client/src/pages/tickets/tabs/` and move the respective JSX and local states into them:
   - `TicketAppearanceTab.tsx` (Step 1) - local state: `showSupportHours`.
   - `TicketOptionsTab.tsx` (Step 2) - local states: `expandedOption`, `openEmojiPicker`, `buttonEmojiPicker`.
   - `TicketPermissionsTab.tsx` (Step 3).
   - `TicketPointsTab.tsx` (Step 4) - local state: `ratingEmojiPicker`.
   - `TicketFeaturesTab.tsx` (Step 5) - local states: `featureEmojiPicker`, `showFeaturesMenu`, `showTicketButtons`.
   - `TicketDestinationTab.tsx` (Step 6).

3. **Refactor `TicketPanel.tsx`**:
   - Wrap the component logic in `<TicketConfigProvider>`.
   - Replace the large `step === X` blocks with the new Tab components, passing any necessary props or relying on the Context hooks.
   - Retain only the step navigation buttons (Back/Next/Save) and the `STEPS` header at the root.

## Verification Method
1. Ensure `npm run dev` compiles successfully.
2. Navigate to the Ticket Panel UI in the application and test step navigation (1 through 6).
3. Modify settings in various tabs and verify that the context successfully aggregates the `config` object and saves it correctly to the API.
4. Verify auto-save to `localStorage` still works.
