import { describe, it, expect, vi } from "vitest";
import { aiAgentController } from "../server/controllers/ai-agent.controller.js";
import { aiAgentService } from "../server/services/ai-agent.service.js";
import * as authMock from "../server/lib/auth.js";

vi.mock("../server/lib/auth.js", () => ({
  getSessionUser: vi.fn().mockResolvedValue({ discordId: "123" }),
  getDiscordToken: vi.fn().mockResolvedValue("discord-token"),
  fetchUserGuilds: vi.fn().mockResolvedValue([{ id: "123", permissions: "8" }])
}));

describe("ai-agent controller SSE streaming", () => {
  it("should stream summary chunk properly", async () => {
    const req = {
      headers: { authorization: "Bearer fake-token" },
      body: {
        message: "hello",
        guildId: "123",
        guildName: "Test",
        stream: true
      }
    } as any;

    const writes: string[] = [];
    const res = {
      status: (code: number) => res,
      json: (data: any) => { },
      writeHead: (code: number, headers: any) => { },
      write: (data: string) => { writes.push(data.trim()); },
      end: () => { }
    } as any;

    vi.spyOn(aiAgentService, "multiRound").mockImplementation(async function* (...args) {
      yield { type: "token", content: "hi" };
      yield { reply: "final reply chunk" };
    });

    await aiAgentController.handleAgentRequest(req, res);

    expect(writes).toContain('data: {"type":"token","content":"hi"}');
    expect(writes).toContain('data: {"type":"summary","content":"final reply chunk","done":true}');
    expect(writes).toContain('data: {"type":"done"}');
  });
});
