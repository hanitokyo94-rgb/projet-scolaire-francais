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
    return (all as Array<Record<string, unknown>>).filter((t) => t.userId === userId);
  }

  async add(txn: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as unknown[]).push(txn);
      return all;
    });
  }
}
