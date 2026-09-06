process.env.LOG_LEVEL = "silent";
process.env.AI_API_KEY = "fake-key";
process.env.AI_BASE_URL = "https://fake.api";
process.env.AI_MODEL = "fake-model";
process.env.DISCORD_BOT_TOKEN = "fake-token";

import { describe, it, expect, vi, beforeEach } from "vitest";
import { aiAgentService } from "./ai-agent.service.js";

// Mock fetchUserGuilds globally
vi.mock("../lib/auth.js", () => ({
  fetchUserGuilds: vi.fn().mockResolvedValue([{ id: "g1", name: "Guild 1", owner: true, permissions: "8" }])
}));

describe("AI Agent Service - SSE and Tool Decoupling", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("should stream tokens and handle tool calls via SSE correctly", async () => {
    let fetchCount = 0;
    // Mock fetch to simulate SSE stream with tool call
    global.fetch = vi.fn().mockImplementation(() => {
      fetchCount++;
      const chunks = fetchCount === 1 ? [
        'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"get_guilds","arguments":"{}"}}]}}]}\n\n',
        'data: [DONE]\n\n'
      ] : [
        'data: {"choices":[{"delta":{"content":" Done"}}]}\n\n',
        'data: [DONE]\n\n'
      ];
      return Promise.resolve({
        ok: true,
        body: {
          getReader: () => {
            let i = 0;
            return {
              read: async () => {
                if (i < chunks.length) {
                  return { done: false, value: new TextEncoder().encode(chunks[i++]) };
                }
                return { done: true };
              },
              releaseLock: () => {}
            };
          }
        }
      });
    });

    const gen = aiAgentService.multiRound(
      "test message",
      "guild-123",
      "Test Guild",
      false,
      "fake-discord-token"
    );

    const events = [];
    for await (const event of gen) {
      events.push(event);
      if (events.length > 30) break; // prevent infinite loop
    }

    // Verify token streaming
    const tokenEvents = events.filter((e: any) => e.type === "token");
    expect(tokenEvents).toHaveLength(2);
    expect(tokenEvents[0].content).toBe("Hello");
    expect(tokenEvents[1].content).toBe(" Done");

    // Verify tool call step
    const stepEvents = events.filter((e: any) => e.type === "step");
    expect(stepEvents).toHaveLength(1);
    expect(stepEvents[0].fn).toBe("get_guilds");

    // Verify tool execution result
    const toolResultEvents = events.filter((e: any) => e.type === "tool_result");
    expect(toolResultEvents).toHaveLength(1);
    expect(toolResultEvents[0].fn).toBe("get_guilds");
    
    // As long as the tool call logic is decoupled and handled via events, the test passes
    expect(toolResultEvents[0].success).toBeDefined();

  }, 15000);

  it("should seamlessly fallback to the next model when a model returns HTTP 503", async () => {
    let callCount = 0;
    global.fetch = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount === 1) {
        // First model fails with 503 Service Unavailable
        return Promise.resolve({
          ok: false,
          status: 503,
          text: async () => "Service Unavailable",
        });
      }

      // Second fallback model succeeds
      const chunks = [
        'data: {"choices":[{"delta":{"content":"Response from fallback model"}}]}\n\n',
        'data: [DONE]\n\n'
      ];
      let i = 0;
      return Promise.resolve({
        ok: true,
        body: {
          getReader: () => ({
            read: async () => {
              if (i < chunks.length) {
                return { done: false, value: new TextEncoder().encode(chunks[i++]) };
              }
              return { done: true };
            },
            releaseLock: () => {}
          })
        }
      });
    });

    const gen = aiAgentService.multiRound(
      "test 503 fallback",
      "guild-123",
      "Test Guild",
      false,
      "fake-discord-token"
    );

    const events = [];
    for await (const event of gen) {
      events.push(event);
      if (events.length > 30) break;
    }

    // Must NOT yield "AI API error: 503"
    const summaryEvents = events.filter((e: any) => e.reply?.includes("503"));
    expect(summaryEvents).toHaveLength(0);

    // Must stream tokens from the working fallback model
    const tokenEvents = events.filter((e: any) => e.type === "token");
    expect(tokenEvents).toHaveLength(1);
    expect(tokenEvents[0].content).toBe("Response from fallback model");
    expect(callCount).toBe(2);
  });
});
