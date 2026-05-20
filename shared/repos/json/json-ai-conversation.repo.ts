import path from "path";
import fs from "fs";
import type { IAIConversationRepo, GuildId, UserId } from "../interfaces.js";

const BASE_DIR = path.join(process.cwd(), "Chatcharcterai");

export class JsonAIConversationRepo implements IAIConversationRepo {
  private filePath(guildId: GuildId, charId: string): string {
    return path.join(BASE_DIR, guildId, `${charId}.json`);
  }

  async getById(id: string): Promise<unknown | null> {
    const parts = id.split(":");
    if (parts.length < 2) return null;
    const fp = this.filePath(parts[0], parts[1]);
    if (!fs.existsSync(fp)) return null;
    try {
      return JSON.parse(fs.readFileSync(fp, "utf-8"));
    } catch {
      return null;
    }
  }

  async getByGuildUser(guildId: GuildId, _userId: UserId): Promise<unknown[]> {
    const dir = path.join(BASE_DIR, guildId);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => {
        try {
          return JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"));
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  }

  async save(id: string, conv: unknown): Promise<void> {
    const parts = id.split(":");
    if (parts.length < 2) return;
    const fp = this.filePath(parts[0], parts[1]);
    const dir = path.dirname(fp);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fp, JSON.stringify(conv, null, 2));
  }

  async delete(id: string): Promise<void> {
    const parts = id.split(":");
    if (parts.length < 2) return;
    const fp = this.filePath(parts[0], parts[1]);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
}
