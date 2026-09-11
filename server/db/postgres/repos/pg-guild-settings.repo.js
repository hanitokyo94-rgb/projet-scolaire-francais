import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { guildSettings, guilds } from "../schema/guilds.js";
export class PgGuildSettingsRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(guildSettings);
        return Object.fromEntries(rows.map((r) => {
            const custom = (r.customSettings || {});
            const mapped = {
                ...custom,
                guildId: r.guildId,
                prefix: r.prefix ?? "!",
                language: r.language ?? "ar",
                features: r.features ?? {},
            };
            return [r.guildId, mapped];
        }));
    }
    async getByGuildId(guildId) {
        const rows = await this.db
            .select()
            .from(guildSettings)
            .where(eq(guildSettings.guildId, guildId))
            .limit(1);
        if (!rows[0])
            return null;
        const r = rows[0];
        const custom = (r.customSettings || {});
        return {
            ...custom,
            guildId: r.guildId,
            prefix: r.prefix ?? "!",
            language: r.language ?? "ar",
            features: r.features ?? {},
        };
    }
    async save(guildId, settings) {
        const s = settings;
        // Ensure guild row exists first (upsert)
        await this.db
            .insert(guilds)
            .values({
            id: guildId,
            name: s.name ?? guildId,
            iconHash: s.iconHash,
            ownerId: s.ownerId,
        })
            .onConflictDoNothing();
        // Read existing customSettings to merge with incoming data (safe merge)
        const existing = await this.db
            .select()
            .from(guildSettings)
            .where(eq(guildSettings.guildId, guildId))
            .limit(1);
        const existingCustom = (existing[0]?.customSettings || {});
        const rawCustom = (s.customSettings && typeof s.customSettings === "object") ? s.customSettings : {};
        const { language, prefix, features, customSettings: _c, name, iconHash, ownerId, guildId: _g, ...extraFields } = s;
        const incomingCustom = { ...extraFields, ...rawCustom };
        const mergedCustom = { ...existingCustom, ...incomingCustom };
        await this.db
            .insert(guildSettings)
            .values({
            guildId,
            language: s.language ?? "ar",
            prefix: s.prefix ?? "!",
            features: s.features ?? {},
            customSettings: mergedCustom,
        })
            .onConflictDoUpdate({
            target: guildSettings.guildId,
            set: {
                language: s.language ?? "ar",
                prefix: s.prefix ?? "!",
                features: s.features ?? {},
                customSettings: mergedCustom,
                updatedAt: new Date(),
            },
        });
    }
    async delete(guildId) {
        await this.db.delete(guildSettings).where(eq(guildSettings.guildId, guildId));
    }
}
