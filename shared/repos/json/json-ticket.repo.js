import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "ticket-store.json");
export class JsonTicketRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 5000 });
    async getAll() {
        return this.store.read();
    }
    async getById(id) {
        const all = await this.getAll();
        return all[id] ?? null;
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        const filtered = {};
        for (const [k, v] of Object.entries(all)) {
            if (v?.guildId === guildId)
                filtered[k] = v;
        }
        return filtered;
    }
    async save(id, ticket) {
        await this.store.mutate((all) => {
            all[id] = ticket;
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
