import { Schema } from "mongoose";
export const ModerationWarnSchema = new Schema({
    guildId: { type: String, index: true, required: true },
    userId: { type: String, index: true, required: true },
    moderatorId: { type: String, required: true },
    reason: String,
    createdAt: { type: Date, default: Date.now, index: true },
}, { collection: "moderation_warns" });
ModerationWarnSchema.index({ guildId: 1, userId: 1, createdAt: -1 });
