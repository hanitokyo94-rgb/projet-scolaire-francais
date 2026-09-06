import { repos } from "../../shared/repos/registry.js";
import { getEnv } from "../../shared/config/env.js";
import {
  getActiveModelsList,
  sortModelsByHealthAndSpeed,
  getEmergencyFallbackCandidates,
} from "../lib/ai-model-resolver.js";

export class ConversationService {
  public async getConversations(userId: string, guildId: string) {
    const list = await repos.aiConversationRepo.getByGuildUser(guildId, userId) as any[];
    return list.map(c => ({
      id: c._id,
      title: c.title || "New Chat",
      guildId: c.guildId,
      guildName: c.metadata?.guildName || "",
      createdAt: new Date(c.createdAt || Date.now()).getTime(),
      updatedAt: new Date(c.updatedAt || Date.now()).getTime(),
      totalMessages: c.totalMessages || 0,
      messages: [],
    }));
  }

  public async getConversation(id: string, userId: string) {
    const conv = await repos.aiConversationRepo.getById(id) as any;
    if (!conv) return null;
    if (conv.userId !== userId) throw new Error("Forbidden");

    const messages = await repos.aiConversationRepo.getMessages(id);
    return {
      id: conv._id,
      title: conv.title || "New Chat",
      guildId: conv.guildId,
      guildName: conv.metadata?.guildName || "",
      createdAt: new Date(conv.createdAt || Date.now()).getTime(),
      updatedAt: new Date(conv.updatedAt || Date.now()).getTime(),
      totalMessages: conv.totalMessages || messages.length,
      messages,
    };
  }

  public async createConversation(id: string, userId: string, guildId: string, guildName: string) {
    const conv = {
      _id: id,
      guildId,
      userId,
      title: "New Chat",
      plan: "free",
      metadata: { guildName },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await repos.aiConversationRepo.save(id, conv);
    return {
      id,
      title: "New Chat",
      guildId,
      guildName,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      totalMessages: 0,
      messages: [],
    };
  }

  public async deleteConversation(id: string, userId: string) {
    const conv = await repos.aiConversationRepo.getById(id) as any;
    if (!conv) throw new Error("Conversation not found");
    if (conv.userId !== userId) throw new Error("Forbidden");
    await repos.aiConversationRepo.delete(id);
  }

  public async getOrCreateConversationForAgent(conversationId: string, userId: string, guildId: string, guildName: string) {
    let conv = await repos.aiConversationRepo.getById(conversationId) as any;
    if (!conv) {
      conv = {
        _id: conversationId,
        guildId,
        userId,
        title: "New Chat",
        plan: "free",
        metadata: { guildName },
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await repos.aiConversationRepo.save(conversationId, conv);
    }
    if (conv.userId !== userId) throw new Error("Forbidden");
    return conv;
  }

  public async getHistory(conversationId: string) {
    const savedMsgs = await repos.aiConversationRepo.getMessages(conversationId) as any[];
    return savedMsgs
      .filter((m) => m.role !== "assistant" || m.content || m.error)
      .map((m) => ({ role: m.role, content: m.content || "" }));
  }

  public async addUserMessage(conversationId: string, message: string) {
    const userMsg = {
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: "user",
      content: message,
      createdAt: new Date(),
    };
    await repos.aiConversationRepo.addMessage(conversationId, userMsg);
  }

  public async addAssistantMessageAndUpdateMetadata(conversationId: string, reply: string, steps: any[], message: string, checkpointId?: string): Promise<string | undefined> {
    const assistantMsg = {
      id: `assistant_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: "assistant",
      content: reply,
      steps,
      ...(checkpointId ? { checkpointId, checkpointAt: new Date().toISOString() } : {}),
      createdAt: new Date(),
    };
    await repos.aiConversationRepo.addMessage(conversationId, assistantMsg);

    const conv = await repos.aiConversationRepo.getById(conversationId) as any;
    if (conv) {
      conv.lastMessageAt = new Date();
      conv.totalMessages = (conv.totalMessages || 0) + 2;

      let returnedTitle: string | undefined = undefined;

      if (conv.title === "New Chat") {
        try {
          const titlePrompt = `Based on the following user message to an AI assistant, write a concise, professional title for the chat conversation. The title MUST be in the same language as the user's message (Arabic if the message is in Arabic, English if the message is in English). The title should be extremely short (2 to 5 words max). Do not include quotes, markdown formatting, or any extra text. Just return the clean title.\n\nUser Message: "${message}"`;
          
          const activeModels = await getActiveModelsList();
          const sortedModels = sortModelsByHealthAndSpeed(activeModels);
          const emergencyCandidates = getEmergencyFallbackCandidates();
          const candidates = [...sortedModels, ...emergencyCandidates];

          for (const model of candidates) {
            try {
              const apiUrl = `${model.apiUrl.replace(/\/$/, "")}/chat/completions`;
              const headers: Record<string, string> = { "Content-Type": "application/json" };
              if (model.apiKey) headers["Authorization"] = `Bearer ${model.apiKey}`;

              const controller = new AbortController();
              const timeoutId = setTimeout(() => controller.abort(), 10000);

              const titleRes = await fetch(apiUrl, {
                method: "POST",
                headers,
                body: JSON.stringify({
                  model: model.modelId,
                  messages: [{ role: "user", content: titlePrompt }],
                  max_tokens: 30,
                  temperature: 0.5,
                }),
                signal: controller.signal,
              });

              clearTimeout(timeoutId);

              if (titleRes.ok) {
                const titleData = await titleRes.json();
                const rawTitle = titleData.choices?.[0]?.message?.content;
                if (rawTitle) {
                  const cleanTitle = rawTitle.replace(/["']/g, "").trim();
                  if (cleanTitle) {
                    conv.title = cleanTitle;
                    returnedTitle = cleanTitle;
                    break;
                  }
                }
              }
            } catch {
              // Try next model
            }
          }
        } catch (e) {
          conv.title = message.slice(0, 30) + (message.length > 30 ? "..." : "");
        }
      }

      await repos.aiConversationRepo.save(conversationId, conv);
      return returnedTitle;
    }
    return undefined;
  }
}

export const conversationService = new ConversationService();
