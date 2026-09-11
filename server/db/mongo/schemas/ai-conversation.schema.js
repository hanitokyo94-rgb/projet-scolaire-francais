import { Schema } from "mongoose";
export const AIConversationSchema = new Schema({
    _id: { type: String, default: () => crypto.randomUUID() },
    guildId: { type: String, index: true, required: true },
    userId: { type: String, index: true, required: true },
    title: { type: String, default: "New Chat" },
    channelId: String,
    characterId: { type: String, index: true },
    plan: { type: String, enum: ["free", "pro", "max"], required: true },
    model: String,
    totalMessages: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    totalCost: { type: Number, default: 0 },
    lastMessageAt: { type: Date, index: true },
    closedAt: Date,
    metadata: Schema.Types.Mixed,
}, { timestamps: true, collection: "ai_conversations" });
AIConversationSchema.index({ guildId: 1, userId: 1, lastMessageAt: -1 });
AIConversationSchema.index({ guildId: 1, characterId: 1, lastMessageAt: -1 });
