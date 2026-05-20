import path from "path";
import { JsonStore } from "./json-store.js";
import type { IGuildSettingsRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "settings.json");

export class JsonGuildSettingsRepo implements IGuildSettingsRepo {
  private store = new JsonStore<Record<GuildId, unknown>>(FILE_PATH, {}, { ttlMs: 10000 });

  async getAll(): Promise<Record<GuildId, unknown>> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const all = await this.getAll();
    return (all[guildId] as unknown) ?? null;
  }

  async save(guildId: GuildId, settings: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as Record<GuildId, unknown>)[guildId] = settings;
      return all;
    });
  }

  async delete(guildId: GuildId): Promise<void> {
    await this.store.mutate((all) => {
      delete (all as Record<GuildId, unknown>)[guildId];
      return all;
    });
  }
}
