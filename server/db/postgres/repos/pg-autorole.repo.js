import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { autoroles } from "../schema/domain.js";
export class PgAutoroleRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(autoroles);
        return Object.fromEntries(rows.map((r) => [r.guildId, r.config]));
    }
    async getByGuildId(guildId) {
        const rows = await this.db
            .select()
            .from(autoroles)
            .where(eq(autoroles.guildId, guildId))
            .limit(1);
        return rows[0]?.config ?? null;
    }
    async save(guildId, config) {
        await this.db
            .insert(autoroles)
            .values({ guildId, config: config })
            .onConflictDoUpdate({
            target: autoroles.guildId,
            set: { config: config },
        });
    }
}
