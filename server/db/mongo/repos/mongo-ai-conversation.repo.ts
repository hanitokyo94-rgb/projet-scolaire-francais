import mongoose from "mongoose";
import {
  AIConversationSchema,
  UsageEventSchema,
  ServerMemorySchema,
} from "../schemas/index.js";
import type { IAIConversationRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId, UserId } from "../../../../shared/repos/types.js";

const AIConversation = () =>
  mongoose.models["ai_conversations"] ??
  mongoose.model("ai_conversations", AIConversationSchema);

export class MongoAIConversationRepo implements IAIConversationRepo {
  async getById(id: string): Promise<unknown | null> {
    return AIConversation().findById(id).lean();
  }

  async getByGuildUser(guildId: GuildId, userId: UserId): Promise<unknown[]> {
    return AIConversation()
      .find({ guildId, userId })
      .sort({ lastMessageAt: -1 })
      .lean();
  }

  async save(id: string, conv: unknown): Promise<void> {
    const c = conv as Record<string, unknown>;
    await AIConversation().findByIdAndUpdate(
      id,
      { $set: { ...c, _id: id } },
      { upsert: true, new: true }
    );
  }

  async delete(id: string): Promise<void> {
    await AIConversation().findByIdAndDelete(id);
  }
}
