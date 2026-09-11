import { Schema } from "mongoose";
export const ImageGenerationHistorySchema = new Schema({
    guildId: { type: String, index: true },
    userId: { type: String, index: true },
    prompt: String,
    imageUrl: String,
    model: String,
    costMicroCredits: Number,
    createdAt: { type: Date, default: Date.now, index: true },
}, { collection: "image_generation_history" });
