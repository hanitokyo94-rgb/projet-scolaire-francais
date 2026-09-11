import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "JSON", "users.json");
export class JsonUserRepo {
    store = new JsonStore(FILE_PATH, [], { ttlMs: 15000 });
    async getAll() {
        return this.store.read();
    }
    async getById(id) {
        const users = await this.getAll();
        return users.find((u) => u.id === id) ?? null;
    }
    async getByDiscordId(discordId) {
        const users = await this.getAll();
        return users.find((u) => u.discordId === discordId) ?? null;
    }
    async getByGithubId(githubId) {
        const users = await this.getAll();
        return users.find((u) => u.githubId === githubId) ?? null;
    }
    async save(user) {
        const u = user;
        await this.store.mutate((users) => {
            const arr = users;
            const idx = arr.findIndex((x) => x.id === u.id);
            if (idx >= 0)
                arr[idx] = u;
            else
                arr.push(u);
            return arr;
        });
    }
    async saveMany(users) {
        await this.store.write(users);
    }
}
