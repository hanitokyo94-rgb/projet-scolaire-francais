import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "settings.json");
export class JsonGuildSettingsRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 10000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return all[guildId] ?? null;
    }
    async save(guildId, settings) {
        await this.store.mutate((all) => {
            all[guildId] = settings;
            return all;
        });
    }
    async delete(guildId) {
        await this.store.mutate((all) => {
            delete all[guildId];
            return all;
        });
    }
}
