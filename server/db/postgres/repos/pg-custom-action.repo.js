import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { customActions } from "../schema/domain.js";
export class PgCustomActionRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(customActions);
        const result = {};
        for (const row of rows) {
            if (!result[row.guildId])
                result[row.guildId] = [];
            result[row.guildId].push(row);
        }
        return result;
    }
    async getByGuildId(guildId) {
        return this.db.select().from(customActions).where(eq(customActions.guildId, guildId));
    }
    async save(guildId, actions) {
        // Replace all actions for this guild
        await this.db.delete(customActions).where(eq(customActions.guildId, guildId));
        if (actions.length === 0)
            return;
        for (const action of actions) {
            const a = action;
            await this.db.insert(customActions).values({
                id: a.id,
                guildId,
                name: a.name,
                config: (a.config ?? a),
                enabled: a.enabled !== false,
            });
        }
    }
}
