# Handoff: Milestone 1 Setup Layers Strategy

## 1. Observation
- The `server/` directory currently contains `db`, `lib`, `middleware`, `queues`, `routes`, `workers`, but **lacks** `controllers`, `services`, and `repositories` directories.
- `server/middleware/error-handler.ts` exists and defines custom `AppError` classes, but its `errorHandler` function returns `{ error: code, message, details }` without the required `{ success, data?, error? }` wrapper.
- The `errorHandler` from `server/middleware/error-handler.ts` is **not currently used** in the application.
- `server/index.ts` (lines 526-532) uses an inline generic error handler that returns `{ message: err.message }` directly.
- The project currently relies on monolithic `.routes.ts` files that handle routing, logic, and data access.

## 2. Logic Chain
- To meet the requirements of Milestone 1, we must create the missing architectural layers (`controllers`, `services`, `repositories`).
- To enforce the standard API response format `[success, data?, error?]`, we should implement a standard response wrapper interface, likely in `server/lib/api-response.ts`.
- We need a `BaseController` that provides helper methods (e.g., `sendSuccess(res, data)`) to automatically wrap successful responses.
- We must update `server/middleware/error-handler.ts` to output the `{ success: false, error: { ... } }` format.
- We must replace the inline generic error handler in `server/index.ts` with the centralized `errorHandler` imported from `middleware/error-handler.ts`.

## 3. Caveats
- **Frontend Compatibility:** Altering the error response format to `{ success: false, error: ... }` globally might break existing frontend logic that expects `{ message: "..." }` or `{ error: "..." }`. The frontend code will likely need to be updated to handle the new shape.
- **Migration Strategy:** Do not migrate all routes simultaneously. Setup the structure and base classes first, hook up the global error handler, and update routes progressively (which aligns with Milestones 2 and 3).

## 4. Conclusion
**Recommended Fix Strategy:**

1. **Create Directories:** `mkdir server/controllers server/services server/repositories server/core`
2. **Standard API Wrapper (`server/core/api-response.ts`):**
   ```typescript
   export interface ApiResponse<T = any> {
     success: boolean;
     data?: T;
     error?: {
       code: string;
       message: string;
       details?: unknown;
     };
   }
   ```
3. **Base Classes:**
   - **`server/controllers/BaseController.ts`**: Provide `protected sendSuccess(res: Response, data?: any, statusCode = 200)` that returns the `ApiResponse` format.
   - **`server/services/BaseService.ts`**: Standardize dependency injection or common service logic.
   - **`server/repositories/BaseRepository.ts`**: Define common interface for database/fs abstractions.
4. **Centralized Error Handling (`server/middleware/error-handler.ts`):**
   Update the `errorHandler` function to return:
   ```typescript
   res.status(err.statusCode).json({
     success: false,
     error: { code: err.code, message: err.message, details: err.details }
   });
   ```
5. **Wire Error Handler (`server/index.ts`):**
   Remove the inline generic error handler and replace it with:
   ```typescript
   import { errorHandler } from "./middleware/error-handler.js";
   app.use(errorHandler);
   ```

## 5. Verification Method
- **Static Check:** Verify `server/controllers`, `server/services`, `server/repositories` exist.
- **Dependency Check:** Verify `server/index.ts` imports and uses `app.use(errorHandler)`.
- **Runtime Test:** Throw an `AppError` inside a test route and assert the response matches `{ "success": false, "error": { "code": "...", "message": "..." } }`.
- **Runtime Test:** Use a `BaseController.sendSuccess()` in a test route and assert the response matches `{ "success": true, "data": ... }`.
