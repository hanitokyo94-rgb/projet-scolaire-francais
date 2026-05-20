import path from "path";
import { JsonStore } from "./json-store.js";
import type { ICharacterPersonaRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "charcters.json");

export class JsonCharacterPersonaRepo implements ICharacterPersonaRepo {
  private store = new JsonStore<Record<string, unknown>>(FILE_PATH, {}, { ttlMs: 20000 });

  async getAll(): Promise<Record<string, unknown>> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    const all = await this.getAll();
    return Object.values(all).filter((c) => (c as Record<string, unknown>).guildId === guildId);
  }

  async getById(id: string): Promise<unknown | null> {
    const all = await this.getAll();
    return (all[id] as unknown) ?? null;
  }

  async save(id: string, data: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as Record<string, unknown>)[id] = data;
      return all;
    });
  }

  async delete(id: string): Promise<void> {
    await this.store.mutate((all) => {
      delete (all as Record<string, unknown>)[id];
      return all;
    });
  }
}
