# Admin Panel & Dashboard Audit Report

## Observation
- I audited the admin panel (`/admin`) by tracing the UI tabs in `client/src/pages/AdminPanel/index.tsx` and the custom hooks in `client/src/pages/AdminPanel/hooks/useAdminApi.ts`.
- `useAdminApi.ts` makes API calls (`apiFetch`) to various `/api/admin/*` endpoints. I verified that all these endpoints are properly registered in the backend (`server/routes/admin-panel.routes.ts`, `admin-ai.routes.ts`, `admin-lavalink.routes.ts`, and `admin-billing.routes.ts`). Each route interacts with PostgreSQL database repositories (e.g., `userBanRepo`, `modelRepo`, `botConfigRepo`, `pricingConfigRepo`). Therefore, every feature in the Admin Panel is fully connected to the backend.
- I audited the Dashboard (`/dashboard`) by tracing `client/src/pages/Dashboard/index.tsx`. The Dashboard features various views: Settings, Credits (Subscriptions), Server Overview (`Overview.tsx`), and User Overview (`UserOverview/index.tsx`).
- `Settings` calls `/api/user/preferences` which exists in `user.routes.ts`. `Credits` calls `/subscriptions/redeem`, `/free-trial/`, etc., which are connected in `billing.routes.ts`. `Overview.tsx` properly pulls `agentData` and `serverData` from backend APIs (`/api/server-overview/:guildId`) and renders live data in Recharts.
- However, `client/src/pages/UserOverview/index.tsx` contains unconnected UI features that display mock data:
  1. **Daily Requests:** The component hardcodes `const requestsData = { today: 2847, limit: 10000, percentUsed: 28.47 };` and displays it instead of live API data. The parent `DashboardPage` fetches `/api/agent-overview` to get live data, but fails to pass it as a prop to `UserOverview`.
  2. **Recent Transactions:** The component initializes the `transactions` array with `useState<Transaction[]>([])` and forces `setTransactions([])` in the `useEffect` block, ignoring any real backend data.
  3. **Charts:** The charts for "Account Balance" and "Daily Requests" in `UserOverview` are hardcoded `<svg>` components containing static paths (`<polyline points="10,30 40,22..." />`), rather than using a dynamic library like Recharts with backend data.

## Logic Chain
1. The objective is to verify UI features are connected to real backend endpoints and identify unconnected ones.
2. The Admin Panel uses `useAdminApi` to reach `server/routes/admin-*.routes.ts`. Examining the backend route files and frontend components confirms full API wiring and repository integration.
3. The Dashboard relies on `UserOverview` for the global user page. Reviewing the `UserOverview` file revealed explicitly hardcoded objects for usage requests, dummy static SVGs instead of real charts, and an empty list assignment for transactions.
4. I checked `server/routes/user.routes.ts` and confirmed a `GET /api/transactions` endpoint *does* exist, but the frontend makes no attempt to call it.
5. `Dashboard/index.tsx` fetches `agentData` but fails to pass it as a prop to `<UserOverview>`.
6. Therefore, the "Daily Requests", "Transactions" list, and the related visual charts in the Dashboard `UserOverview` page are the identified unconnected features.

## Caveats
- The "Quick Server Onboarding Wizard" in `Overview.tsx` stores its progress using browser `localStorage` (`dorx_wizard_${guildId}`). This does not persist to the database across devices. I am assuming this is intended behavior for a simple client-side UI tutorial state, but it could be considered "unconnected" if strict database persistence is expected for wizard progress.
- The `isTourFinished` flag for the dashboard tour is also saved in `localStorage`.

## Conclusion
The Admin Panel is fully connected. The unconnected features are entirely located within `client/src/pages/UserOverview/index.tsx`. 

**Fix Strategy:**
1. Pass the fetched `agentData` prop from `DashboardPage` down to `<UserOverview>`.
2. Update the `UserOverview` component to accept `agentData` as a prop and use `agentData.stats` (or equivalent live payload) to populate the "Daily Requests" statistics instead of the hardcoded `requestsData`.
3. Modify the `useEffect` hook in `UserOverview` to execute `fetch("/api/transactions")` and populate the list using `setTransactions(data)` rather than hardcoding `[]`.
4. Replace the static, mocked `<svg>` placeholder charts for Balance and Requests with Recharts components (similar to the ones used in `Overview.tsx`), mapping them to historical balance/request data from the API.

## Verification Method
1. `view_file` on `client/src/pages/UserOverview/index.tsx` to confirm the presence of hardcoded data (`requestsData`, `setTransactions([])`, and the static `<svg>` tags).
2. `view_file` on `client/src/pages/Dashboard/index.tsx` to see that `<UserOverview lang={lang} />` receives no `agentData` prop despite it being fetched.
3. `grep_search` on `server/routes/user.routes.ts` for `/api/transactions` to confirm the backend endpoint is implemented and ready to be connected.
