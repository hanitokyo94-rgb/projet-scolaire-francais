import { describe, it, expect, vi } from "vitest";
import { AiAgentController } from "./ai-agent.controller.js";
import { aiAgentService } from "../services/ai-agent.service.js";

// vitest 5: module mocks must live at the top level of the file
vi.mock("../lib/auth.js", () => ({
  getSessionUser: vi.fn().mockResolvedValue({ discordId: "123" }),
  getDiscordToken: vi.fn().mockResolvedValue("discord-token"),
  fetchUserGuilds: vi.fn().mockResolvedValue([])
}));

describe("AiAgentController SSE", () => {
  it("should stream the final reply chunk and not drop it", async () => {
    const controller = new AiAgentController();
    const req: any = {
      headers: { authorization: "Bearer token" },
      body: { message: "test", stream: true }
    };
    
    const writtenData: string[] = [];
    let isEnded = false;
    const res: any = {
      writeHead: vi.fn(),
      write: vi.fn((data) => writtenData.push(data)),
      end: vi.fn(() => { isEnded = true; }),
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };
    
    // Mock the multiRound generator
    async function* mockGenerator() {
      yield { type: "token", content: "hello" };
      yield { reply: "hello world" };
    }

    vi.spyOn(aiAgentService, "multiRound").mockImplementation(mockGenerator as any);

    await controller.handleAgentRequest(req, res);

    expect(writtenData).toContainEqual(expect.stringContaining('"type":"summary","content":"hello world","done":true'));
    expect(isEnded).toBe(true);
  });
});
