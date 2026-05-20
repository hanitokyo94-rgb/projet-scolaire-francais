import path from "path";
import { JsonStore } from "./json-store.js";
import type { IWarnRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "warn.json");

export class JsonWarnRepo implements IWarnRepo {
  private store = new JsonStore<Record<GuildId, unknown[]>>(FILE_PATH, {}, { ttlMs: 20000 });

  async getAll(): Promise<Record<GuildId, unknown[]>> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    const all = await this.getAll();
    return (all[guildId] as unknown[]) ?? [];
  }

  async add(guildId: GuildId, warn: unknown): Promise<void> {
    await this.store.mutate((all) => {
      if (!all[guildId]) all[guildId] = [];
      (all[guildId] as unknown[]).push(warn);
      return all;
    });
  }

  async save(guildId: GuildId, warns: unknown[]): Promise<void> {
    await this.store.mutate((all) => {
      all[guildId] = warns;
      return all;
    });
  }
}
