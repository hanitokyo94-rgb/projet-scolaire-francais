# Handoff Report: TicketPanel Integration and State Bug Fix

## 1. Observation
1. **Dead Code in `index.tsx`:** 
   - `client/src/pages/tickets/index.tsx` currently imports individual steps from `./components/steps/` (e.g., `AppearanceStep`, `OptionsStep`, etc.) at lines 19-24 and renders them inline at lines 169-174. 
   - It also manages state like `step`, `config`, `isSaving` (lines 38-40) and manually executes the `handleSave` API call (lines 108-123).
   - The newly refactored `TicketPanel.tsx` is completely unused. `TicketPanel.tsx` already has its own context wrapper (`TicketConfigProvider`), state management (`step`, `auto-save draft`), and handles the API call to `/tickets/${guildId}` internally.

2. **State Bug in `TicketFeaturesTab.tsx`:**
   - In `client/src/pages/tickets/tabs/TicketFeaturesTab.tsx`, `defaultOpts` is defined locally inside an IIFE (lines 76-82).
   - Inside the inline `EmojiPicker`'s `onSelect` (line 98) and `EmojiPickerModal`'s `onSelect` (line 125), the array copy logic is `const opts = [...(config.featuresMenu?.options || [])];`.
   - If `config.featuresMenu?.options` is empty or undefined, this falls back to `[]`. Assigning `opts[idx] = ...` on this empty array causes sparse array corruption and wipes the other default options.

## 2. Logic Chain
- To integrate `TicketPanel.tsx`, we must remove the legacy inline step rendering, local form states (`config`, `step`, `isSaving`, `dirty`), `handleSave`, and `useGuildData` hook from `index.tsx` as these are now fully managed by `TicketPanel.tsx` and `TicketConfigProvider`.
- `index.tsx` should conditionally render `<TicketPanel />` when `view === "edit"`. We only need to maintain `baselineConfig` to pass to `panelToEdit`, and `view` to switch between "list", "overview", and "edit". 
- Passing `panelToEdit={null}` for new panels correctly leverages `TicketPanel`'s built-in default configuration.
- To fix the state bug in `TicketFeaturesTab.tsx`, `defaultOpts` must be hoisted to the component body level so it can be reused. Both `EmojiPicker` components must use `updateFOpt('emoji', emojiStr)` or manually merge against `defaultOpts` if `options` are empty, preventing sparse array overwrites.

## 3. Caveats
- `index.tsx`'s `openEdit` normalizes the config using `normalizeTicketConfig`. We should keep that logic and pass the normalized config into `panelToEdit`.
- `index.tsx`'s `openNew` enforces MAX subscription limits; this logic should remain in `index.tsx` before setting `view` to `"edit"`.

## 4. Conclusion
We must perform the following concrete step-by-step fix strategy:

**Step 1: Refactor `TicketFeaturesTab.tsx`**
- Move the `defaultOpts` array out of the IIFE and place it at the top of the `TicketFeaturesTab` component.
- In the inline `EmojiPicker`, replace the `onSelect` handler with `(emojiStr) => updateFOpt('emoji', emojiStr)`.
- In `EmojiPickerModal`'s `onSelect`, change `[...(config.featuresMenu?.options || [])]` to `config.featuresMenu?.options?.length > 0 ? [...config.featuresMenu.options] : [...defaultOpts]`.

**Step 2: Refactor `index.tsx`**
- Delete the imports for `AppearanceStep`, `OptionsStep`, `PermissionsStep`, `PointsStep`, `FeaturesStep`, `DestinationStep`, and `GuildEntity`.
- Import `TicketPanel` from `./TicketPanel`.
- Delete the state hooks for `step`, `isSaving`, and `config`. Keep `view` and `baselineConfig`.
- Delete `useGuildData` and `useDirtyState` hooks. Delete `handleSave`.
- In `openNew`, simply clear `baselineConfig` and set `view` to `"edit"`.
- In `openEdit`, normalize the panel, set it to `baselineConfig`, and set `view` to `"edit"`.
- Replace the legacy JSX block (starting around line 148 `if (guildDataLoading) return...` until the end) with:
```typescript
  if (view === "edit") {
    return (
      <TicketPanel
        guildId={guildId || ""}
        isAr={isAr}
        panelToEdit={baselineConfig}
        panelsCount={panels.length}
        onSaved={() => panelsQuery.refetch()}
        onBack={() => setView("list")}
      />
    );
  }
```

## 5. Verification Method
1. Run `npm run build` to verify type safety.
2. In the local frontend, navigate to Ticket settings.
3. Click "New Panel" — verify the new `TicketPanel` component appears.
4. Go to the "Features" tab, expand "Features Menu", and attempt to change the emoji for the first option. Verify that the rest of the options remain visible and do not turn blank (which indicates sparse array bug is resolved).
