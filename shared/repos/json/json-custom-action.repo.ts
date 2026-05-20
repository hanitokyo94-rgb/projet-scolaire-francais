import path from "path";
import { JsonStore } from "./json-store.js";
import type { ICustomActionRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "custom-actions.json");

export class JsonCustomActionRepo implements ICustomActionRepo {
  private store = new JsonStore<Record<GuildId, unknown[]>>(FILE_PATH, {}, { ttlMs: 20000 });

  async getAll(): Promise<Record<GuildId, unknown[]>> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    const all = await this.getAll();
    return (all[guildId] as unknown[]) ?? [];
  }

  async save(guildId: GuildId, actions: unknown[]): Promise<void> {
    await this.store.mutate((all) => {
      all[guildId] = actions;
      return all;
    });
  }
}
