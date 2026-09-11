import { Schema } from "mongoose";
export const ServerMemorySchema = new Schema({
    guildId: { type: String, index: true, required: true },
    key: { type: String, required: true },
    data: Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
}, { collection: "server_memory" });
ServerMemorySchema.index({ guildId: 1, key: 1 }, { unique: true });
