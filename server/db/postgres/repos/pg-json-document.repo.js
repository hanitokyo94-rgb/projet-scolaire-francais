import { and, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { cloudJsonDocuments } from "../schema/domain.js";
export class PgJsonDocumentRepo {
    get db() {
        return getDb();
    }
    async get(namespace, key) {
        const rows = await this.db
            .select()
            .from(cloudJsonDocuments)
            .where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key)))
            .limit(1);
        return rows[0]?.data ?? null;
    }
    async getOrDefault(namespace, key, fallback) {
        const value = await this.get(namespace, key);
        return (value ?? fallback);
    }
    async getByNamespace(namespace) {
        const rows = await this.db
            .select()
            .from(cloudJsonDocuments)
            .where(eq(cloudJsonDocuments.namespace, namespace));
        return Object.fromEntries(rows.map((r) => [r.key, r.data]));
    }
    async save(namespace, key, data) {
        await this.db
            .insert(cloudJsonDocuments)
            .values({ namespace, key, data: data })
            .onConflictDoUpdate({
            target: [cloudJsonDocuments.namespace, cloudJsonDocuments.key],
            set: { data: data, updatedAt: new Date() },
        });
    }
    async delete(namespace, key) {
        await this.db
            .delete(cloudJsonDocuments)
            .where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key)));
    }
}
export const pgJsonDocuments = new PgJsonDocumentRepo();
