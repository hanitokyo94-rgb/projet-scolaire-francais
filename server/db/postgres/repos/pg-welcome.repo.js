import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { welcomeSettings } from "../schema/domain.js";
export class PgWelcomeRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(welcomeSettings);
        return Object.fromEntries(rows.map((r) => [r.guildId, r]));
    }
    async getByGuildId(guildId) {
        const rows = await this.db
            .select()
            .from(welcomeSettings)
            .where(eq(welcomeSettings.guildId, guildId))
            .limit(1);
        return rows[0] ?? null;
    }
    async save(guildId, config) {
        const c = config;
        await this.db
            .insert(welcomeSettings)
            .values({
            guildId,
            enabled: !!c.enabled,
            channel: c.channel,
            message: c.message,
            backgroundUrl: (c.backgroundUrl ?? c.background_url),
            config: (c.config ?? c),
        })
            .onConflictDoUpdate({
            target: welcomeSettings.guildId,
            set: {
                enabled: !!c.enabled,
                channel: c.channel,
                message: c.message,
                backgroundUrl: (c.backgroundUrl ?? c.background_url),
                config: (c.config ?? c),
            },
        });
    }
}
