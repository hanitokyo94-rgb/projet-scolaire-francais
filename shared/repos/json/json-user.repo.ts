import path from "path";
import { JsonStore } from "./json-store.js";
import type { IUserRepo } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "JSON", "users.json");

export class JsonUserRepo implements IUserRepo {
  private store = new JsonStore<unknown[]>(FILE_PATH, [], { ttlMs: 15000 });

  async getAll(): Promise<unknown[]> {
    return this.store.read();
  }

  async getById(id: string): Promise<unknown | null> {
    const users = await this.getAll();
    return (users as Array<Record<string, unknown>>).find((u) => u.id === id) ?? null;
  }

  async getByDiscordId(discordId: string): Promise<unknown | null> {
    const users = await this.getAll();
    return (users as Array<Record<string, unknown>>).find((u) => u.discordId === discordId) ?? null;
  }

  async getByGithubId(githubId: string): Promise<unknown | null> {
    const users = await this.getAll();
    return (users as Array<Record<string, unknown>>).find((u) => u.githubId === githubId) ?? null;
  }

  async save(user: unknown): Promise<void> {
    const u = user as Record<string, unknown>;
    await this.store.mutate((users) => {
      const arr = users as Array<Record<string, unknown>>;
      const idx = arr.findIndex((x) => x.id === u.id);
      if (idx >= 0) arr[idx] = u;
      else arr.push(u);
      return arr;
    });
  }

  async saveMany(users: unknown[]): Promise<void> {
    await this.store.write(users);
  }
}
