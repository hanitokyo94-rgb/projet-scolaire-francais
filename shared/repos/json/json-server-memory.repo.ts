import path from "path";
import fs from "fs";
import { JsonStore } from "./json-store.js";
import type { IServerMemoryRepo, GuildId } from "../interfaces.js";

const BASE_DIR = path.join(process.cwd(), "discord_bot", "core", "memory");

export class JsonServerMemoryRepo implements IServerMemoryRepo {
  private filePath(guildId: GuildId, key: string): string {
    return path.join(BASE_DIR, guildId, `${key}.json`);
  }

  async get(guildId: GuildId, key: string): Promise<unknown | null> {
    const fp = this.filePath(guildId, key);
    if (!fs.existsSync(fp)) return null;
    try {
      return JSON.parse(fs.readFileSync(fp, "utf-8"));
    } catch {
      return null;
    }
  }

  async save(guildId: GuildId, key: string, data: unknown): Promise<void> {
    const fp = this.filePath(guildId, key);
    const dir = path.dirname(fp);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fp, JSON.stringify(data, null, 2));
  }

  async delete(guildId: GuildId, key: string): Promise<void> {
    const fp = this.filePath(guildId, key);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
}
