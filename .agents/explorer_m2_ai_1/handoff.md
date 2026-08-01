# Backend Restructuring Strategy: `ai-agent.routes.ts`

## 1. Observation
The file `server/routes/ai-agent.routes.ts` is ~2045 lines long and acts as a monolith handling routing, database operations, direct filesystem I/O, AI API integrations, and business logic.
- **Direct FS calls**: Functions like `jsonFile` and `jsonFileGlobal` directly read/write `discord_bot/data/*` and other `.json` files using `fs.existsSync`, `fs.readFileSync`, and `fs.writeFileSync`.
- **Tool Mapping**: `ALL_TOOLS` contains ~50+ functions combining DB queries (using `repos.*`), external Discord API fetch requests, and internal logic.
- **AI Logic**: Functions like `multiRound`, `buildSystemPrompt`, `makeToolsDef`, and `renderReply` manage the complex state of communicating with the AI LLM and stream parsing.
- **Express Routes**: Five main endpoints:
  - `GET /api/ai/conversations`
  - `GET /api/ai/conversations/:id`
  - `POST /api/ai/conversations`
  - `DELETE /api/ai/conversations/:id`
  - `POST /api/ai/agent`
  - `GET /api/ai/models`

## 2. Logic Chain
To adhere to the `Controller / Service / Repository` architectural pattern:

### A. Repository Layer (`server/repositories/` or `server/db/repos/`)
- All direct filesystem reads/writes currently in `jsonFile` and `jsonFileGlobal` must be extracted.
- **Recommendation**: Create a `FileStorageRepo` or `DiscordDataRepo` (e.g., `server/repositories/file-storage.repo.ts`) with methods like `getGuildFile(guildId, path)` and `saveGuildFile(guildId, path, data)`. Replace all `jsonFile` calls in `ALL_TOOLS` with this repository.

### B. Service Layer (`server/services/`)
- **`AiAgentService` (`server/services/ai-agent.service.ts`)**: 
  - Move the AI loop logic (`multiRound` function, chunk parsing, API fetch to KTAI/OpenRouter).
  - Move `buildSystemPrompt`, `makeToolsDef`, and `renderReply`.
- **`AiToolsService` (`server/services/ai-tools.service.ts`)**:
  - Extract the `ALL_TOOLS` object and its ~50 tool functions. This service will inject/use the repos registry and the new `FileStorageRepo`.
  - Extract the tool definition mappings (`TOOL_NAMES`).
- **`AiConversationService` (`server/services/ai-conversation.service.ts`)**:
  - Extract business logic from the conversations endpoints (fetching from `repos.aiConversationRepo`, verifying user access, formatting).

### C. Controller Layer (`server/controllers/`)
- **`AiAgentController` (`server/controllers/ai-agent.controller.ts`)**:
  - Contains methods: `getConversations`, `getConversationById`, `createConversation`, `deleteConversation`, `processAgentRequest`, `getModels`.
  - Responsible for HTTP req/res extraction, validation (e.g., checking `guildId`, `user` auth tokens), and rate limiting. It will call the corresponding Services and return `{ success, data?, error? }`.

### D. Routing Layer (`server/routes/ai-agent.routes.ts`)
- Should merely wire the Express paths to the controller methods.
- Example:
  ```ts
  const aiAgentController = new AiAgentController();
  app.post("/api/ai/agent", agentLimiter, aiAgentController.processAgentRequest);
  ```

## 3. Caveats
- The `multiRound` AI loop directly writes to the Express `Response` object (`res.write`) for SSE (Server-Sent Events) streaming. When moving this to the Service layer, the service method will need to either accept a callback/stream writer interface, or take the `res` object directly (though passing HTTP objects to services is an anti-pattern, a callback `onStreamUpdate(chunk)` is preferred).
- `botProcess` IPC messages (e.g., `botProcess.send(...)`) are scattered in some tool functions. The service layer needs a robust way to communicate with `global.botProcess`.

## 4. Conclusion
1. Create `server/repositories/file-storage.repo.ts` to replace `jsonFile` helpers.
2. Create `server/services/ai-tools.service.ts` to house `ALL_TOOLS`.
3. Create `server/services/ai-agent.service.ts` for AI streaming and prompt generation.
4. Create `server/controllers/ai-agent.controller.ts` for Express req/res handling.
5. Reduce `server/routes/ai-agent.routes.ts` to just route bindings.

## 5. Verification Method
1. Ensure the new `.routes.ts` file is < 100 lines and contains no direct business logic.
2. Run standard project tests/build commands (`npm run build` or `npm run test` if configured) to confirm TS compiles without missing imports.
3. Verify that `POST /api/ai/agent` correctly streams responses, indicating the callback/SSE abstraction works.
