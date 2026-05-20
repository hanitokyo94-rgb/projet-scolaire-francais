import path from "path";
import { JsonStore } from "./json-store.js";
import type { ITicketRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "ticket-store.json");

export class JsonTicketRepo implements ITicketRepo {
  private store = new JsonStore<Record<string, unknown>>(FILE_PATH, {}, { ttlMs: 5000 });

  async getAll(): Promise<Record<string, unknown>> {
    return this.store.read();
  }

  async getById(id: string): Promise<unknown | null> {
    const all = await this.getAll();
    return (all[id] as unknown) ?? null;
  }

  async getByGuildId(guildId: GuildId): Promise<Record<string, unknown>> {
    const all = await this.getAll();
    const filtered: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(all)) {
      if ((v as Record<string, unknown>)?.guildId === guildId) filtered[k] = v;
    }
    return filtered;
  }

  async save(id: string, ticket: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as Record<string, unknown>)[id] = ticket;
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
