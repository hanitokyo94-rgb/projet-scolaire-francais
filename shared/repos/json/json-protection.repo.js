import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "protection.json");
export class JsonProtectionRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 20000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return all[guildId] ?? null;
    }
    async save(guildId, config) {
        await this.store.mutate((all) => {
            all[guildId] = config;
            return all;
        });
    }
}
