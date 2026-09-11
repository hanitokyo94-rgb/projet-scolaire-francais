import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { streamingSubscriptions } from "../schema/domain.js";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Map a dashboard entry (UI shape) onto the normalized PG columns. */
function toRow(s) {
    return {
        // Only pass through ids the uuid PK can accept; let defaultRandom()
        // generate one otherwise (route ids are base36 strings).
        ...(typeof s.id === "string" && UUID_RE.test(s.id)
            ? { id: s.id }
            : {}),
        guildId: s.guildId,
        platform: s.platform,
        channelExternalId: (s.channelExternalId ??
            s.streamerId ??
            s.channelId ??
            ""),
        channelHandle: (s.channelHandle ?? s.streamerHandle),
        discordChannelId: (s.discordChannelId ?? ""),
        mentionRoles: (s.mentionRoles ?? s.roleIds),
        customEmbed: (s.customEmbed ?? s.message),
        active: s.enabled !== undefined ? s.enabled !== false : s.active !== false,
        // Lossless blob of everything the dashboard sent.
        entry: s,
    };
}
/** Merge the stored blob back over the row so consumers always see the
 *  dashboard shape; legacy rows (no blob) are mapped from columns. */
function fromRow(row) {
    const blob = row.entry;
    if (blob && typeof blob === "object") {
        return { ...row, ...blob, id: row.id };
    }
    return {
        ...row,
        streamerId: row.channelExternalId,
        streamerHandle: row.channelHandle,
        roleIds: row.mentionRoles ?? [],
        enabled: row.active !== false,
        message: row.customEmbed ?? null,
    };
}
export class PgStreamingSubscriptionRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(streamingSubscriptions);
        return rows.map(fromRow);
    }
    async getByGuildId(guildId) {
        const rows = await this.db
            .select()
            .from(streamingSubscriptions)
            .where(eq(streamingSubscriptions.guildId, guildId));
        return rows.map(fromRow);
    }
    async save(sub) {
        const values = toRow(sub);
        const { id: _ignored, ...conflictSet } = values;
        await this.db
            .insert(streamingSubscriptions)
            .values(values)
            .onConflictDoUpdate({
            target: [
                streamingSubscriptions.guildId,
                streamingSubscriptions.platform,
                streamingSubscriptions.channelExternalId,
            ],
            set: conflictSet,
        });
    }
    async remove(id) {
        await this.db
            .delete(streamingSubscriptions)
            .where(eq(streamingSubscriptions.id, id));
    }
}
