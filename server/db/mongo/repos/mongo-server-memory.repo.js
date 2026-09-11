import mongoose from "mongoose";
import { ServerMemorySchema } from "../schemas/index.js";
function getServerMemoryModel() {
    return mongoose.models["server_memory"] ??
        mongoose.model("server_memory", ServerMemorySchema);
}
export class MongoServerMemoryRepo {
    async get(guildId, key) {
        const doc = await getServerMemoryModel().findOne({ guildId, key }).lean();
        return doc?.data ?? null;
    }
    async save(guildId, key, data) {
        await getServerMemoryModel().findOneAndUpdate({ guildId, key }, { $set: { data, updatedAt: new Date() } }, { upsert: true });
    }
    async delete(guildId, key) {
        await getServerMemoryModel().deleteOne({ guildId, key });
    }
}
