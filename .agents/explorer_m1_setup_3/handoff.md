# Milestone 1: Setup Layers Analysis & Fix Strategy

## 1. Observation
- `server/middleware/error-handler.ts` currently formats errors as `{ error, message, details }` instead of the target `{ success, data?, error? }` wrapper specified in `SCOPE.md`.
- No standard API response formatting or wrapper classes exist in `server/lib/` or `server/middleware/`.
- Repositories currently exist in `shared/repos/registry.ts` and `server/db/*/repos/`, but monolithic routes still use raw `fs.writeFileSync` instead of utilizing a unified Storage Service or repository.
- Core business logic is mixed within Express route handlers in `server/routes/*.ts` alongside rate limiting, HTTP status coding, and file operations.

## 2. Logic Chain
- To achieve the `{ success, data?, error? }` response format across the app, `server/middleware/error-handler.ts` must be updated to wrap errors in `{ success: false, error: { ... } }`.
- A generic `ApiResponse` type and a `BaseController` must be created. `BaseController` will handle standardizing successful responses to `{ success: true, data: ... }` and catching exceptions using `wrapAsync`.
- Extracting logic out of routes requires a `BaseService` or service functions where business logic, DB interactions, and `fs` operations reside.
- The raw `fs` usage found in `server/routes/ai-agent.routes.ts` should be encapsulated either into a `StorageService` or moved to dedicated repository classes under `server/repositories/` or `shared/repos/` to keep controllers completely agnostic of the file system.

## 3. Caveats
- Moving to a pure Controller/Service/Repository pattern requires refactoring large files like `ai-agent.routes.ts` incrementally. 
- Some routes might have complex custom response types that will need to map into the new `{ success, data }` structure, potentially breaking UI/bot clients if not coordinated.

## 4. Conclusion
**Recommended Fix Strategy:**

**Code Layout:**
- `server/controllers/`: HTTP parsing, rate-limit scoping, validation, calling Services, sending structured responses.
- `server/services/`: Core business logic, external API calls, calling Repositories. Add a `StorageService` for raw file I/O.
- `server/repositories/` (or `server/db/repos` / `shared/repos`): Database interactions only.

**Base Classes / Wrappers:**
1. **API Response Wrapper** (e.g. `server/lib/api-response.ts`):
   ```typescript
   export interface ApiResponse<T = any> {
     success: boolean;
     data?: T;
     error?: { code: string; message: string; details?: unknown };
   }
   export const sendSuccess = <T>(res: Response, data: T, status = 200) => 
     res.status(status).json({ success: true, data });
   ```
2. **BaseController**: Provides built-in methods wrapping `sendSuccess` and uses `wrapAsync` for async errors.
3. **StorageService**: Centralizes `fs.readFileSync` / `writeFileSync` for bot data.

**Centralized Error Handling Middleware:**
Update `server/middleware/error-handler.ts`:
```typescript
res.status(err.statusCode).json({
  success: false,
  error: {
    code: err.code,
    message: err.message,
    details: err.details
  }
});
```

## 5. Verification Method
- **Verify Error Handler**: Trigger a manual `new NotFoundError()` in a route and assert the JSON output matches `{"success": false, "error": {"code": "NOT_FOUND", "message": "..."}}`.
- **Verify Base Controller**: Implement a mock route using `BaseController.sendSuccess` and assert it returns `{"success": true, "data": ...}`.
- Run project build (`npm run build` or equivalent) to ensure `ApiResponse` types and `BaseController` integrations do not cause TypeScript errors.
