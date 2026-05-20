import path from "path";
import { JsonStore } from "./json-store.js";
import type { IStreamingSubscriptionRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "JSON", "streaming-subs.json");

export class JsonStreamingSubscriptionRepo implements IStreamingSubscriptionRepo {
  private store = new JsonStore<unknown[]>(FILE_PATH, [], { ttlMs: 15000 });

  async getAll(): Promise<unknown[]> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    const all = await this.getAll();
    return (all as Array<Record<string, unknown>>).filter((s) => s.guildId === guildId);
  }

  async save(sub: unknown): Promise<void> {
    const s = sub as Record<string, unknown>;
    await this.store.mutate((all) => {
      const arr = all as Array<Record<string, unknown>>;
      const idx = arr.findIndex((x) => (x.id as string) === (s.id as string));
      if (idx >= 0) arr[idx] = s;
      else arr.push(s);
      return arr;
    });
  }

  async remove(id: string): Promise<void> {
    await this.store.mutate((all) => {
      return (all as Array<Record<string, unknown>>).filter((s) => (s.id as string) !== id);
    });
  }
}
