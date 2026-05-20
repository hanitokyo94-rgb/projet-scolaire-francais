import path from "path";
import { JsonStore } from "./json-store.js";
import type { ILevelRepo, GuildId, UserId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "level.json");

export class JsonLevelRepo implements ILevelRepo {
  private store = new JsonStore<Record<GuildId, Record<UserId, unknown>>>(FILE_PATH, {}, { ttlMs: 10000 });

  async getAll(): Promise<Record<GuildId, Record<UserId, unknown>>> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<Record<UserId, unknown> | null> {
    const all = await this.getAll();
    return (all[guildId] as Record<UserId, unknown>) ?? null;
  }

  async getByUserId(guildId: GuildId, userId: UserId): Promise<unknown | null> {
    const guild = await this.getByGuildId(guildId);
    return guild?.[userId] ?? null;
  }

  async save(guildId: GuildId, userId: UserId, data: unknown): Promise<void> {
    await this.store.mutate((all) => {
      if (!all[guildId]) all[guildId] = {};
      (all[guildId] as Record<UserId, unknown>)[userId] = data;
      return all;
    });
  }

  async saveGuild(guildId: GuildId, data: Record<UserId, unknown>): Promise<void> {
    await this.store.mutate((all) => {
      all[guildId] = data;
      return all;
    });
  }
}
