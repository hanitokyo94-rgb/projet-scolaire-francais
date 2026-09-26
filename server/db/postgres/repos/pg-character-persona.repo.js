import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { characterPersonas } from "../schema/domain.js";
import crypto from "crypto";
export class PgCharacterPersonaRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(characterPersonas);
        return Object.fromEntries(rows.map((r) => {
            const config = (r.config || {});
            const mapped = {
                ...config,
                id: r.guildId,
                guildId: r.guildId,
                name: r.name,
            };
            return [r.guildId, mapped];
        }));
    }
    async getByGuildId(guildId) {
        const char = await this.getById(guildId);
        return char ? [char] : [];
    }
    async getById(id) {
        const rows = await this.db
            .select()
            .from(characterPersonas)
            .where(eq(characterPersonas.guildId, id))
            .limit(1);
        if (!rows[0])
            return null;
        const r = rows[0];
        const config = (r.config || {});
        return {
            ...config,
            id: r.guildId,
            guildId: r.guildId,
            name: r.name,
        };
    }
    async save(id, data) {
        const d = data;
        const existing = await this.db
            .select({ id: characterPersonas.id })
            .from(characterPersonas)
            .where(eq(characterPersonas.guildId, id))
            .limit(1);
        const rowId = existing[0]?.id || crypto.randomUUID();
        const name = d.name || "Assistant";
        const config = {
            personality: d.personality || "friendly",
            customPrompt: d.customPrompt || "",
            chatModel: (!d.chatModel || String(d.chatModel).includes("ktai-inc-provider1")) ? "auto" : d.chatModel,
            imageModel: (!d.imageModel || String(d.imageModel).includes("ktai-inc-provider1")) ? "auto" : d.imageModel,
            features: d.features || { generateImages: false, createFiles: false, voiceMessages: false },
            channels: d.channels || [],
            usage: d.usage || { tokens: 0, requests: 0 },
            usageStats: d.usageStats || { chatByDay: {}, imageByDay: {}, models: {} },
        };
        await this.db
            .insert(characterPersonas)
            .values({
            id: rowId,
            guildId: id,
            name,
            config,
            createdBy: d.createdBy,
        })
            .onConflictDoUpdate({
            target: characterPersonas.id,
            set: {
                name,
                config,
            },
        });
    }
    async delete(id) {
        await this.db.delete(characterPersonas).where(eq(characterPersonas.guildId, id));
    }
}
