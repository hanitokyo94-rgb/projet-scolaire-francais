import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "charcters.json");
export class JsonCharacterPersonaRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 20000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return Object.values(all).filter((c) => c.guildId === guildId);
    }
    async getById(id) {
        const all = await this.getAll();
        return all[id] ?? null;
    }
    async save(id, data) {
        await this.store.mutate((all) => {
            all[id] = data;
            return all;
        });
    }
    async delete(id) {
        await this.store.mutate((all) => {
            delete all[id];
            return all;
        });
    }
}
