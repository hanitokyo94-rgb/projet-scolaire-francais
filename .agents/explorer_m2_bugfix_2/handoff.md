# Observation

- In `server/services/ai-agent.service.ts`, `AiAgentService.multiRound` is an `AsyncGenerator`. It finishes execution with `return { reply: renderReply(reply, _cachedChannels, _cachedRoles, _cachedEmojis) };` on line 236.
- In `server/controllers/ai-agent.controller.ts`, both the streaming and non-streaming branches iterate over the generator using a `for await (const chunk of generator)` loop (lines 133-139 and 149-151).

# Logic Chain

1. In JavaScript, a `for await...of` loop over an async generator iterates through all values emitted via `yield`.
2. However, the final value provided by `return` inside a generator is explicitly ignored by `for await...of` loops (the `{ done: true, value: returnedValue }` object is discarded after ending the loop).
3. Because `AiAgentService.multiRound` uses `return` to output the final `{ reply: ... }` object, this object is never assigned to `chunk` in the controller's loop.
4. Consequently, `chunk.reply` is never evaluated, causing the final answer to be lost and not forwarded to the client in both stream and non-stream scenarios.

# Caveats

- Changing the `return` to a `yield` will change the return type signature of the generator. The TypeScript signature might need to be adjusted from `AsyncGenerator<any, { reply: string }, unknown>` to `AsyncGenerator<any, void, unknown>` to reflect that it yields the reply and returns `void`. 

# Conclusion

The bug is caused by returning the final reply instead of yielding it, causing the `for await...of` loop in the controller to drop it. 

To fix this:
Modify `server/services/ai-agent.service.ts` around line 236 to use `yield` for the final chunk:
```typescript
// Replace:
return { reply: renderReply(reply, _cachedChannels, _cachedRoles, _cachedEmojis) };

// With:
yield { reply: renderReply(reply, _cachedChannels, _cachedRoles, _cachedEmojis) };
return;
```
Optionally, update the generator's return type signature on line 14 to `AsyncGenerator<any, void, unknown>`. No changes are needed in `ai-agent.controller.ts`.

# Verification Method

1. Apply the suggested change to `server/services/ai-agent.service.ts`.
2. Run backend tests.
3. Test an AI conversation from the frontend or an API client to verify that the final response is successfully streamed and sent.
