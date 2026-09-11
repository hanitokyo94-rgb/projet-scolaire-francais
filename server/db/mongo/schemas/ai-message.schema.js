import { Schema } from "mongoose";
export const AIMessageBucketSchema = new Schema({
    _id: String,
    conversationId: { type: String, index: true },
    bucketIndex: Number,
    messages: [{
            id: String,
            role: { type: String, enum: ["user", "assistant", "system", "tool"] },
            content: Schema.Types.Mixed,
            tools: [Schema.Types.Mixed],
            steps: [Schema.Types.Mixed],
            error: String,
            tokens: Number,
            createdAt: Date,
        }],
    count: { type: Number, default: 0 },
    startAt: Date,
    endAt: Date,
}, { collection: "ai_messages" });
AIMessageBucketSchema.index({ conversationId: 1, bucketIndex: -1 });
