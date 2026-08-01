# Admin Panel & Dashboard Audit Handoff Report

## Observation
1. **Admin Panel (`/admin`)**: All features across all 15 tabs (Models, Providers, Config, Guilds, Billing, Lavalink, Codes, Bans, Logs, etc.) are successfully connected to backend endpoints via `client/src/pages/AdminPanel/hooks/useAdminApi.ts`. These endpoints correctly interact with real PostgreSQL repositories (e.g., `PgAIModelRepo`, `botConfigRepo`, `repos.pricingConfigRepo`) and affect bot behavior and persist data. No unconnected features were found in the global Admin Panel.
2. **Dashboard - UserOverview (`/dashboard`)**: The "Recent Transactions" list and "Daily Requests" stats are hardcoded. In `client/src/pages/UserOverview/index.tsx` (lines 54 and 71), `setTransactions([])` is called immediately on mount without hitting a backend endpoint, and `const requestsData = { today: 2847, limit: 10000, percentUsed: 28.47 };` is statically defined. There are no backend endpoints matching `/api/me/transactions` to fetch personal transaction history.
3. **Dashboard - Overview Wizard (`/dashboard/:guildId/overview`)**: The "Quick Server Onboarding Wizard" UI component maintains its progress locally. In `client/src/pages/overview/index.tsx` (lines 33-40), the `toggleStep` function saves the completion state strictly to `localStorage.setItem('dorx_wizard_${guildId}', ...)` instead of a backend database.
4. **Dashboard - Overview AI Suggestion (`/dashboard/:guildId/overview`)**: Unused state variables `aiSuggestion` and `isGenerating` are declared in `client/src/pages/overview/index.tsx` (lines 43-44) but are completely unconnected to any UI component or backend endpoint.
5. **Dashboard - TempVoice (`/dashboard/:guildId/tempvoice`)**: The UI renders "Music buttons (soon)" (`tempvoice/index.tsx` lines 226-228), which is not connected to any backend Lavalink or voice controller endpoints.

## Logic Chain
- **Admin Panel**: I traced the `useAdminApi` hook to backend Express routes defined in `server/routes/admin-panel.routes.ts`, `admin-ai.routes.ts`, `admin-billing.routes.ts`, and `admin-lavalink.routes.ts`. All DB operations hit implemented Postgres repos.
- **UserOverview**: I examined the component logic and found hardcoded mock data. Searching the backend routes for `transactions` or `me/transactions` yielded only internal repo usages (`repos.transactionRepo.add()`) but no public API endpoint exposed to the user dashboard.
- **Wizard**: I verified that `toggleStep` only interacts with `localStorage` and does not fire any network request (via `apiFetch` or `fetch`) to persist the data. Thus, clearing browser data or changing devices resets the wizard state.
- **Unused State**: A simple regex search for the usage of `aiSuggestion` in `overview/index.tsx` shows no references other than the `useState` declaration.
- **TempVoice**: The "soon" flag triggers a UI lock icon, confirming the feature is not wired to backend endpoints yet.

## Caveats
- I did not extensively test the "Settings", "Credits", and "ProModal" sub-pages for deeply hidden mock data, though surface-level checks showed they utilize the real `/api/usage` and `/api/server-overview` endpoints.
- The `transactionRepo` records transactions linked to a `guildId` and a `userId`. A new `/api/me/transactions` endpoint will need to define whether it fetches personal wallet transactions or all transactions across servers the user owns.

## Conclusion
The Global Admin Panel is fully implemented and connected. However, the User Dashboard (`UserOverview` and `Overview`) contains unconnected UI elements: hardcoded transaction history, hardcoded daily request stats, and a locally-persisted setup wizard. 

**Fix Strategy:**
1. **UserOverview (Transactions & Stats)**: Implement `GET /api/me/transactions` in the backend (using `repos.transactionRepo`) and `GET /api/me/usage`. Update `UserOverview/index.tsx` to fetch and render these real values instead of static mocks.
2. **Wizard Persistence**: Add a `wizardState: string[]` field to the `guildSettings` table/schema. Create `GET/PUT /api/guilds/:guildId/wizard` endpoints and update the UI to persist steps securely.
3. **Dead Code**: Remove `aiSuggestion` and `isGenerating` from `overview/index.tsx` or implement the backend AI prompt endpoint to populate them.

## Verification Method
1. Open `client/src/pages/UserOverview/index.tsx` and observe the static `requestsData` object and `setTransactions([])` call.
2. Search the `server/routes` directory for `/me/transactions` to confirm the endpoint does not exist.
3. Open `client/src/pages/overview/index.tsx` and observe `localStorage.setItem` inside `toggleStep`.
