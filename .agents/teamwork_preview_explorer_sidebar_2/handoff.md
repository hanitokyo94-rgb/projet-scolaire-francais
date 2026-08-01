# Handoff Report: Sidebar Decomposition Strategy

## 1. Observation
- `client/src/components/app-sidebar.tsx` is 1145 lines long.
- It contains several distinct logical units combined in one file:
  - **Custom SVG Icons** (lines 78-278).
  - **Navigation Components**: `NavItem` (lines 281-357), `NavGroup` (lines 360-414), and `AccordionCategory` (lines 417-496).
  - **Server Selector**: `ServerSelector` component (lines 499-652).
  - **Main Shell & State**: `AppSidebar` (lines 655-1145) handles guild fetching, permissions, session management, and renders the layout including the top banner/avatar and the settings modal.
  - **Hardcoded Config**: Large navigation category definitions (`rawDiscordCategories` and `personalCategories`) (lines 838-942).
- The `SCOPE.md` and `explorer_frontend/handoff.md` both mandate decomposing `app-sidebar.tsx` into a `components/sidebar/` directory, specifically targeting navigation groups, user profile dropdown, and server selector.

## 2. Logic Chain
- The file's monolithic nature makes it hard to maintain. Splitting it by logical boundaries will drastically reduce the line count of the main shell.
- **Server Selector**: A standalone dropdown component. It relies on the local `useSidebarTheme` hook and some helper functions (`getInitials`), making it prime for extraction if the theme hook is also shared.
- **Navigation Groups**: `NavItem`, `NavGroup`, and `AccordionCategory` form a cohesive set of recursive navigation rendering logic. They only depend on `wouter` hooks, the theme hook, and the `NavEntry` interface.
- **User Profile**: The top banner, avatar, user info (`displayName`, `displayTag`), and settings button logic are tightly coupled visually and can be extracted as a `UserProfileHeader` component.
- **Theme and Icons**: `useSidebarTheme` and the custom SVG icons are used by multiple sub-components. Extracting them into shared utilities within the `sidebar/` directory prevents circular dependencies.
- **Navigation Config**: The `rawDiscordCategories` depend on `lang` (for translation) and `guildId`. Extracting them into a custom hook (e.g., `useNavigationConfig`) would clean up the main component's body.

## 3. Caveats
- The `useSidebarTheme` hook must be extracted to a shared file first, as all the newly extracted UI components will need to import it.
- Navigation configurations (`rawDiscordCategories`) depend on dynamic variables (`lang`, `guildId`, `isAdmin`). They cannot be static constants; they must be wrapped in a function or a custom hook.
- State fetching (like `fetchGuilds` and `usePermissions`) should remain in the main `AppSidebar` to orchestrate data, which is then passed down via props to `ServerSelector` and the navigation components.

## 4. Conclusion
**Recommended Decomposition Strategy for `client/src/components/sidebar/`**:
1. **`theme.ts`**: Extract `useSidebarTheme` and related color constants (`ORANGE`, `YOUTUBE`, etc.).
2. **`icons.tsx`**: Extract all custom SVG icon components (`IconDashboard`, etc.).
3. **`server-selector.tsx`**: Extract the `ServerSelector` component. Pass `guilds`, `user`, `lang`, and `onSelect` as props.
4. **`navigation.tsx`**: Extract `NavItem`, `NavGroup`, and `AccordionCategory` components.
5. **`user-profile.tsx`**: Extract the top banner, avatar rendering, user name/tag, and the settings gear button.
6. **`config.ts`**: Extract the navigation arrays into a `useNavigationConfig(lang, guildId, isAdmin)` hook.
7. **`index.tsx` (Main Shell)**: Replace the old `app-sidebar.tsx` body. It will handle `wouter` routing state, data fetching (`fetchGuilds`), permission checks, and composing the extracted components.

## 5. Verification Method
- **File Structure**: Verify `client/src/components/sidebar/` contains the newly created files and `app-sidebar.tsx` has been replaced or reduced to a minimal shell.
- **Line Counts**: Run `wc -l client/src/components/sidebar/*` to confirm no single file exceeds ~300 lines.
- **Build & Lint**: Run `npm run build` and `npm run lint` in the `client/` directory to ensure no missing imports, broken types, or circular dependencies.
- **Visual Testing**: Open the app, ensure the sidebar renders correctly, categories expand/collapse, the server selector dropdown works, and the settings modal opens.
