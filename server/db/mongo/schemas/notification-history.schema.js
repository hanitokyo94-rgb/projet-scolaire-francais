import { Schema } from "mongoose";
export const NotificationHistorySchema = new Schema({
    guildId: { type: String, index: true },
    platform: { type: String, enum: ["youtube", "tiktok", "twitch", "kick"] },
    channelId: String,
    contentId: { type: String, index: true },
    postedToDiscordAt: Date,
    embedHash: String,
    metadata: Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now },
}, { collection: "notification_history" });
NotificationHistorySchema.index({ guildId: 1, platform: 1, contentId: 1 }, { unique: true });
