import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "../client.js";
import { invitePoints, inviteLogs, inviteTrackerSettings } from "../schema/invites.js";

export interface InviteTrackerSettingsData {
  guildId: string;
  enabled: boolean;
  minAccountAgeDays: number;
  countLeaves: boolean;
  rewardRoleId?: string | null;
  rewardThreshold?: number;
  rewardRoles?: Array<{ roleId: string; threshold: number }>;
  welcomeEnabled: boolean;
  welcomeChannelId?: string | null;
  welcomeMessageType: "text_only" | "classic" | "v2";
  welcomeContentJson: Record<string, any>;
  updatedAt?: Date | null;
}

export interface MemberInvitePoints {
  guildId: string;
  userId: string;
  regular: number;
  fake: number;
  leaves: number;
  bonus: number;
  total: number;
  net: number;
  updatedAt?: Date | null;
}

export class PgInvitesRepo {
  private get db() {
    return getDb();
  }

  async getSettings(guildId: string): Promise<InviteTrackerSettingsData> {
    const rows = await this.db
      .select()
      .from(inviteTrackerSettings)
      .where(eq(inviteTrackerSettings.guildId, guildId))
      .limit(1);

    if (!rows.length) {
      return {
        guildId,
        enabled: true,
        minAccountAgeDays: 3,
        countLeaves: true,
        rewardRoleId: null,
        rewardThreshold: 5,
        rewardRoles: [],
        welcomeEnabled: false,
        welcomeChannelId: null,
        welcomeMessageType: "classic",
        welcomeContentJson: {
          content: "مرحباً بك {user} في سيرفر **{guild.name}**! تمت دعوتك بواسطة {inviter} (لديه الآن {inviter.count} دعوة) 🎉",
          color: "#3b82f6",
          title: "عضو جديد انضم للسيرفر!",
          description: "أهلاً بك {user} في {guild.name}! أنت العضو رقم **#{member.count}**.\nدعيت بواسطة: {inviter} (إجمالي الدعوات: **{inviter.count}**)",
          footerText: "{guild.name} • Invite Tracker",
        },
      };
    }

    const r = rows[0];
    return {
      guildId: r.guildId,
      enabled: r.enabled ?? true,
      minAccountAgeDays: r.minAccountAgeDays ?? 3,
      countLeaves: r.countLeaves ?? true,
      rewardRoleId: r.rewardRoleId,
      rewardThreshold: r.rewardThreshold ?? 5,
      rewardRoles: Array.isArray(r.rewardRoles) ? (r.rewardRoles as any) : [],
      welcomeEnabled: r.welcomeEnabled ?? false,
      welcomeChannelId: r.welcomeChannelId,
      welcomeMessageType: (r.welcomeMessageType as any) || "classic",
      welcomeContentJson: (r.welcomeContentJson as any) || {},
      updatedAt: r.updatedAt,
    };
  }

  async saveSettings(guildId: string, patch: Partial<InviteTrackerSettingsData>): Promise<InviteTrackerSettingsData> {
    const current = await this.getSettings(guildId);
    const updated = {
      ...current,
      ...patch,
      guildId,
      updatedAt: new Date(),
    };

    await this.db
      .insert(inviteTrackerSettings)
      .values({
        guildId,
        enabled: updated.enabled,
        minAccountAgeDays: updated.minAccountAgeDays,
        countLeaves: updated.countLeaves,
        rewardRoleId: updated.rewardRoleId ?? null,
        rewardThreshold: updated.rewardThreshold ?? 5,
        rewardRoles: updated.rewardRoles as any,
        welcomeEnabled: updated.welcomeEnabled,
        welcomeChannelId: updated.welcomeChannelId ?? null,
        welcomeMessageType: updated.welcomeMessageType,
        welcomeContentJson: updated.welcomeContentJson as any,
        updatedAt: updated.updatedAt,
      })
      .onConflictDoUpdate({
        target: inviteTrackerSettings.guildId,
        set: {
          enabled: updated.enabled,
          minAccountAgeDays: updated.minAccountAgeDays,
          countLeaves: updated.countLeaves,
          rewardRoleId: updated.rewardRoleId ?? null,
          rewardThreshold: updated.rewardThreshold ?? 5,
          rewardRoles: updated.rewardRoles as any,
          welcomeEnabled: updated.welcomeEnabled,
          welcomeChannelId: updated.welcomeChannelId ?? null,
          welcomeMessageType: updated.welcomeMessageType,
          welcomeContentJson: updated.welcomeContentJson as any,
          updatedAt: updated.updatedAt,
        },
      });

    return updated;
  }

  async getPoints(guildId: string, userId: string): Promise<MemberInvitePoints> {
    const rows = await this.db
      .select()
      .from(invitePoints)
      .where(and(eq(invitePoints.guildId, guildId), eq(invitePoints.userId, userId)))
      .limit(1);

    if (!rows.length) {
      return {
        guildId,
        userId,
        regular: 0,
        fake: 0,
        leaves: 0,
        bonus: 0,
        total: 0,
        net: 0,
      };
    }

    const r = rows[0];
    const regular = r.regular ?? 0;
    const bonus = r.bonus ?? 0;
    const leaves = r.leaves ?? 0;
    const fake = r.fake ?? 0;
    return {
      guildId,
      userId,
      regular,
      fake,
      leaves,
      bonus,
      total: regular + bonus,
      net: Math.max(0, regular + bonus - leaves),
      updatedAt: r.updatedAt,
    };
  }

  async adjustPoints(
    guildId: string,
    userId: string,
    delta: { regular?: number; fake?: number; leaves?: number; bonus?: number }
  ): Promise<MemberInvitePoints> {
    // Atomic increment: the upsert applies deltas directly in SQL, so two
    // near-simultaneous joins can no longer overwrite each other (the previous
    // read-modify-write version silently lost increments under concurrency).
    const dRegular = delta.regular ?? 0;
    const dFake = delta.fake ?? 0;
    const dLeaves = delta.leaves ?? 0;
    const dBonus = delta.bonus ?? 0;

    const rows = await this.db
      .insert(invitePoints)
      .values({
        guildId,
        userId,
        regular: sql`greatest(0, ${dRegular})`,
        fake: sql`greatest(0, ${dFake})`,
        leaves: sql`greatest(0, ${dLeaves})`,
        bonus: dBonus,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [invitePoints.guildId, invitePoints.userId],
        set: {
          regular: sql`greatest(0, ${invitePoints.regular} + ${dRegular})`,
          fake: sql`greatest(0, ${invitePoints.fake} + ${dFake})`,
          leaves: sql`greatest(0, ${invitePoints.leaves} + ${dLeaves})`,
          bonus: sql`${invitePoints.bonus} + ${dBonus}`,
          updatedAt: new Date(),
        },
      })
      .returning();

    const r = rows[0];
    if (!r) {
      // Should not happen (insert/update always returns a row), but fall back
      // to a fresh read so callers never receive undefined.
      return this.getPoints(guildId, userId);
    }

    const regular = r.regular ?? 0;
    const fake = r.fake ?? 0;
    const leaves = r.leaves ?? 0;
    const bonus = r.bonus ?? 0;

    return {
      guildId,
      userId,
      regular,
      fake,
      leaves,
      bonus,
      total: regular + bonus,
      net: Math.max(0, regular + bonus - leaves),
    };
  }

  async resetPoints(guildId: string, userId: string): Promise<MemberInvitePoints> {
    await this.db
      .insert(invitePoints)
      .values({
        guildId,
        userId,
        regular: 0,
        fake: 0,
        leaves: 0,
        bonus: 0,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [invitePoints.guildId, invitePoints.userId],
        set: {
          regular: 0,
          fake: 0,
          leaves: 0,
          bonus: 0,
          updatedAt: new Date(),
        },
      });

    return {
      guildId,
      userId,
      regular: 0,
      fake: 0,
      leaves: 0,
      bonus: 0,
      total: 0,
      net: 0,
    };
  }

  async getLeaderboard(guildId: string, limit = 50): Promise<MemberInvitePoints[]> {
    const rows = await this.db
      .select()
      .from(invitePoints)
      .where(eq(invitePoints.guildId, guildId))
      .orderBy(sql`(${invitePoints.regular} + ${invitePoints.bonus} - ${invitePoints.leaves}) DESC`)
      .limit(limit);

    return rows.map((r) => {
      const regular = r.regular ?? 0;
      const bonus = r.bonus ?? 0;
      const leaves = r.leaves ?? 0;
      const fake = r.fake ?? 0;
      return {
        guildId: r.guildId,
        userId: r.userId,
        regular,
        fake,
        leaves,
        bonus,
        total: regular + bonus,
        net: Math.max(0, regular + bonus - leaves),
        updatedAt: r.updatedAt,
      };
    });
  }

  async getMembers(
    guildId: string,
    options: {
      search?: string;
      searchType?: string;
      matchingUserIds?: string[];
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ members: MemberInvitePoints[]; totalCount: number }> {
    const limit = options.limit ?? 50;
    const offset = options.offset ?? 0;
    const searchType = options.searchType || "all";

    const conditions = [eq(invitePoints.guildId, guildId)];

    if (options.search && options.search.trim()) {
      const q = `%${options.search.trim()}%`;
      if (searchType === "id") {
        conditions.push(ilike(invitePoints.userId, q));
      } else if (searchType === "username" || searchType === "name") {
        if (options.matchingUserIds && options.matchingUserIds.length > 0) {
          conditions.push(inArray(invitePoints.userId, options.matchingUserIds));
        } else {
          conditions.push(eq(invitePoints.userId, "__no_matching_member__"));
        }
      } else {
        // "all" - match ID or username/displayName
        if (options.matchingUserIds && options.matchingUserIds.length > 0) {
          conditions.push(
            or(
              ilike(invitePoints.userId, q),
              inArray(invitePoints.userId, options.matchingUserIds)
            )!
          );
        } else {
          conditions.push(ilike(invitePoints.userId, q));
        }
      }
    }

    const whereClause = and(...conditions);

    const rows = await this.db
      .select()
      .from(invitePoints)
      .where(whereClause)
      .orderBy(sql`(${invitePoints.regular} + ${invitePoints.bonus} - ${invitePoints.leaves}) DESC`)
      .limit(limit)
      .offset(offset);

    // Total count with filters
    const countRes = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(invitePoints)
      .where(whereClause);

    const totalCount = Number(countRes[0]?.count ?? 0);

    const members = rows.map((r) => {
      const regular = r.regular ?? 0;
      const bonus = r.bonus ?? 0;
      const leaves = r.leaves ?? 0;
      const fake = r.fake ?? 0;
      return {
        guildId: r.guildId,
        userId: r.userId,
        regular,
        fake,
        leaves,
        bonus,
        total: regular + bonus,
        net: Math.max(0, regular + bonus - leaves),
        updatedAt: r.updatedAt,
      };
    });

    return { members, totalCount };
  }

  async logInvite(data: {
    guildId: string;
    invitedId: string;
    inviterId?: string | null;
    inviteCode?: string | null;
    isFake?: boolean;
  }): Promise<void> {
    await this.db.insert(inviteLogs).values({
      guildId: data.guildId,
      invitedId: data.invitedId,
      inviterId: data.inviterId ?? null,
      inviteCode: data.inviteCode ?? null,
      isFake: data.isFake ?? false,
      joinedAt: new Date(),
    });
  }

  async logLeave(guildId: string, invitedId: string): Promise<string | null> {
    const rows = await this.db
      .select()
      .from(inviteLogs)
      .where(and(eq(inviteLogs.guildId, guildId), eq(inviteLogs.invitedId, invitedId)))
      .orderBy(desc(inviteLogs.joinedAt))
      .limit(1);

    if (!rows.length) return null;

    const target = rows[0];
    await this.db
      .update(inviteLogs)
      .set({ leftAt: new Date() })
      .where(eq(inviteLogs.id, target.id));

    return target.inviterId ?? null;
  }

  async getLogs(guildId: string, limit = 50) {
    return this.db
      .select()
      .from(inviteLogs)
      .where(eq(inviteLogs.guildId, guildId))
      .orderBy(desc(inviteLogs.joinedAt))
      .limit(limit);
  }

  async getOverview(guildId: string) {
    const pointsRes = await this.db
      .select({
        totalRegular: sql<number>`coalesce(sum(${invitePoints.regular}), 0)`,
        totalFake: sql<number>`coalesce(sum(${invitePoints.fake}), 0)`,
        totalLeaves: sql<number>`coalesce(sum(${invitePoints.leaves}), 0)`,
        totalBonus: sql<number>`coalesce(sum(${invitePoints.bonus}), 0)`,
        invitersCount: sql<number>`count(*)`,
      })
      .from(invitePoints)
      .where(eq(invitePoints.guildId, guildId));

    const p = pointsRes[0] || {
      totalRegular: 0,
      totalFake: 0,
      totalLeaves: 0,
      totalBonus: 0,
      invitersCount: 0,
    };

    const leaderboard = await this.getLeaderboard(guildId, 10);

    const totalRegular = Number(p.totalRegular);
    const totalBonus = Number(p.totalBonus);
    const totalLeaves = Number(p.totalLeaves);
    const totalFake = Number(p.totalFake);
    const totalJoins = totalRegular + totalFake;
    const activeInviters = Number(p.invitersCount);

    return {
      totalJoins,
      totalRegular,
      totalBonus,
      totalLeaves,
      totalFake,
      netInvites: Math.max(0, totalRegular + totalBonus - totalLeaves),
      activeInviters,
      topInviter: leaderboard[0] ?? null,
      leaderboard,
    };
  }
}

export const pgInvitesRepo = new PgInvitesRepo();
