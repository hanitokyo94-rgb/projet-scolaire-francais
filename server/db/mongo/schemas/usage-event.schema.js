import { Schema } from "mongoose";
export const UsageEventSchema = new Schema({
    guildId: { type: String, index: true, required: true },
    userId: { type: String, index: true },
    type: { type: String, enum: ["ai_call", "action", "image_gen", "voice", "tool", "join", "leave"], required: true },
    model: String,
    inputTokens: Number,
    outputTokens: Number,
    costMicroCredits: Number,
    balanceBefore: Number,
    balanceAfter: Number,
    durationMs: Number,
    success: Boolean,
    errorCode: String,
    metadata: Schema.Types.Mixed,
    timestamp: { type: Date, default: Date.now, index: true },
}, { collection: "usage_events" });
UsageEventSchema.index({ guildId: 1, timestamp: -1 });
UsageEventSchema.index({ userId: 1, timestamp: -1 });
UsageEventSchema.index({ timestamp: -1 });
