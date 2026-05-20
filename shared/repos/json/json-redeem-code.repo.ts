import path from "path";
import { JsonStore } from "./json-store.js";
import type { IRedeemCodeRepo } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "codes.json");

export class JsonRedeemCodeRepo implements IRedeemCodeRepo {
  private store = new JsonStore<Record<string, unknown>>(FILE_PATH, {}, { ttlMs: 30000 });

  async getAll(): Promise<Record<string, unknown>> {
    return this.store.read();
  }

  async getByCode(code: string): Promise<unknown | null> {
    const all = await this.getAll();
    return (all[code] as unknown) ?? null;
  }

  async save(code: string, data: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as Record<string, unknown>)[code] = data;
      return all;
    });
  }
}
