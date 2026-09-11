import mongoose from "mongoose";
import { TempVoiceConfigSchema } from "../schemas/index.js";
function getModel() {
    return mongoose.models["temp_voice_config"] ??
        mongoose.model("temp_voice_config", TempVoiceConfigSchema);
}
export class MongoTempVoiceConfigRepo {
    async getAll() {
        const docs = await getModel().find({}).lean();
        const out = {};
        for (const d of docs) {
            out[d.guildId] = d.config ?? null;
        }
        return out;
    }
    async getByGuildId(guildId) {
        const doc = await getModel().findOne({ guildId }).lean();
        return doc?.config ?? null;
    }
    async save(guildId, config) {
        await getModel().findOneAndUpdate({ guildId }, { $set: { config, updatedAt: new Date() } }, { upsert: true });
    }
    async delete(guildId) {
        await getModel().deleteOne({ guildId });
    }
}
