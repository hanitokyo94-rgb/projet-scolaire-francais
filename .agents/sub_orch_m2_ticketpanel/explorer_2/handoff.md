# TicketPanel.tsx Refactoring Strategy

## 1. Observation
- `client/src/pages/tickets/TicketPanel.tsx` is a monolithic React component containing ~1,500 lines of code.
- It manages a complex `config` object state, which is initialized with a `defaultConfig` and updated throughout the file.
- It fetches and stores server data (`roles`, `channels`, `categories`, `serverEmojis`) on mount.
- The UI is divided into 5 "steps" (Appearance, Options, Permissions, Points, Features), all rendered conditionally inside the same file using `step === 1`, `step === 2`, etc.
- Multiple helper methods for updating nested state (e.g., `updateEmbed`, `updateOption`, `updateQuestion`) and various localized UI states (e.g., `expandedOption`, `showSupportHours`, `showTicketButtons`) are mixed with the core panel logic.

## 2. Logic Chain
- The current structure makes the file extremely difficult to maintain and navigate.
- Decomposing the UI into separate components for each tab (e.g., `TicketAppearanceTab.tsx`, `TicketOptionsTab.tsx`) will drastically reduce the file size and separate concerns.
- Because the `config` object, update handlers, and server data (`roles`, `guildId`, `isAr`) are accessed by almost all tabs, passing them as props to every tab component would result in massive prop drilling.
- A React Context (`TicketConfigProvider`) is the standard and most effective way to share this global state across the subcomponents without prop drilling.
- Localized UI states (like `showSupportHours` in Appearance, or `expandedOption` in Options) are only relevant to their specific tabs and should be moved entirely into the new tab components, not into the global context.

## 3. Caveats
- The `TicketConfigProvider` needs to handle the `config` state effectively. Since `config` has deeply nested structures, we might want to expose a generic `updateConfig(updates)` function or provide specific updaters.
- The parent component or `TicketPanel` itself needs to be wrapped in this provider. If `TicketPanel` handles the top-level "Save" and "Back" buttons, the provider could be extracted slightly higher or `TicketPanel` can act as the main orchestrator while rendering `TicketPanelContent` which consumes the context.
- The `Draft` auto-saving mechanism relies on `config` and `step`. This can remain in the parent component if it consumes the context, or be moved inside the context.

## 4. Conclusion
We should follow this step-by-step strategy to refactor the file safely:

**Step 1: Create `TicketConfigProvider`**
- Create `client/src/pages/tickets/context/TicketConfigContext.tsx`.
- Define `TicketConfigContext`, a `TicketConfigProvider` component, and a `useTicketConfig` hook.
- Move the `config` state, `initConfig`, `defaultConfig`, and the `useEffect` that fetches `roles`, `channels`, `categories`, and `serverEmojis` into this provider.
- Expose `config`, `setConfig`, `guildId`, `isAr`, and the fetched arrays via context.

**Step 2: Create Tab Components**
- Create a new directory `client/src/pages/tickets/tabs/`.
- **`TicketAppearanceTab.tsx`**: Extract `step === 1` JSX. Move `showSupportHours` state here.
- **`TicketOptionsTab.tsx`**: Extract `step === 2` JSX. Move `updateOption`, `updateQuestion`, `expandedOption`, `showGlobalWelcome`, `showTicketButtons` state here.
- **`TicketPermissionsTab.tsx`**: Extract `step === 3` JSX.
- **`TicketPointsTab.tsx`**: Extract `step === 4` JSX. Move `addReward`, `removeReward`, `updateReward` here.
- **`TicketFeaturesTab.tsx`**: Extract `step === 5` JSX. Move `showRating`, `showFeedback`, `featureEmojiPicker` here.

**Step 3: Refactor `TicketPanel.tsx`**
- Keep `TicketPanel.tsx` as the main wrapper, but replace its massive body with the `TicketConfigProvider` wrapping the Step navigation header and conditionally rendering the new Tab components based on the `step` state.
- Keep the "Save" handler (`handleFinish`) and Draft saving logic either in `TicketPanel` (by pulling `config` from context via a child component wrapper) or directly within the context/panel structure.

## 5. Verification Method
- Ensure the project builds successfully (`npm run build` or the relevant Next.js/Vite build command).
- Verify type safety in TypeScript across all new files.
- Test the application locally by opening the Ticket Panel editor, modifying fields in multiple tabs, and ensuring state is correctly preserved when switching between tabs and saving.
