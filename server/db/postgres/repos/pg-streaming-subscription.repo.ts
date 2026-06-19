import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { streamingSubscriptions } from "../schema/domain.js";
import type { IStreamingSubscriptionRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgStreamingSubscriptionRepo implements IStreamingSubscriptionRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<unknown[]> {
    return this.db.select().from(streamingSubscriptions);
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    return this.db
      .select()
      .from(streamingSubscriptions)
      .where(eq(streamingSubscriptions.guildId, guildId));
  }

  async save(sub: unknown): Promise<void> {
    const s = sub as Record<string, unknown>;
    await this.db
      .insert(streamingSubscriptions)
      .values({
        id: s.id as string | undefined,
        guildId: s.guildId as string,
        platform: s.platform as "youtube" | "tiktok" | "twitch" | "kick",
        channelExternalId: (s.channelExternalId ?? s.channelId) as string,
        channelHandle: s.channelHandle as string | undefined,
        discordChannelId: s.discordChannelId as string,
        mentionRoles: s.mentionRoles as string[] | undefined,
        customEmbed: s.customEmbed as object | undefined,
        active: s.active !== false,
      } as any)
      .onConflictDoUpdate({
        target: [
          streamingSubscriptions.guildId,
          streamingSubscriptions.platform,
          streamingSubscriptions.channelExternalId,
        ],
        set: {
          discordChannelId: s.discordChannelId as string,
          mentionRoles: s.mentionRoles as string[] | undefined,
          customEmbed: s.customEmbed as object | undefined,
          active: s.active !== false,
        } as any,
      });
  }

  async remove(id: string): Promise<void> {
    await this.db
      .delete(streamingSubscriptions)
      .where(eq(streamingSubscriptions.id, id));
  }
}
