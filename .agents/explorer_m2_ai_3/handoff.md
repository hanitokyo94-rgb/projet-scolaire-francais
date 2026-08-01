# Restructuring Strategy: ai-agent.routes.ts

## 1. Observation
The `server/routes/ai-agent.routes.ts` file (~2045 lines) acts as a massive monolith. Key observations:
- **Routes**: Defines Express endpoints for `/api/ai/conversations`, `/api/ai/conversations/:id`, `/api/ai/agent`, and `/api/ai/models`.
- **Direct FS Access**: Uses `fs.readFileSync` and `fs.writeFileSync` in helpers like `jsonFile` and `jsonFileGlobal` to manage bot config files (e.g., `discord_bot/data/*.json`).
- **Domain Logic**: Contains `ALL_TOOLS` object (over 50 functions) acting as the bridge between the AI and internal systems (db/fs/Discord API).
- **External Calls**: Makes direct `fetch` calls to the Discord API (`https://discord.com/api/v10`).
- **Heavy Handlers**: The `/api/ai/agent` route is over 350 lines, managing AI interactions, SSE streams, tool execution loop (`multiRound`), and permissions natively.
- **System Prompts**: Contains `buildSystemPrompt` and `makeToolsDef` which mix heavy static string templates and domain logic.

## 2. Logic Chain
To properly adapt this to a Controller/Service/Repository architecture:
- **Separation of HTTP & Logic**: Express req/res handling, auth, and streaming mechanisms must reside in the Controller.
- **Decoupling Storage**: Direct file-system accesses (`fs`) bypass the shared `repos` registry and make testing/scaling hard. These should be wrapped in a Repository.
- **Service Segregation**: `ALL_TOOLS` is too large. It should be encapsulated within an `AiToolsService` to provide the bridge between the LLM and specific domain services.
- **Agent Loop**: The `multiRound` while/for loop orchestrating LLM calls, streaming chunks, and tool execution is pure Service layer logic. It should yield events or use callbacks rather than directly writing to `res.write()`.

## 3. Caveats
- **SSE Streaming**: Extracting the `multiRound` LLM logic into a service requires changing how it streams data. The service could return an `AsyncGenerator` yielding stream chunks, which the controller then writes to the response.
- **Global Dependencies**: The code uses `(global as any).botProcess.send(...)` to sync config changes to a separate bot process. The Service layer will need to retain this logic or move it to an Event/PubSub service.
- **Tool Mapping**: `ALL_TOOLS` directly accesses `repos.*`. Moving it to a service is straight forward, but we must ensure `AiToolsService` handles its dependencies cleanly.

## 4. Conclusion
We should restructure `ai-agent.routes.ts` as follows:

### Repository Layer
- **`server/repositories/FileRepository.ts`**: Extract `jsonFile` and `jsonFileGlobal`. Provide methods like `readGuildFile(guildId, path)` and `writeGuildFile(guildId, path, data)`.

### Service Layer
- **`server/services/ai-agent.service.ts`**: Contains the core logic for `/api/ai/agent`. Specifically, the `processAgentMessage` function which takes `message, guildId, history, user` and returns an `AsyncGenerator` for SSE chunks, or a final result.
- **`server/services/ai-tools.service.ts`**: Houses `ALL_TOOLS`, `TOOL_NAMES`, `makeToolsDef`, and `buildSystemPrompt`. Exposes a `executeTool(name, args)` method.
- **`server/services/discord-api.service.ts`**: Extracts `fetch` calls to `https://discord.com/api/v10` (channels, roles, emojis, members).
- **`server/services/conversation.service.ts`**: Wraps `repos.aiConversationRepo` logic for managing chat sessions and AI title generation.

### Controller Layer
- **`server/controllers/ai-agent.controller.ts`**: Handles HTTP req/res. Uses `getSessionUser`, checks admin permissions, calls `AiAgentService`, and formats responses (either standard JSON `{ success, data, error }` or iterating over the service's `AsyncGenerator` to `res.write`).

### Route Layer
- **`server/routes/ai-agent.routes.ts`**: Cleaned up to only define routes:
  ```typescript
  router.get('/conversations', AiAgentController.getConversations);
  router.post('/agent', agentLimiter, AiAgentController.generateAgentResponse);
  ```

## 5. Verification Method
- Inspect the refactored files to ensure `fs` and `fetch` are no longer in Controllers or Routes.
- Verify `server/routes/ai-agent.routes.ts` only contains router definitions mapping to Controller methods.
- Run tests (`npm test` or equivalent) or start the server and interact with the AI agent in the dashboard to ensure the SSE stream still functions properly.
