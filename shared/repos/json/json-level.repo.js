import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "level.json");
export class JsonLevelRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 10000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return all[guildId] ?? null;
    }
    async getByUserId(guildId, userId) {
        const guild = await this.getByGuildId(guildId);
        return guild?.[userId] ?? null;
    }
    async save(guildId, userId, data) {
        await this.store.mutate((all) => {
            if (!all[guildId])
                all[guildId] = {};
            all[guildId][userId] = data;
            return all;
        });
    }
    async saveGuild(guildId, data) {
        await this.store.mutate((all) => {
            all[guildId] = data;
            return all;
        });
    }
}
