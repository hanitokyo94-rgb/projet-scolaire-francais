# Milestone 2 Challenge Report: Refactor ai-agent

## 1. Observation
- The original goal was to verify the newly decoupled AI Agent logic, especially the SSE stream and Tool Execution decoupling.
- The `ai-agent.service.ts` refactoring successfully changed the method `multiRound` into an `AsyncGenerator` yielding intermediate events.
- Observed code: `ai-agent.service.ts` uses `response.body.getReader()` or `asyncIterator` to incrementally decode the stream and yield `{ type: "token", content: delta.content }`.
- Tool calls are buffered until the round completes, then yielded as `{ type: "step", fn: fnName, ... }`. After execution, the result is yielded as `{ type: "tool_result", ... }`.
- We wrote a test script (`ai-agent.service.test.ts`) that mocks a global `fetch` API simulating an SSE stream (`data: {"choices"...}`).
- The test successfully identified that the decoupled generator loops stream events correctly, returning tokens incrementally, parsing function calls, and executing them.
- `ai-tools.service.ts` has been refactored into a separate file that exports `ALL_TOOLS` mapping and other formatting helpers (`buildSystemPrompt`, `renderReply`).

## 2. Logic Chain
1. The new logic does not await the entire AI completion before responding. It instead yields tokens, allowing clients (or the controller) to forward these bytes immediately.
2. The tool definitions and executions have been decoupled from the agent loop, residing in `ai-tools.service.ts`. This simplifies `ai-agent.service.ts` significantly, removing large switch statements and logic related to Discord and database queries.
3. The mock `fetch` SSE stream verified that multiple chunks are consumed without blowing up the memory and correctly triggers the tool invocation flow.
4. Any tool failure simply yields `{ type: "tool_result", success: false, error: ... }` which is pushed back as an assistant context, completing the AI loop appropriately.

## 3. Caveats
- Some underlying tools depend heavily on external APIs (`discord-api.service.ts`, external webhooks, DB layers) which were tricky to mock natively without a testcontainer database running.
- In `ai-agent.service.ts`, `SLEEP_MS` is hardcoded to 800ms between rounds. This causes tests to take slightly longer, but doesn't block the functionality.

## 4. Conclusion
**PASS**.
The refactor meets the requirements of Milestone 2. The AI Agent is properly decoupled into an AsyncGenerator and stream processor. Tools are cleanly separated into their own module. The SSE parsing implementation handles standard OpenAI-compatible chunks reliably.

## 5. Verification Method
- Execute the test created in the backend: `npx vitest run --root server server/services/ai-agent.service.test.ts`. It mocks the SSE chunks and verifies event yielding.
- Inspect `server/services/ai-agent.service.ts` to confirm the generator approach and lack of hardcoded tools.
