# Handoff Report: AI-Agent Refactoring Strategy

## 1. Observation
- The file `server/routes/ai-agent.routes.ts` is exceptionally large (~2045 lines).
- It exports a single `registerAiAgentRoutes(app: Express)` which handles:
  - Conversational CRUD (`GET/POST/DELETE /api/ai/conversations`).
  - An extremely complex `POST /api/ai/agent` endpoint with Server-Sent Events (SSE) streaming logic, AI LLM fetch calls, tool execution loop, and internal state management.
  - A massive `ALL_TOOLS` object containing ~50 functions that map directly to Discord API calls, Repository accesses, and direct filesystem I/O (`fs.writeFileSync`, `jsonFile`).
- The file lacks separation of concerns: Express `req/res` processing, business logic, AI prompt building (`buildSystemPrompt`), AI schema definition (`makeToolsDef`), and data access are fully intertwined.

## 2. Logic Chain
To comply with the new Controller/Service/Repository architecture defined in `SCOPE.md` without breaking functionality:
1. **Controllers** must be restricted to HTTP concerns: extracting parameters, validating auth (`getSessionUser`), handling the response (JSON or SSE stream), and returning HTTP errors.
2. **Services** must handle the business logic: LLM integration, conversation orchestration, and tool handling.
3. **Repositories/Data Access** must abstract external data sources (Discord API, filesystem data).

## 3. Caveats
- The `POST /api/ai/agent` uses an SSE stream which relies on `res.write()`. The Service layer function will need to accept a callback or an event emitter to push stream chunks back to the controller, rather than having the service manipulate `res` directly.
- The `ALL_TOOLS` object relies on a shared `_cachedChannels`, `_cachedRoles`, etc., state variables that are mutated during the tool execution loop and read by `renderReply()`. This state must be safely scoped per request to prevent race conditions in a concurrent environment.

## 4. Conclusion
**Recommended Restructuring Strategy:**

### 4.1. Controller Layer (`server/controllers/ai-agent.controller.ts`)
Extract route definitions:
- `getConversations` / `getConversationById` / `createConversation` / `deleteConversation`
- `executeAgent`: Handles auth, extracts `message`, `history`, `stream` parameters. Calls `AgentExecutionService`, passing a callback `onStreamEvent(eventData)` for streaming back to the client.
- `getModels`

### 4.2. Service Layer (`server/services/agent/`)
- **`agent-execution.service.ts`**: Contains the `multiRound` logic, LLM fetch calls, and streaming logic. Calls `AgentToolsService` for executing AI requested tools.
- **`agent-tools.service.ts`**: Encapsulates `ALL_TOOLS`, `makeToolsDef`, `buildSystemPrompt`, and `renderReply`. Refactors `ALL_TOOLS` to call Repositories or specific utility Services instead of direct `fetch` or `fs`.
- **`ai-conversation.service.ts`**: Handles logic around `repos.aiConversationRepo` (like auto-generating AI titles for new chats, validating access).
- **`discord-api.service.ts`**: Extracts direct `fetch` calls to `DISCORD_API_URL` (e.g., `get_channels`, `get_me`, patching bot profile).

### 4.3. Repository Layer (`server/repositories/` or via `shared/repos/registry.ts`)
- The direct `fs` logic (`jsonFile`, `jsonFileGlobal`, `saveNotificationsPlatform`) must be extracted into a `BotDataRepository` or a dedicated FileStorage service.
- Replace `fs.existsSync` and `fs.writeFileSync` inside `ALL_TOOLS` with `BotDataRepository.getJson(guildId, path)` and `BotDataRepository.saveJson(guildId, path, data)`.

### 4.4 Interface Contracts
- **`AgentExecutionService.execute(options, onProgress?)`**:
  - `options`: `{ message, guildId, guildName, conversationId, history, stream, user, discordToken }`
  - `onProgress`: `(event: any) => void` (for SSE events)
  - Returns: `{ reply: string }`

## 5. Verification Method
1. Inspect the extracted files in `server/controllers/`, `server/services/`, and `server/repositories/`.
2. Confirm that `server/routes/ai-agent.routes.ts` only contains router definitions mapping to controller methods.
3. Verify the AI Agent executes successfully and SSE streaming works correctly via the client application or using `curl -N`.
4. Ensure no `fs` module imports remain in the Controller or Service layers.
