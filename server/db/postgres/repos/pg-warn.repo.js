import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { warns } from "../schema/domain.js";
export class PgWarnRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(warns);
        const result = {};
        for (const row of rows) {
            if (!result[row.guildId])
                result[row.guildId] = [];
            result[row.guildId].push(row);
        }
        return result;
    }
    async getByGuildId(guildId) {
        return this.db.select().from(warns).where(eq(warns.guildId, guildId));
    }
    async add(guildId, warn) {
        const w = warn;
        await this.db.insert(warns).values({
            id: w.id,
            guildId,
            userId: w.userId,
            moderatorId: (w.moderatorId ?? w.moderator),
            reason: w.reason,
        });
    }
    async save(guildId, warnList) {
        await this.db.delete(warns).where(eq(warns.guildId, guildId));
        for (const w of warnList) {
            await this.add(guildId, w);
        }
    }
}
