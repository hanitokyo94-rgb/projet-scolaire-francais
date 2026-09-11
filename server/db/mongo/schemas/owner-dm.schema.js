import { Schema } from "mongoose";
export const OwnerDMHistorySchema = new Schema({
    userId: { type: String, index: true, required: true },
    messages: [{
            role: String,
            content: String,
            createdAt: Date,
        }],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
}, { collection: "owner_dm_history" });
