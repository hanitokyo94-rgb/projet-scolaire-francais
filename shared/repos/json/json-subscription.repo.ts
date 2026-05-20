import path from "path";
import { JsonStore } from "./json-store.js";
import type { ISubscriptionRepo, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "subs.json");

export class JsonSubscriptionRepo implements ISubscriptionRepo {
  private store = new JsonStore<{ subscriptions: unknown[] }>(FILE_PATH, { subscriptions: [] }, { ttlMs: 15000 });

  async getAll(): Promise<{ subscriptions: unknown[] }> {
    return this.store.read();
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const all = await this.getAll();
    return (all.subscriptions as Array<Record<string, unknown>>).find((s) => s.guildId === guildId) ?? null;
  }

  async save(sub: unknown): Promise<void> {
    const s = sub as Record<string, unknown>;
    await this.store.mutate((data) => {
      const arr = data.subscriptions as Array<Record<string, unknown>>;
      const idx = arr.findIndex((x) => (x.guildId as string) === (s.guildId as string));
      if (idx >= 0) arr[idx] = s;
      else arr.push(s);
      return data;
    });
  }

  async remove(guildId: GuildId): Promise<void> {
    await this.store.mutate((data) => {
      data.subscriptions = (data.subscriptions as Array<Record<string, unknown>>).filter(
        (s) => (s.guildId as string) !== guildId
      );
      return data;
    });
  }
}
