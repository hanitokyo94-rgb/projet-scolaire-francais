# Handoff Report: Milestone 3 Refactoring Strategy

## 1. Observation
I have inspected the following routes files via `grep_search` and `view_file` to identify their current endpoints:

- **`subscription.routes.ts`** (35 KB)
  - `/api/free-trial/code/:code` (GET)
  - `/api/free-trial/:guildId` (GET)
  - `/api/free-trial/:guildId/activate` (POST)
  - `/api/subscriptions/redeem` (POST)
  - `/api/subscriptions/:guildId` (GET, DELETE)
  - `/api/subscriptions` (GET)
  - `/api/mybilling` (GET)
  - `/api/paypal/config` (GET)
  - `/api/paypal/subscriptions/:guildId/activate` (POST)
  - `/api/paypal/subscriptions/:guildId/details` (GET)
  - `/api/paypal/subscriptions/:guildId/cancel` (POST)
  - `/api/paypal/webhook` (POST)
- **`billing.routes.ts`** (12 KB)
  - `/api/discount/validate` (POST)
  - `/api/billing/:guildId/purchase` (POST)
  - `/api/billing/:guildId/balance` (GET)
  - `/api/billing/:guildId/credit-history` (GET)
  - `/api/billing/:guildId/activity` (GET)
  - `/api/billing/:guildId/usage-logs` (GET)
  - `/api/billing/:guildId/analytics` (GET)
  - `/api/billing/:guildId/export/transactions` (GET)
  - `/api/billing/:guildId/export/usage` (GET)
  - `/api/billing/plans` (GET)
- **`admin-ai.routes.ts`** (24 KB)
  - Contains endpoints for `/api/admin/ai/prompts`, `/api/admin/ai/tools`, `/api/admin/ai/embeddings`, `/api/admin/ai/stats`, `/api/admin/ai/config`.
- **`admin-billing.routes.ts`** (17 KB)
  - Contains endpoints for `/api/admin/plans`, `/api/admin/op-costs`, `/api/admin/model-tiers`, `/api/admin/topup-packages`, `/api/admin/discount-codes`, `/api/admin/billing-config`.
- **`admin-panel.routes.ts`** (19 KB)
  - Contains endpoints for `/api/admin/me`, `/api/admin/logs`, `/api/admin/guilds`, `/api/admin/codes`, `/api/admin/users`, `/api/admin/bans`, `/api/admin/bot/restart`.
- **`admin-lavalink.routes.ts`** (6 KB)
  - Contains endpoints for `/api/admin/lavalink/*`.

## 2. Logic Chain
The current architecture bundles route definitions, request validation, authentication, and heavy business logic (e.g. database transactions, Discord API fetches, idempotency logic, and PayPal webhook processing) directly into the route files.

To adhere to a scalable Controller/Service architecture:
- **Routes (`server/routes/`)** must only contain `app.get()`, `app.post()`, etc., passing requests to controllers.
- **Controllers (`server/controllers/`)** must handle request extraction (`req.params`, `req.body`), call the necessary services, and send standard JSON responses (`{ success, data, error }`). They also perform initial payload validation.
- **Services (`server/services/`)** must contain the core business logic (e.g., granting credits, checking expirations, redeeming codes, interacting with PayPal APIs and Discord APIs).
- **Repositories (`server/db/repos/`)** are already largely extracted via `../../shared/repos/registry.ts`, but direct `fetch` calls and inline queries should remain out of controllers.

### Recommended Mapping Strategy:

#### A. Subscription System
1. **`server/routes/subscription.routes.ts`**: Keep as a router mapping.
2. **`server/controllers/subscription.controller.ts`**: Handlers for free trials, redeems, and basic subscription fetch/delete.
3. **`server/services/subscription.service.ts`**: Logic for activating trials, processing code redemptions, assigning Discord roles, fetching enriched subscriptions.
4. **`server/controllers/paypal.controller.ts`**: Handlers for PayPal config, activation, details, cancellation, and webhook payload extraction.
5. **`server/services/paypal.service.ts`**: Interacts with the `paypal.js` helper, handles idempotency, validates webhook signatures, and applies logic to the repo.

#### B. Billing System
1. **`server/routes/billing.routes.ts`**: Keep as a router mapping.
2. **`server/controllers/billing.controller.ts`**: Handlers for usage stats, purchases, credit history, analytics.
3. **`server/services/billing.service.ts`**: Connects to `transactionRepo`, `guildBalanceRepo`, aggregates usage data, and handles export formatting.

#### C. Admin Panel & Systems
1. **`server/routes/admin-*.routes.ts`**: Keep as router mappings.
2. **`server/controllers/admin.controller.ts`** (or domain-specific: `admin-ai.controller.ts`, `admin-billing.controller.ts`, `admin-panel.controller.ts`): Handlers for admin ops.
3. **`server/services/admin.service.ts`** (and specific AI/Billing/Lavalink admin services): Business logic for global configs, restarting bot processes, managing bans, merging stats from different sources.

## 3. Caveats
- Several services depend on environment variables (`DISCORD_BOT_TOKEN`, `DISCORD_API_URL`, PayPal secrets). The service layer must handle missing configurations safely.
- Certain background tasks (e.g. `checkExpiredSubs()`) are currently spawned directly in the route file (`setInterval`). These should be moved to a dedicated `scheduler` or initialized in `server/index.ts`.
- `auth.js` middleware handles user object population. Controllers should trust `req.user` if the route is secured via `requireAuth`.

## 4. Conclusion
The current `subscription`, `billing`, and `admin-*` routes are monolithic and need to be split. Each domain should have matching files in `server/controllers/` and `server/services/`. The route files themselves should be reduced to simple Express router/app registrations delegating directly to controller methods.

## 5. Verification Method
- Inspect the refactored `server/routes/` files to ensure they contain no business logic (no DB calls, no Discord fetches).
- Run the build command (e.g. `npm run build` or `tsc`) to ensure no typing regressions occur during the migration.
- Verify API output shape (`{ success, data, error }`) using `curl` or by checking the controller methods.
