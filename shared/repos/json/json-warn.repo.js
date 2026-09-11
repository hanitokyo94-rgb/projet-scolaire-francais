import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "warn.json");
export class JsonWarnRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 20000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return all[guildId] ?? [];
    }
    async add(guildId, warn) {
        await this.store.mutate((all) => {
            if (!all[guildId])
                all[guildId] = [];
            all[guildId].push(warn);
            return all;
        });
    }
    async save(guildId, warns) {
        await this.store.mutate((all) => {
            all[guildId] = warns;
            return all;
        });
    }
}
