# Milestone 3: Refactor others - Synthesis

## Consensus Strategy
The 3 Explorers agreed on extracting the remaining monolithic route files (`subscription.routes.ts`, `billing.routes.ts`, and `admin-*.routes.ts`) into standard layers.

1. **Controller Layer (`server/controllers/`)**
   - Create `subscription.controller.ts`, `billing.controller.ts`, `paypal.controller.ts`, and `admin-*.controller.ts` (matching the admin route files).
   - These should handle HTTP request extraction, call services, and use `BaseController.ok()` or similar for standard `{ success, data }` responses.

2. **Service Layer (`server/services/`)**
   - Create `subscription.service.ts`, `billing.service.ts`, `paypal.service.ts`, and `admin-*.service.ts`.
   - Move all business logic here (database calls via `repos`, Discord API `fetch` calls, idempotency logic, PayPal integration, etc.).
   - Move background tasks (like `setInterval` for checking expired subs) into a dedicated function exported by the service, to be initialized elsewhere (e.g. `server/index.ts`), rather than directly inside route declarations.

3. **Route Layer (`server/routes/`)**
   - Refactor `subscription.routes.ts`, `billing.routes.ts`, and `admin-*.routes.ts` to only contain Express router definitions that map to their respective controllers.

## Worker Instructions
- Implement the above structure by refactoring the specified `.routes.ts` files.
- Ensure the types compile (`npx tsc --noEmit`).
- Do NOT alter the AI agent routes which were completed in M2.

MANDATORY INTEGRITY WARNING
> DO NOT CHEAT. All implementations must be genuine. DO NOT
> hardcode test results, create dummy/facade implementations, or
> circumvent the intended task. A Forensic Auditor will independently
> verify your work. Integrity violations WILL be detected and your
> work WILL be rejected.
