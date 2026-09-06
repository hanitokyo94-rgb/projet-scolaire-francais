import { Request, Response } from "express";
import crypto from "crypto";
import { BaseController } from "./base.controller.js";
import { getDiscordToken, getSessionUser, fetchUserGuilds } from "../lib/auth.js";
import { getEnv } from "../../shared/config/env.js";
import { aiAgentService } from "../services/ai-agent.service.js";
import { conversationService } from "../services/conversation.service.js";
import { checkpointService } from "../services/checkpoint.service.js";
import { auditGuildAction } from "../lib/audit.js";
import { getActiveModelsList } from "../lib/ai-model-resolver.js";

const agentLimiter = { windowMs: 60_000, maxRequests: 20, keyPrefix: "ai-agent" }; // imported properly later if needed, assuming handled in route.

export class AiAgentController extends BaseController {
  public async getConversations(req: Request, res: Response) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const guildId = req.query.guildId as string;
    if (!guildId) return res.status(400).json({ error: "guildId is required" });

    try {
      const convs = await conversationService.getConversations(user.discordId, guildId);
      res.json(convs);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  public async getConversation(req: Request, res: Response) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id } = req.params;

    try {
      const conv = await conversationService.getConversation(id, user.discordId);
      if (!conv) return res.status(404).json({ error: "Conversation not found" });
      res.json(conv);
    } catch (e: any) {
      if (e.message === "Forbidden") return res.status(403).json({ error: "Forbidden" });
      res.status(500).json({ error: e.message });
    }
  }

  public async createConversation(req: Request, res: Response) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { guildId, guildName } = req.body;
    if (!guildId) return res.status(400).json({ error: "guildId is required" });

    const id = req.body.id || crypto.randomUUID();

    try {
      const conv = await conversationService.createConversation(id, user.discordId, guildId, guildName);
      res.json(conv);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  public async deleteConversation(req: Request, res: Response) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id } = req.params;

    try {
      await conversationService.deleteConversation(id, user.discordId);
      res.json({ success: true });
    } catch (e: any) {
      if (e.message === "Conversation not found") return res.status(404).json({ error: "Conversation not found" });
      if (e.message === "Forbidden") return res.status(403).json({ error: "Forbidden" });
      res.status(500).json({ error: e.message });
    }
  }

  public async handleAgentRequest(req: Request, res: Response) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const discordToken = await getDiscordToken(token);
    if (!discordToken) return res.status(401).json({ error: "No Discord token" });

    const { message, guildId, guildName, conversationId, history = [], stream, model, preferredModelId } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: "Message is required" });

    const targetModel = preferredModelId || model;

    const ownerIds = (process.env.BOT_OWNER_ID || "").split(",").map((id) => id.trim()).filter(Boolean);
    const isUserOwner = user.discordId && ownerIds.length ? ownerIds.includes(user.discordId) : false;

    if (guildId && !isUserOwner) {
      try {
        const rawGuilds = await fetchUserGuilds(discordToken);
        const matchedGuild = rawGuilds.find((g: any) => g.id === guildId);
        const hasAdminAccess = matchedGuild && (BigInt(matchedGuild.permissions) & BigInt(0x8)) === BigInt(0x8);
        if (!hasAdminAccess) {
          return res.status(403).json({ error: "Forbidden - You do not have admin access to this server" });
        }
      } catch {
        return res.status(403).json({ error: "Forbidden - Could not verify server access" });
      }
    }

    if (conversationId) {
      try {
        await conversationService.getOrCreateConversationForAgent(conversationId, user.discordId, guildId, guildName);
      } catch (e: any) {
        if (e.message === "Forbidden") return res.status(403).json({ error: "Forbidden" });
      }
    }

    if (stream) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });

      try {
        const generator = aiAgentService.multiRound(message, guildId, guildName, isUserOwner, discordToken, conversationId, history, targetModel);
        for await (const chunk of generator) {
          if (chunk.reply) {
            res.write(`data: ${JSON.stringify({ type: "summary", content: chunk.reply, done: true })}\n\n`);
          } else {
            res.write(`data: ${JSON.stringify(chunk)}\n\n`);
          }
        }
      } catch (e: any) {
        res.write(`data: ${JSON.stringify({ type: "error", content: e.message })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      res.end();
    } else {
      try {
        const generator = aiAgentService.multiRound(message, guildId, guildName, isUserOwner, discordToken, conversationId, history, targetModel);
        let finalReply = "";
        for await (const chunk of generator) {
          if (chunk.reply) finalReply = chunk.reply;
        }
        res.json({ reply: finalReply });
      } catch (e: any) {
        res.status(500).json({ error: e.message || "Internal error" });
      }
    }
  }

  public async getModels(_req: Request, res: Response) {
    try {
      const models = await getActiveModelsList();
      const env = getEnv();
      const defaultModel = env.AI_MODEL || models[0]?.modelId || "openai/gpt-5.4-nano";
      res.json({
        models: models.map((m) => ({
          id: m.modelId,
          name: m.displayName || m.modelId,
          provider: m.apiUrl?.includes("openrouter") ? "OpenRouter" : "KTAI",
          status: m.status,
          avgResponseMs: m.avgResponseMs,
          uptimePercent: m.uptimePercent,
          role: m.role,
          capabilities: m.capabilities || [],
        })),
        defaultModel,
      });
    } catch (e: any) {
      const env = getEnv();
      res.json({
        models: [{ id: env.AI_MODEL, name: "Default AI", provider: "KTAI", status: "Online", avgResponseMs: 100 }],
        defaultModel: env.AI_MODEL,
      });
    }
  }

  public async listCheckpoints(req: Request, res: Response) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id } = req.params;
    try {
      const conv = await conversationService.getConversation(id, user.discordId);
      if (!conv) return res.status(404).json({ error: "Conversation not found" });
      res.json(await checkpointService.listCheckpoints(id));
    } catch (e: any) {
      if (e.message === "Forbidden") return res.status(403).json({ error: "Forbidden" });
      res.status(500).json({ error: e.message });
    }
  }

  public async restoreCheckpoint(req: Request, res: Response) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id, checkpointId } = req.params;
    try {
      const conv = await conversationService.getConversation(id, user.discordId);
      if (!conv) return res.status(404).json({ error: "Conversation not found" });
      const restored = await checkpointService.restoreCheckpoint(id, checkpointId);
      if (!restored) return res.status(404).json({ error: "Checkpoint not found" });
      try {
        await auditGuildAction(req, conv.guildId, "AI checkpoint restored", { conversationId: id, checkpointId });
      } catch {}
      res.json({ success: true, message: "Server settings restored to checkpoint" });
    } catch (e: any) {
      if (e.message === "Forbidden") return res.status(403).json({ error: "Forbidden" });
      res.status(500).json({ error: e.message });
    }
  }
}

export const aiAgentController = new AiAgentController();
