# Handoff: Milestone 3 Refactoring Strategy

## Observation
1. **`subscription.routes.ts` (35KB, 727 lines)**
   - Registers `/api/free-trial/*`, `/api/subscriptions/*`, `/api/mybilling`, and `/api/paypal/*`.
   - Mixes route definitions with domain logic (`grantSubscriptionCredit`, `checkExpiredSubs`, `sendDiscordDM`, `syncDiscordRoles`) and PayPal webhook parsing.
2. **`admin-panel.routes.ts` (19KB, 524 lines)**
   - Global admin endpoints: logs, guilds, plans, codes, users, guild config, bans, bot restart.
   - Merges Discord API data with local databases inline (e.g., `GET /api/admin/guilds`). Generates codes inline.
3. **`admin-ai.routes.ts` (24KB, 675 lines)**
   - CRUD for AI Models, AI Providers, and Bot Config.
   - Includes inline HTTP tests (`fetch`) against external AI APIs using decrypted keys.
4. **`admin-billing.routes.ts` (17KB, 418 lines)**
   - Admin CRUD for plans, op-costs, tiers, topup packages, and discount codes.
   - Contains PayPal refund logic and manual credit adjustments (`POST /api/admin/refund`, `POST /api/admin/adjust-credit`).
5. **`billing.routes.ts` (12KB, 338 lines)**
   - Public billing endpoints: discount validation, credit redemption, balance, usage logs, analytics, CSV exports.
   - Analytics grouping logic and CSV generation is tightly coupled within the route handlers.
6. **`ticket.routes.ts` (11KB, 271 lines)**
   - Contains four separate route registrars: `registerTicketRoutes`, `registerAutoroleRoutes`, `registerProjectRoutes`, and `registerAdminRoutes` (mocked global admin users, server-settings).

## Logic Chain
To adhere to the new architecture (`server/controllers/`, `server/services/`), we must separate HTTP transport (req/res, validation, status codes) from business logic (DB calls, external API fetches, data transformations).
- **Controllers** map 1:1 with specific domains.
- **Services** encapsulate reusable domain logic and external integrations.
- **Routes** simply bind Express paths to Controller methods.

Mapping:
1. **Subscriptions**: 
   - Controller: `SubscriptionController`, `PaypalController`.
   - Service: `SubscriptionService` (credits, roles, expiration checks), `PaypalService` (webhook validation).
2. **Admin Panel**:
   - Controller: `AdminPanelController`.
   - Service: `AdminGuildsService` (merging API & DB guilds), `AdminUsersService` (bans/users list), `AdminCodeService` (generator).
3. **Admin AI**:
   - Controller: `AdminAiController`.
   - Service: `AdminAiService` (testing AI providers, decrypting keys, triggering `ModelMonitor`).
4. **Admin Billing**:
   - Controller: `AdminBillingController`.
   - Service: `AdminBillingService` (refund processing, PayPal token auth, manual credit DB updates).
5. **Billing**:
   - Controller: `BillingController`.
   - Service: `BillingAnalyticsService` (aggregating usage/CSV), `BillingService` (discount/credit validation).
6. **Ticket / Misc**:
   - `ticket.routes.ts` must be split into `TicketController`, `AutoroleController`, `ProjectController`, and `ServerSetupController`.
   - Services: `TicketService` (fetching staff ranks).

## Caveats
- `ticket.routes.ts` hides completely unrelated domains (`projects`, `autorole`, `admin mock users`). The refactor must disentangle these.
- `subscription.routes.ts` has a `checkExpiredSubs` interval running on boot. This should be moved to a centralized scheduler or `SubscriptionService.init()`.
- PayPal credentials and token fetches are duplicated/scattered across `subscription` and `admin-billing`. They should be unified in a single `PaypalService` or util.

## Conclusion
Implement the following structure:

**Controllers (`server/controllers/`):**
- `subscription.controller.ts`
- `paypal.controller.ts`
- `admin-panel.controller.ts`
- `admin-ai.controller.ts`
- `admin-billing.controller.ts`
- `billing.controller.ts`
- `ticket.controller.ts`
- `autorole.controller.ts`
- `project.controller.ts`
- `server-setup.controller.ts`

**Services (`server/services/`):**
- `subscription.service.ts` (handles credit grants, expiry, discord roles)
- `paypal.service.ts` (API calls, token caching, refund logic)
- `admin-panel.service.ts`
- `admin-ai.service.ts`
- `billing.service.ts`
- `billing-analytics.service.ts`

**Routes (`server/routes/`):**
Replace monolithic route files with simple router bindings (e.g., `router.get('/', controller.getAll)`).

## Verification Method
1. Ensure all 32 existing route tests (if any) or project compilation (`npm run build` or `tsc`) pass.
2. Inspect `server/routes.ts` (or `index.ts`) to ensure it imports the refactored, lightweight route definitions.
3. Validate no business logic remains in `server/routes/*.ts` using manual code review or `grep`.
