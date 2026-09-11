import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "JSON", "transaction.json");
export class JsonTransactionRepo {
    store = new JsonStore(FILE_PATH, [], { ttlMs: 15000 });
    async getAll() {
        return this.store.read();
    }
    async getByUserId(userId) {
        const all = await this.getAll();
        return all.filter((item) => item.userId === userId);
    }
    async getByGuildId(guildId, opts) {
        const all = await this.getAll();
        let rows = all.filter((item) => item.guildId === guildId);
        if (opts?.type)
            rows = rows.filter((item) => item.type === opts.type);
        rows = rows.slice().reverse(); // newest first (append-only file)
        if (opts?.limit)
            rows = rows.slice(0, opts.limit);
        return rows;
    }
    async add(txn) {
        await this.store.mutate((all) => {
            all.push(txn);
            return all;
        });
    }
}
