import path from "path";
import fs from "fs";
const BASE_DIR = path.join(process.cwd(), "Chatcharcterai");
export class JsonAIConversationRepo {
    filePath(guildId, charId) {
        return path.join(BASE_DIR, guildId, `${charId}.json`);
    }
    async getById(id) {
        const parts = id.split(":");
        if (parts.length < 2)
            return null;
        const fp = this.filePath(parts[0], parts[1]);
        if (!fs.existsSync(fp))
            return null;
        try {
            return JSON.parse(fs.readFileSync(fp, "utf-8"));
        }
        catch {
            return null;
        }
    }
    async getByGuildUser(guildId, _userId) {
        const dir = path.join(BASE_DIR, guildId);
        if (!fs.existsSync(dir))
            return [];
        return fs.readdirSync(dir)
            .filter((f) => f.endsWith(".json"))
            .map((f) => {
            try {
                return JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"));
            }
            catch {
                return null;
            }
        })
            .filter(Boolean);
    }
    async save(id, conv) {
        const parts = id.split(":");
        if (parts.length < 2)
            return;
        const fp = this.filePath(parts[0], parts[1]);
        const dir = path.dirname(fp);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(fp, JSON.stringify(conv, null, 2));
    }
    async delete(id) {
        const parts = id.split(":");
        if (parts.length < 2)
            return;
        const fp = this.filePath(parts[0], parts[1]);
        if (fs.existsSync(fp))
            fs.unlinkSync(fp);
    }
    async getMessages(conversationId) {
        const parts = conversationId.split(":");
        if (parts.length < 2)
            return [];
        const fp = this.filePath(parts[0], parts[1]);
        if (!fs.existsSync(fp))
            return [];
        try {
            const data = JSON.parse(fs.readFileSync(fp, "utf-8"));
            return data.messages || [];
        }
        catch {
            return [];
        }
    }
    async addMessage(conversationId, message) {
        const parts = conversationId.split(":");
        if (parts.length < 2)
            return;
        const fp = this.filePath(parts[0], parts[1]);
        const dir = path.dirname(fp);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        let data = { _id: conversationId, guildId: parts[0], characterId: parts[1], messages: [] };
        if (fs.existsSync(fp)) {
            try {
                data = JSON.parse(fs.readFileSync(fp, "utf-8"));
            }
            catch { }
        }
        if (!data.messages)
            data.messages = [];
        data.messages.push(message);
        fs.writeFileSync(fp, JSON.stringify(data, null, 2));
    }
}
