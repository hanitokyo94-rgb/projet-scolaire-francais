# TicketPanel Investigation & Fix Strategy

## Observation
1. In `client/src/pages/tickets/index.tsx`, `TicketPanel` is not imported. Instead, it imports and manually renders `AppearanceStep`, `OptionsStep`, `PermissionsStep`, `PointsStep`, `FeaturesStep`, `DestinationStep` (lines 19-24). It manages internal states like `step` (line 38), `isSaving` (line 39), `baselineConfig` (line 41), and uses `useDirtyState` (line 73) and `handleSave` (line 108).
2. `client/src/pages/tickets/TicketPanel.tsx` wraps the tabs inside `TicketConfigProvider` and manages its own steps, tabs UI, auto-saving drafts, and submission logic.
3. In `client/src/pages/tickets/tabs/TicketFeaturesTab.tsx` at lines 96-101 and lines 124-127, the emoji picker uses `const opts = [...(config.featuresMenu?.options || [])]; opts[idx] = { ...opts[idx], emoji: emojiStr };`. If `options` is empty, this creates a sparse array, resulting in a crash or state corruption since it fails to fallback to `defaultOpts`.

## Logic Chain
1. **Integrate `TicketPanel.tsx`:** We need to remove the inline step management from `index.tsx` (the entire `if (guildDataLoading)` through to the `PageShell` wrapping the steps) and replace it with returning `<TicketPanel />` when `view === "edit"`.
2. **Clean up `index.tsx`:** Remove manual states (`step`, `isSaving`, `baselineConfig`), `handleSave`, `useDirtyState`, and all imports from `./components/steps/*`. The `TicketPanel` component already handles saving and will call the `onSaved` and `onBack` callbacks. `useGuildData` can also be removed from `index.tsx` as `TicketConfigProvider` fetches guild data independently.
3. **Fix `TicketFeaturesTab.tsx` State Bug:** We must extract `defaultOpts` so it's accessible to the `EmojiPicker` handlers. Inside `onSelect` for both the inline `EmojiPicker` (around line 98) and the `EmojiPickerModal` (around line 125), we must use:
   `const currentOpts = config.featuresMenu?.options?.length > 0 ? [...config.featuresMenu.options] : [...defaultOpts];`
   Then we modify `currentOpts[idx]` and pass it to `setConfig`.

## Caveats
- `TicketPanel.tsx` currently does not accept or process a `readOnly` prop. In the old steps, `readOnly` disabled all inputs. You may want to add `readOnly` to `TicketPanelProps` and pass it down to `TicketConfigProvider` to disable inputs and the save button, but that goes beyond simply dropping `TicketPanel` into `index.tsx`.
- Removing `useGuildData` from `index.tsx` is safe because `TicketList` only needs the `panels` data.

## Conclusion
The exact step-by-step fix strategy:
1. Edit `client/src/pages/tickets/tabs/TicketFeaturesTab.tsx`: Move `defaultOpts` outside of the render function or to the component root. Update the `EmojiPicker` and `EmojiPickerModal` `onSelect` handlers to fallback to `defaultOpts` instead of an empty array.
2. Edit `client/src/pages/tickets/index.tsx`:
   - Import `TicketPanel`.
   - Remove imports for `AppearanceStep`, `OptionsStep`, etc.
   - Remove `useDirtyState`, `step`, `isSaving`, `baselineConfig`, and `handleSave`.
   - Replace lines 148-192 with:
     ```tsx
     return (
       <TicketPanel
         guildId={guildId || ""}
         isAr={isAr}
         panelToEdit={config.id ? config : null}
         panelsCount={panels.length}
         onSaved={() => {
           panelsQuery.refetch();
           setView("list");
         }}
         onBack={() => setView("list")}
       />
     );
     ```

## Verification Method
1. Run `npm run build` or `npm run typecheck` to verify no typescript errors.
2. Open the Ticket settings page in the app.
3. Click "Edit" or "New" and verify the new `TicketPanel` UI mounts successfully.
4. Navigate to the Features tab and select an emoji for a feature menu option before modifying any text. It should correctly update the emoji without crashing.
5. Save the panel and verify it successfully updates the database and returns to the list view.
