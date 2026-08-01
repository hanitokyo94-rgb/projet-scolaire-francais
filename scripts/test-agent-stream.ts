import { aiAgentController } from "../server/controllers/ai-agent.controller.js";
import { aiAgentService } from "../server/services/ai-agent.service.js";

async function run() {
  const req = {
    headers: { authorization: "Bearer fake-token" },
    body: {
      message: "hello",
      guildId: "123",
      guildName: "Test",
      stream: true
    }
  } as any;

  const res = {
    status: (code: number) => res,
    json: (data: any) => console.log("JSON:", data),
    writeHead: (code: number, headers: any) => console.log("WRITEHEAD:", code, headers),
    write: (data: string) => console.log("WRITE:", data.trim()),
    end: () => console.log("END")
  } as any;

  // Mock getSessionUser
  const authMock = await import("../server/lib/auth.js");
  authMock.getSessionUser = async () => ({ discordId: "123" });
  authMock.getDiscordToken = async () => "discord-token";

  aiAgentService.multiRound = async function* (...args) {
    yield { type: "token", content: "hi" };
    yield { reply: "final reply" };
  };

  await aiAgentController.handleAgentRequest(req, res);
}

run().catch(console.error);
