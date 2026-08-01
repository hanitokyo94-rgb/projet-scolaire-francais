import path from "path";
import { JsonStore } from "./json-store.js";
import type { ITransactionRepo } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "JSON", "transaction.json");

export class JsonTransactionRepo implements ITransactionRepo {
  private store = new JsonStore<unknown[]>(FILE_PATH, [], { ttlMs: 15000 });

  async getAll(): Promise<unknown[]> {
    return this.store.read();
  }

  async getByUserId(userId: string): Promise<unknown[]> {
    const all = await this.getAll();
    return (all as Array<Record<string, unknown>>).filter((item) => item.userId === userId);
  }

  async getByGuildId(
    guildId: string,
    opts?: { type?: string; limit?: number },
  ): Promise<unknown[]> {
    const all = await this.getAll();
    let rows = (all as Array<Record<string, unknown>>).filter((item) => item.guildId === guildId);
    if (opts?.type) rows = rows.filter((item) => item.type === opts.type);
    rows = rows.slice().reverse(); // newest first (append-only file)
    if (opts?.limit) rows = rows.slice(0, opts.limit);
    return rows;
  }

  async add(txn: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as unknown[]).push(txn);
      return all;
    });
  }
}
