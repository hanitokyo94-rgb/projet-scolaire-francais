import { and, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { levels } from "../schema/domain.js";
export class PgLevelRepo {
    get db() {
        return getDb();
    }
    mapRow(row) {
        if (!row)
            return null;
        return {
            guildId: row.guildId,
            userId: row.userId,
            xp: row.xp,
            level: row.level,
            lastMessageAt: row.lastMessageAt,
            textXp: row.textXp ?? 0,
            textLevel: row.textLevel ?? 0,
            voiceXp: row.voiceXp ?? 0,
            voiceLevel: row.voiceLevel ?? 0,
            reactionXp: row.reactionXp ?? 0,
            reactionLevel: row.reactionLevel ?? 0,
            lastTextMsg: row.lastTextMsg ?? 0,
            lastReaction: row.lastReaction ?? 0,
            updatedAt: row.updatedAt,
        };
    }
    async getAll() {
        const rows = await this.db.select().from(levels);
        const result = {};
        for (const row of rows) {
            if (!result[row.guildId])
                result[row.guildId] = {};
            result[row.guildId][row.userId] = this.mapRow(row);
        }
        return result;
    }
    async getByGuildId(guildId) {
        const rows = await this.db.select().from(levels).where(eq(levels.guildId, guildId));
        if (!rows.length)
            return null;
        return Object.fromEntries(rows.map((r) => [r.userId, this.mapRow(r)]));
    }
    async getByUserId(guildId, userId) {
        const rows = await this.db
            .select()
            .from(levels)
            .where(and(eq(levels.guildId, guildId), eq(levels.userId, userId)))
            .limit(1);
        return rows[0] ? this.mapRow(rows[0]) : null;
    }
    async save(guildId, userId, data) {
        const d = data;
        const values = {
            guildId,
            userId,
            xp: typeof d.xp === "number" ? d.xp : (typeof d.textXp === "number" ? d.textXp : 0),
            level: typeof d.level === "number" ? d.level : (typeof d.textLevel === "number" ? d.textLevel : 1),
            lastMessageAt: d.lastMessageAt ? new Date(d.lastMessageAt) : (d.lastTextMsg ? new Date(Number(d.lastTextMsg)) : undefined),
            textXp: typeof d.textXp === "number" ? d.textXp : 0,
            textLevel: typeof d.textLevel === "number" ? d.textLevel : 0,
            voiceXp: typeof d.voiceXp === "number" ? d.voiceXp : 0,
            voiceLevel: typeof d.voiceLevel === "number" ? d.voiceLevel : 0,
            reactionXp: typeof d.reactionXp === "number" ? d.reactionXp : 0,
            reactionLevel: typeof d.reactionLevel === "number" ? d.reactionLevel : 0,
            lastTextMsg: typeof d.lastTextMsg === "number" ? d.lastTextMsg : (d.lastTextMsg ? Number(d.lastTextMsg) : 0),
            lastReaction: typeof d.lastReaction === "number" ? d.lastReaction : (d.lastReaction ? Number(d.lastReaction) : 0),
        };
        await this.db
            .insert(levels)
            .values(values)
            .onConflictDoUpdate({
            target: [levels.guildId, levels.userId],
            set: {
                ...values,
                updatedAt: new Date(),
            },
        });
    }
    async saveGuild(guildId, data) {
        for (const [userId, entry] of Object.entries(data)) {
            await this.save(guildId, userId, entry);
        }
    }
}
