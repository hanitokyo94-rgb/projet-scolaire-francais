# Backend Architecture Map

## Overview
The current backend architecture relies on an Express server setup where business logic, Discord API integrations, file-system operations, and database access are heavily bundled into monolithic route files. 

## Key Areas
1. **`server/routes/`**: Contains 32 Express route files. Many of them act as controllers, services, and repositories all at once.
2. **`server/index.ts`**: The main entry point (approx 20KB).
3. **`server/routes.ts`**: Central router index (approx 12KB).
4. **`server/db/`**: Database definitions.
5. **`server/lib/`**: Helpers/utils (e.g. `auth.js`).

## Large Route Files Inventory
The following files are extremely large and encapsulate too many responsibilities. They need restructuring into clear Controller / Service / Repository layers.

| File Path | Size | Description / Issues |
| --- | --- | --- |
| `server/routes/ai-agent.routes.ts` | 96 KB (~2045 lines) | Contains `ALL_TOOLS` wrapper with over 50 operations. Mixes rate limiting, file I/O, database repository calls, Discord API fetches, prompt generation, and monolithic route definitions. |
| `server/routes/subscription.routes.ts` | ~35 KB | Likely monolithic subscription management. |
| `server/routes/admin-ai.routes.ts` | ~24 KB | Admin AI panel/management operations. |
| `server/routes/user.routes.ts` | ~2 KB | Small but part of the route ecosystem. |
| `server/routes/admin-panel.routes.ts` | ~19 KB | General admin logic. |
| `server/routes/admin-billing.routes.ts` | ~17 KB | Billing logic for admins. |
| `server/routes/billing.routes.ts` | ~12 KB | Public/User billing logic. |
| `server/routes/ticket.routes.ts` | ~11 KB | Ticket management. |

## Proposed Restructuring

1. **Controller Layer (`server/controllers/`)**: Extract HTTP request/response handling, validation, and rate-limiting from the `.routes.ts` files.
2. **Service Layer (`server/services/`)**: Extract business logic (e.g. `ALL_TOOLS` functions in `ai-agent.routes.ts`, prompt building, subscription logic, Discord API wrapper calls).
3. **Repository Layer (`server/db/repos/`)**: The system currently uses a `repos` registry (`shared/repos/registry.ts`), which is good, but `jsonFile` and direct `writeFileSync` calls in the routes should be moved to a standardized Storage Service or specific repos.
4. **Route Definitions (`server/routes/`)**: Should only contain the Express router declarations mapping to Controller methods.

## Dependencies Identified
- `fs` (direct read/write to `discord_bot/data/*`)
- `node-fetch` (or native fetch) for `DISCORD_API_URL`
- Custom `repos` from `../../shared/repos/registry.js`
- Various config defaults (`../../shared/config/*`)
- `express`

