import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "custom-actions.json");
export class JsonCustomActionRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 20000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return all[guildId] ?? [];
    }
    async save(guildId, actions) {
        await this.store.mutate((all) => {
            all[guildId] = actions;
            return all;
        });
    }
}
