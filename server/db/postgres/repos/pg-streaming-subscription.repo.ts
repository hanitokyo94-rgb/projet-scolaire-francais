import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { streamingSubscriptions } from "../schema/domain.js";
import type { IStreamingSubscriptionRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Map a dashboard entry (UI shape) onto the normalized PG columns. */
function toRow(s: Record<string, unknown>) {
  return {
    // Only pass through ids the uuid PK can accept; let defaultRandom()
    // generate one otherwise (route ids are base36 strings).
    ...(typeof s.id === "string" && UUID_RE.test(s.id)
      ? { id: s.id as string }
      : {}),
    guildId: s.guildId as string,
    platform: s.platform as "youtube" | "tiktok" | "twitch" | "kick",
    channelExternalId: (s.channelExternalId ??
      s.streamerId ??
      s.channelId ??
      "") as string,
    channelHandle: (s.channelHandle ?? s.streamerHandle) as
      | string
      | undefined,
    discordChannelId: (s.discordChannelId ?? "") as string,
    mentionRoles: (s.mentionRoles ?? s.roleIds) as string[] | undefined,
    customEmbed: (s.customEmbed ?? s.message) as object | undefined,
    active: s.enabled !== undefined ? s.enabled !== false : s.active !== false,
    // Lossless blob of everything the dashboard sent.
    entry: s as unknown as Record<string, unknown>,
  };
}

/** Merge the stored blob back over the row so consumers always see the
 *  dashboard shape; legacy rows (no blob) are mapped from columns. */
function fromRow(row: Record<string, unknown>): Record<string, unknown> {
  const blob = row.entry as Record<string, unknown> | null;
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

export class PgStreamingSubscriptionRepo implements IStreamingSubscriptionRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<unknown[]> {
    const rows = await this.db.select().from(streamingSubscriptions);
    return (rows as unknown as Record<string, unknown>[]).map(fromRow);
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    const rows = await this.db
      .select()
      .from(streamingSubscriptions)
      .where(eq(streamingSubscriptions.guildId, guildId));
    return (rows as unknown as Record<string, unknown>[]).map(fromRow);
  }

  async save(sub: unknown): Promise<void> {
    const values = toRow(sub as Record<string, unknown>);
    const { id: _ignored, ...conflictSet } = values as Record<string, unknown>;
    await this.db
      .insert(streamingSubscriptions)
      .values(values as any)
      .onConflictDoUpdate({
        target: [
          streamingSubscriptions.guildId,
          streamingSubscriptions.platform,
          streamingSubscriptions.channelExternalId,
        ],
        set: conflictSet as any,
      });
  }

  async remove(id: string): Promise<void> {
    await this.db
      .delete(streamingSubscriptions)
      .where(eq(streamingSubscriptions.id, id));
  }
}
