# Milestone 2: Refactor ai-agent - Synthesis

## Consensus Strategy
The 3 Explorers agreed on extracting the 2000+ line monolith `server/routes/ai-agent.routes.ts` into standard layers:

1. **Repository Layer**
   - Create `server/repositories/file.repository.ts`.
   - Extract `jsonFile` and `jsonFileGlobal` helpers that currently use `fs.readFileSync` / `fs.writeFileSync`.
   - Provide standard methods (e.g. `readGuildFile`, `writeGuildFile`).

2. **Service Layer**
   - Create `server/services/ai-tools.service.ts`: Move `ALL_TOOLS`, `TOOL_NAMES`, `makeToolsDef`, `buildSystemPrompt`, and `renderReply` here. It should use `FileRepository` instead of raw `fs` and the injected `repos`.
   - Create `server/services/discord-api.service.ts`: Extract direct `fetch` to `https://discord.com/api/v10` logic.
   - Create `server/services/conversation.service.ts`: Extract logic for `aiConversationRepo` (like auto-generating titles).
   - Create `server/services/ai-agent.service.ts`: The main AI loop (`multiRound`). To decouple from Express `res`, this should return an `AsyncGenerator` yielding stream chunks, or accept an `onProgress(chunk)` callback.

3. **Controller Layer**
   - Create `server/controllers/ai-agent.controller.ts`.
   - Extend `BaseController` (created in M1).
   - Handle HTTP extraction, `getSessionUser()`, SSE `res.write` logic by iterating the service's `AsyncGenerator` or passing a callback. Handle standard responses via `this.ok()`.

4. **Route Layer**
   - `server/routes/ai-agent.routes.ts`: Refactor to only contain router definitions pointing to the new Controller.

## Worker Instructions
- Implement the above structure by refactoring `server/routes/ai-agent.routes.ts`.
- Ensure SSE streaming continues to work.
- Ensure the types compile (`npx tsc --noEmit`).
- Do NOT refactor other routes yet.

MANDATORY INTEGRITY WARNING
> DO NOT CHEAT. All implementations must be genuine. DO NOT
> hardcode test results, create dummy/facade implementations, or
> circumvent the intended task. A Forensic Auditor will independently
> verify your work. Integrity violations WILL be detected and your
> work WILL be rejected.
