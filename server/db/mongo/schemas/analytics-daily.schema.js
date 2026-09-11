import { Schema } from "mongoose";
export const AnalyticsDailySchema = new Schema({
    guildId: { type: String, index: true },
    day: { type: Date, index: true },
    events: Number,
    costMicroCredits: Number,
    aiCalls: Number,
    imageGens: Number,
    newUsers: Number,
    createdAt: { type: Date, default: Date.now },
}, { collection: "analytics_daily" });
AnalyticsDailySchema.index({ guildId: 1, day: -1 });
