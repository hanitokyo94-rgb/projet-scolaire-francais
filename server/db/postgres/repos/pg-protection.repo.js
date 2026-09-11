import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { protection } from "../schema/domain.js";
export class PgProtectionRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(protection);
        return Object.fromEntries(rows.map((r) => [r.guildId, r.config]));
    }
    async getByGuildId(guildId) {
        const rows = await this.db
            .select()
            .from(protection)
            .where(eq(protection.guildId, guildId))
            .limit(1);
        return rows[0]?.config ?? null;
    }
    async save(guildId, config) {
        await this.db
            .insert(protection)
            .values({
            guildId,
            config: config,
            enabled: true,
        })
            .onConflictDoUpdate({
            target: protection.guildId,
            set: {
                config: config,
                updatedAt: new Date(),
            },
        });
    }
}
