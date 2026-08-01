# Handoff Report: App Sidebar Decomposition

## 1. Observation
- `client/src/components/app-sidebar.tsx` is currently 1145 lines long, acting as a monolithic file containing multiple distinct responsibilities.
- **Icons (Lines 78-278)**: Contains over 25 inline SVG icon components (e.g., `IconDashboard`, `IconSetup`, `IconUsage`).
- **Navigation Components (Lines 280-496)**: Contains `NavItem`, `NavGroup`, and `AccordionCategory` which handle the rendering and local animation states for menu items.
- **Server Selector & Profile Dropdown (Lines 498-652)**: Contains the `ServerSelector` component, which encompasses the dropdown for both server selection and switching the active user profile.
- **State & Utils (Lines 16-76, 654-1144)**: Contains theme definitions (`useSidebarTheme`), URL parsing helpers, and the main `AppSidebar` component that manages session, guilds, routing, and category configurations.

## 2. Logic Chain
- The massive size of `app-sidebar.tsx` makes it difficult to maintain and read. 
- Extracting the static SVG icons into a separate file will immediately reduce the file size by ~200 lines without changing any logic.
- Extracting the navigation primitives (`NavItem`, `NavGroup`, `AccordionCategory`) is a natural boundary, as they rely purely on props (theme, routing state, icon) and encapsulate their own collapse/expand animations.
- The `ServerSelector` manages its own dropdown state, outside click handling, and distinct sub-logic for user vs. guild selection. Moving this out isolates the complex dropdown UI logic from the main sidebar layout.
- Grouping these extracted files into a dedicated `client/src/components/sidebar/` directory will cleanly namespace the sidebar domain.

## 3. Caveats
- The `rawDiscordCategories` array relies heavily on dynamic values (`lang` and `guildId`) and the icons. If moved, it would need to be a factory function passing these dependencies. Keeping it inside `app-sidebar.tsx` or moving it to a helper file requires careful scoping.
- Some shared utilities (`useSidebarTheme`, `isLeafActive`, `isSectionActive`, `NavEntry` type) are required by both the main sidebar and the extracted navigation components, meaning a shared `utils.ts` or `types.ts` is necessary to prevent circular dependencies.

## 4. Conclusion
**Recommended Decomposition Strategy:**
1. **Create Directory:** `client/src/components/sidebar/`
2. **`sidebar-utils.ts`**: Extract types (`NavEntry`), route helpers (`tabOf`, `isLeafActive`, `isSectionActive`), and `useSidebarTheme`.
3. **`sidebar-icons.tsx`**: Extract all inline SVG components (`IconDashboard` through `IconImageLibrary`).
4. **`sidebar-nav.tsx`**: Extract `NavItem`, `NavGroup`, and `AccordionCategory`. Import `useSidebarTheme` and the routing utilities from `sidebar-utils.ts`.
5. **`server-selector.tsx`**: Extract the `ServerSelector` component, handling both the user profile switch and the server list dropdown.
6. **`app-sidebar.tsx`**: Keep as the orchestrator. It will import the above modules, manage the `AppSidebar` global state (session, guilds), construct the `rawDiscordCategories`, and render the layout shell. 

## 5. Verification Method
- **File Size Verification:** After refactoring, `app-sidebar.tsx` should be reduced from 1145 lines to approximately 400-500 lines.
- **Visual & Functional Inspection:** The sidebar must still render all categories, highlight active tabs correctly (based on `?tab=` logic), and the Server Selector dropdown should toggle properly.
- **Type Checking:** Run `npx tsc --noEmit` inside `client/` to ensure the newly split files correctly import their required props and contexts.
- **Build Verification:** Run `npm run build --prefix client` to ensure no circular dependencies or broken imports were introduced during the split.
