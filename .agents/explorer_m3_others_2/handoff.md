# Milestone 3 Refactoring Strategy

## 1. Observation
I reviewed the following large monolithic route files:
- `server/routes/subscription.routes.ts` (~727 lines)
- `server/routes/billing.routes.ts` (~338 lines)
- `server/routes/admin-ai.routes.ts` (~675 lines)
- `server/routes/admin-billing.routes.ts` (~418 lines)
- `server/routes/admin-panel.routes.ts` (~524 lines)

These files currently bundle Express HTTP request/response handling, raw payload validation, business logic (e.g. idempotency checks, credit grants, discount calculations, PayPal/Discord integrations), and direct database calls via the `repos` object.

## 2. Logic Chain
To follow the layered architecture established in Milestone 1 and applied in Milestone 2:
1. **Controllers** should handle only `req/res`, extraction of params/body, validation, and calling the appropriate service method, then returning a standardized `{ success: true, data?: ... }` or `{ error: ... }` JSON response.
2. **Services** should handle the core business logic (e.g., granting credits, auditing, fetching merged data, external API calls) and should not depend on Express types.
3. **Routes** should only contain `router.get(...)` mapping to the controller method and middleware (like `requireAuth`, `requireGuildAccess`, `requireGlobalAdmin`).

### Recommended Restructuring Map

#### A. Subscription Domain (`subscription.routes.ts`)
- **Controller**: `server/controllers/subscription.controller.ts` & `paypal.controller.ts` (or combined)
  - `activateFreeTrial`, `redeemSubscriptionCode`, `getUserSubscriptions`, `getGuildSubscription`, `deleteGuildSubscription`
  - `getPaypalConfig`, `activatePaypalSubscription`, `getPaypalDetails`, `cancelPaypalSubscription`, `handlePaypalWebhook`
- **Service**: `server/services/subscription.service.ts`
  - Move `checkExpiredSubs()`, `grantSubscriptionCredit()`, `syncDiscordRoles()`, `sendDiscordDM()`, `removeDiscordRoles()` into a cohesive service class.
  - Implement service methods like `activateFreeTrial(guildId, userId, guildName)`, `redeemCode(...)`, `processPaypalWebhook(...)`.
- **Routes**: `server/routes/subscription.routes.ts` (reduced to just bindings).

#### B. Billing Domain (`billing.routes.ts`)
- **Controller**: `server/controllers/billing.controller.ts`
  - Handles `/api/discount/validate`, `/api/redeem-credit`, balances, credit-history, activity, usage-logs, analytics, exports, plans.
- **Service**: `server/services/billing.service.ts`
  - Methods: `validateDiscount()`, `redeemCreditCode()`, `getGuildAnalytics()`, `generateTransactionsCsv()`, `generateUsageCsv()`.

#### C. Admin Domain (`admin-ai.routes.ts`, `admin-billing.routes.ts`, `admin-panel.routes.ts`)
- **Controllers**:
  - `server/controllers/admin-ai.controller.ts` (AI Models, AI Providers, Bot Configs)
  - `server/controllers/admin-billing.controller.ts` (Plans, OpCosts, ModelTiers, TopupPackages, DiscountCodes, Refunds, CreditAdjustments)
  - `server/controllers/admin-panel.controller.ts` (Me, Logs, Guilds, Bans, BotRestart, Codes)
- **Services**:
  - `server/services/admin-ai.service.ts`: Handle model/provider CRUD + `testProvider()`, `testModel()`.
  - `server/services/admin-billing.service.ts`: Handle `issueRefund()` (which calls PayPal), `adjustGuildCredit()`.
  - `server/services/admin-panel.service.ts`: Handle `getMergedGuildsList()` (merging Discord API, DB, and config), `banUser()`, `createAdminCode()`.

## 3. Caveats
- `admin-panel.routes.ts` relies on `botProcess` from the global scope for bot restarts. The service handling bot restarts will need access to this global or an event emitter.
- PayPal Webhook verification requires `req.rawBody` or `req.headers`. The controller must pass these raw elements down to the service for signature verification.
- We must ensure cron-like functions (e.g., `checkExpiredSubs` and `setInterval` in `subscription.routes.ts`) are moved to a dedicated scheduler or initialized in the service/server startup rather than directly in the routes file.

## 4. Conclusion
The recommended strategy is to extract the 5 large route files into 5 respective Controllers (`SubscriptionController`, `BillingController`, `AdminAiController`, `AdminBillingController`, `AdminPanelController`) and 5 Services (`SubscriptionService`, `BillingService`, `AdminAiService`, `AdminBillingService`, `AdminPanelService`). This cleanly separates HTTP logic from business and database logic.

## 5. Verification Method
- Inspect the refactored files to ensure `req` and `res` are strictly within `server/controllers/` and `server/routes/`.
- Ensure no `repos.*` or `db.select()` logic remains in `server/routes/`.
- Run the build: `npm run build` or `npm run typecheck` (depending on the repo scripts) to verify imports and type safety.
- Test endpoint functionality (e.g. `/api/admin/me` or `/api/billing/plans`) to ensure responses still match the expected `{ success, data }` structures.
