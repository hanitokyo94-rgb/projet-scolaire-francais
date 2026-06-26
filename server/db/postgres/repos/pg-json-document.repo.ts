import { and, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { cloudJsonDocuments } from "../schema/domain.js";

export class PgJsonDocumentRepo {
  private get db() {
    return getDb();
  }

  async get(namespace: string, key: string): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(cloudJsonDocuments)
      .where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key)))
      .limit(1);
    return rows[0]?.data ?? null;
  }

  async getOrDefault<T>(namespace: string, key: string, fallback: T): Promise<T> {
    const value = await this.get(namespace, key);
    return (value ?? fallback) as T;
  }

  async getByNamespace(namespace: string): Promise<Record<string, unknown>> {
    const rows = await this.db
      .select()
      .from(cloudJsonDocuments)
      .where(eq(cloudJsonDocuments.namespace, namespace));
    return Object.fromEntries(rows.map((r) => [r.key, r.data]));
  }

  async save(namespace: string, key: string, data: unknown): Promise<void> {
    await this.db
      .insert(cloudJsonDocuments)
      .values({ namespace, key, data: data as object } as any)
      .onConflictDoUpdate({
        target: [cloudJsonDocuments.namespace, cloudJsonDocuments.key],
        set: { data: data as object, updatedAt: new Date() } as any,
      });
  }

  async delete(namespace: string, key: string): Promise<void> {
    await this.db
      .delete(cloudJsonDocuments)
      .where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key)));
  }
}

export const pgJsonDocuments = new PgJsonDocumentRepo();
