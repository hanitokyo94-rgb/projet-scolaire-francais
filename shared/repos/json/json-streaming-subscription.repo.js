import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "JSON", "streaming-subs.json");
export class JsonStreamingSubscriptionRepo {
    store = new JsonStore(FILE_PATH, [], { ttlMs: 15000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return all.filter((s) => s.guildId === guildId);
    }
    async save(sub) {
        const s = sub;
        await this.store.mutate((all) => {
            const arr = all;
            const idx = arr.findIndex((x) => x.id === s.id);
            if (idx >= 0)
                arr[idx] = s;
            else
                arr.push(s);
            return arr;
        });
    }
    async remove(id) {
        await this.store.mutate((all) => {
            return all.filter((s) => s.id !== id);
        });
    }
}
