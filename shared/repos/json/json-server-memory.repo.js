import path from "path";
import fs from "fs";
const BASE_DIR = path.join(process.cwd(), "discord_bot", "core", "memory");
export class JsonServerMemoryRepo {
    filePath(guildId, key) {
        return path.join(BASE_DIR, guildId, `${key}.json`);
    }
    async get(guildId, key) {
        const fp = this.filePath(guildId, key);
        if (!fs.existsSync(fp))
            return null;
        try {
            return JSON.parse(fs.readFileSync(fp, "utf-8"));
        }
        catch {
            return null;
        }
    }
    async save(guildId, key, data) {
        const fp = this.filePath(guildId, key);
        const dir = path.dirname(fp);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(fp, JSON.stringify(data, null, 2));
    }
    async delete(guildId, key) {
        const fp = this.filePath(guildId, key);
        if (fs.existsSync(fp))
            fs.unlinkSync(fp);
    }
}
