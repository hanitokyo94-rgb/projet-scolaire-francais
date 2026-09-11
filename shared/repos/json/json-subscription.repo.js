import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "subs.json");
export class JsonSubscriptionRepo {
    store = new JsonStore(FILE_PATH, { subscriptions: [] }, { ttlMs: 15000 });
    async getAll() {
        return this.store.read();
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        return all.subscriptions.find((s) => s.guildId === guildId) ?? null;
    }
    async save(sub) {
        const s = sub;
        await this.store.mutate((data) => {
            const arr = data.subscriptions;
            const idx = arr.findIndex((x) => x.guildId === s.guildId);
            if (idx >= 0)
                arr[idx] = s;
            else
                arr.push(s);
            return data;
        });
    }
    async remove(guildId) {
        await this.store.mutate((data) => {
            data.subscriptions = data.subscriptions.filter((s) => s.guildId !== guildId);
            return data;
        });
    }
}
