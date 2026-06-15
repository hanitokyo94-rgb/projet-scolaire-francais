import mongoose from "mongoose";
import {
  AIConversationSchema,
  AIMessageBucketSchema,
  UsageEventSchema,
  ServerMemorySchema,
} from "../schemas/index.js";
import type { IAIConversationRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId, UserId } from "../../../../shared/repos/types.js";

const AIConversation = () =>
  mongoose.models["ai_conversations"] ??
  mongoose.model("ai_conversations", AIConversationSchema);

const AIMessageBucket = () =>
  mongoose.models["ai_messages"] ??
  mongoose.model("ai_messages", AIMessageBucketSchema);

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
    await AIMessageBucket().deleteMany({ conversationId: id });
  }

  async getMessages(conversationId: string): Promise<unknown[]> {
    const buckets = await AIMessageBucket()
      .find({ conversationId })
      .sort({ bucketIndex: 1 })
      .lean();
    return buckets.reduce((acc: any[], b: any) => acc.concat(b.messages || []), []);
  }

  async addMessage(conversationId: string, message: unknown): Promise<void> {
    const latestBucket = await AIMessageBucket()
      .findOne({ conversationId })
      .sort({ bucketIndex: -1 });

    const msg = message as Record<string, unknown>;
    if (!msg.createdAt) msg.createdAt = new Date();

    if (!latestBucket) {
      await AIMessageBucket().create({
        _id: `${conversationId}:0`,
        conversationId,
        bucketIndex: 0,
        messages: [msg],
        count: 1,
        startAt: msg.createdAt,
        endAt: msg.createdAt,
      });
    } else if (latestBucket.count < 100) {
      await AIMessageBucket().findByIdAndUpdate(
        latestBucket._id,
        {
          $push: { messages: msg },
          $inc: { count: 1 },
          $set: { endAt: msg.createdAt },
        }
      );
    } else {
      const nextIndex = latestBucket.bucketIndex + 1;
      await AIMessageBucket().create({
        _id: `${conversationId}:${nextIndex}`,
        conversationId,
        bucketIndex: nextIndex,
        messages: [msg],
        count: 1,
        startAt: msg.createdAt,
        endAt: msg.createdAt,
      });
    }
  }
}
