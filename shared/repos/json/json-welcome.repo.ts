import path from "path";
import { JsonStore } from "./json-store.js";
import type { IWelcomeRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "welcome.json");

export class JsonWelcomeRepo implements IWelcomeRepo {
  private store = new JsonStore<Record<GuildId, unknown>>(FILE_PATH, {}, { ttlMs: 20000 });

  async getAll(): Promise<Record<GuildId, unknown>> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const all = await this.getAll();
    return (all[guildId] as unknown) ?? null;
  }

  async save(guildId: GuildId, config: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as Record<GuildId, unknown>)[guildId] = config;
      return all;
    });
  }
}
