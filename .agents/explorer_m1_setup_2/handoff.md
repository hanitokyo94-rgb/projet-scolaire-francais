# Milestone 1: Setup Layers - Handoff

## 1. Observation
- The backend architecture bundles controllers, services, and repositories into large route files (e.g., `ai-agent.routes.ts` is 96 KB).
- `server/routes.ts` dynamically imports route files.
- `server/index.ts` has an inline generic error handler (`app.use((err, req, res, next) => {...})`) around line 526, rather than using a centralized dedicated error handling module.
- There is an existing, but unused or underutilized `server/middleware/error-handler.ts` which defines standard `AppError` subclasses but does not enforce a uniform `{ success: boolean, data?: any, error?: any }` API response shape.
- The standard layered directories (`server/controllers/`, `server/services/`, `server/repositories/`) do not yet exist or are not widely populated.

## 2. Logic Chain
- To decouple the monolithic route files, we need distinct layers: Controllers (HTTP/Validation), Services (Business Logic), and Repositories (Data Access).
- Setting up the base structure for these layers provides a standard that all future refactoring (Milestones 2 & 3) will follow.
- Standardizing API responses to `{ success: boolean, data?: T, error?: any }` ensures consistent frontend consumption. The existing `error-handler.ts` should be updated to match this shape, and `server/index.ts` must use it.

## 3. Caveats
- Moving directly to dependency injection (DI) might be overkill. Simple exported classes or functions are recommended.
- We must ensure that any generic `wrapAsync` wrapper properly handles errors without masking the `success: false` schema.

## 4. Conclusion

**Recommended Fix Strategy:**

1. **Code Layout**
   Create the following directories:
   - `server/controllers/`: To handle request/response lifecycle, validation, and invoking services.
   - `server/services/`: To contain core business logic, third-party API calls (e.g. Discord), and orchestrate repositories.
   - `server/repositories/` (or `server/db/repos/`): To standardize database and file-system access (e.g., the JSON storage currently done via `fs`).

2. **Standard API Response Wrapper**
   Create a utility (e.g., in `server/lib/api-response.ts` or integrated into base controllers):
   ```typescript
   export interface ApiResponse<T = any> {
     success: boolean;
     data?: T;
     error?: {
       code: string;
       message: string;
       details?: any;
     };
   }

   export const sendSuccess = <T>(res: Response, data: T, statusCode = 200) => {
     return res.status(statusCode).json({ success: true, data });
   };
   ```

3. **Centralized Error Handling Middleware**
   Modify `server/middleware/error-handler.ts` to return the new standard format:
   ```typescript
   if (err instanceof AppError) {
     res.status(err.statusCode).json({
       success: false,
       error: {
         code: err.code,
         message: err.message,
         details: err.details,
       }
     });
     return;
   }
   ```
   Then, import and mount `errorHandler` in `server/index.ts` to replace the inline generic error handler.

4. **Base Classes / Functions**
   Provide a `BaseController` or wrapper for catching errors uniformly. The existing `wrapAsync` inside `error-handler.ts` is a good start, but consider a `BaseController` class for standard methods:
   ```typescript
   export abstract class BaseController {
     protected ok<T>(res: Response, data: T) {
       return sendSuccess(res, data);
     }
     protected created<T>(res: Response, data: T) {
       return sendSuccess(res, data, 201);
     }
   }
   ```
   Services and Repositories can just be standard classes exported as singletons or simply modules of exported functions, depending on the preferred paradigm.

## 5. Verification Method
- Ensure `server/index.ts` is wired to use the updated `errorHandler` middleware.
- Create dummy endpoints using the new `sendSuccess` and throwing an `AppError`, then query them using `curl` or Postman to verify the `{ success: true/false }` JSON format.
- Run `npm run build` or `npm run typecheck` to verify no types are broken.
