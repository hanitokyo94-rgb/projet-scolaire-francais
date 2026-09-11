import { Schema } from "mongoose";
export const TempVoiceConfigSchema = new Schema({
    guildId: { type: String, index: true, required: true, unique: true },
    config: Schema.Types.Mixed,
    updatedAt: { type: Date, default: Date.now },
}, { collection: "temp_voice_configs" });
