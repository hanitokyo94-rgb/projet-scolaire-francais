import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "../client.js";
import { invitePoints, inviteLogs, inviteTrackerSettings } from "../schema/invites.js";
class PgInvitesRepo {
  get db() {
    return getDb();
  }
  async getSettings(guildId) {
    const rows = await this.db.select().from(inviteTrackerSettings).where(eq(inviteTrackerSettings.guildId, guildId)).limit(1);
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
          content: "\u0645\u0631\u062D\u0628\u0627\u064B \u0628\u0643 {user} \u0641\u064A \u0633\u064A\u0631\u0641\u0631 **{guild.name}**! \u062A\u0645\u062A \u062F\u0639\u0648\u062A\u0643 \u0628\u0648\u0627\u0633\u0637\u0629 {inviter} (\u0644\u062F\u064A\u0647 \u0627\u0644\u0622\u0646 {inviter.count} \u062F\u0639\u0648\u0629) \u{1F389}",
          color: "#3b82f6",
          title: "\u0639\u0636\u0648 \u062C\u062F\u064A\u062F \u0627\u0646\u0636\u0645 \u0644\u0644\u0633\u064A\u0631\u0641\u0631!",
          description: "\u0623\u0647\u0644\u0627\u064B \u0628\u0643 {user} \u0641\u064A {guild.name}! \u0623\u0646\u062A \u0627\u0644\u0639\u0636\u0648 \u0631\u0642\u0645 **#{member.count}**.\n\u062F\u0639\u064A\u062A \u0628\u0648\u0627\u0633\u0637\u0629: {inviter} (\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u062F\u0639\u0648\u0627\u062A: **{inviter.count}**)",
          footerText: "{guild.name} \u2022 Invite Tracker"
        }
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
      rewardRoles: Array.isArray(r.rewardRoles) ? r.rewardRoles : [],
      welcomeEnabled: r.welcomeEnabled ?? false,
      welcomeChannelId: r.welcomeChannelId,
      welcomeMessageType: r.welcomeMessageType || "classic",
      welcomeContentJson: r.welcomeContentJson || {},
      updatedAt: r.updatedAt
    };
  }
  async saveSettings(guildId, patch) {
    const current = await this.getSettings(guildId);
    const updated = {
      ...current,
      ...patch,
      guildId,
      updatedAt: /* @__PURE__ */ new Date()
    };
    await this.db.insert(inviteTrackerSettings).values({
      guildId,
      enabled: updated.enabled,
      minAccountAgeDays: updated.minAccountAgeDays,
      countLeaves: updated.countLeaves,
      rewardRoleId: updated.rewardRoleId ?? null,
      rewardThreshold: updated.rewardThreshold ?? 5,
      rewardRoles: updated.rewardRoles,
      welcomeEnabled: updated.welcomeEnabled,
      welcomeChannelId: updated.welcomeChannelId ?? null,
      welcomeMessageType: updated.welcomeMessageType,
      welcomeContentJson: updated.welcomeContentJson,
      updatedAt: updated.updatedAt
    }).onConflictDoUpdate({
      target: inviteTrackerSettings.guildId,
      set: {
        enabled: updated.enabled,
        minAccountAgeDays: updated.minAccountAgeDays,
        countLeaves: updated.countLeaves,
        rewardRoleId: updated.rewardRoleId ?? null,
        rewardThreshold: updated.rewardThreshold ?? 5,
        rewardRoles: updated.rewardRoles,
        welcomeEnabled: updated.welcomeEnabled,
        welcomeChannelId: updated.welcomeChannelId ?? null,
        welcomeMessageType: updated.welcomeMessageType,
        welcomeContentJson: updated.welcomeContentJson,
        updatedAt: updated.updatedAt
      }
    });
    return updated;
  }
  async getPoints(guildId, userId) {
    const rows = await this.db.select().from(invitePoints).where(and(eq(invitePoints.guildId, guildId), eq(invitePoints.userId, userId))).limit(1);
    if (!rows.length) {
      return {
        guildId,
        userId,
        regular: 0,
        fake: 0,
        leaves: 0,
        bonus: 0,
        total: 0,
        net: 0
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
      updatedAt: r.updatedAt
    };
  }
  async adjustPoints(guildId, userId, delta) {
    const dRegular = delta.regular ?? 0;
    const dFake = delta.fake ?? 0;
    const dLeaves = delta.leaves ?? 0;
    const dBonus = delta.bonus ?? 0;
    const rows = await this.db.insert(invitePoints).values({
      guildId,
      userId,
      regular: sql`greatest(0, ${dRegular})`,
      fake: sql`greatest(0, ${dFake})`,
      leaves: sql`greatest(0, ${dLeaves})`,
      bonus: dBonus,
      updatedAt: /* @__PURE__ */ new Date()
    }).onConflictDoUpdate({
      target: [invitePoints.guildId, invitePoints.userId],
      set: {
        regular: sql`greatest(0, ${invitePoints.regular} + ${dRegular})`,
        fake: sql`greatest(0, ${invitePoints.fake} + ${dFake})`,
        leaves: sql`greatest(0, ${invitePoints.leaves} + ${dLeaves})`,
        bonus: sql`${invitePoints.bonus} + ${dBonus}`,
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    const r = rows[0];
    if (!r) {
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
      net: Math.max(0, regular + bonus - leaves)
    };
  }
  async resetPoints(guildId, userId) {
    await this.db.insert(invitePoints).values({
      guildId,
      userId,
      regular: 0,
      fake: 0,
      leaves: 0,
      bonus: 0,
      updatedAt: /* @__PURE__ */ new Date()
    }).onConflictDoUpdate({
      target: [invitePoints.guildId, invitePoints.userId],
      set: {
        regular: 0,
        fake: 0,
        leaves: 0,
        bonus: 0,
        updatedAt: /* @__PURE__ */ new Date()
      }
    });
    return {
      guildId,
      userId,
      regular: 0,
      fake: 0,
      leaves: 0,
      bonus: 0,
      total: 0,
      net: 0
    };
  }
  async getLeaderboard(guildId, limit = 50) {
    const rows = await this.db.select().from(invitePoints).where(eq(invitePoints.guildId, guildId)).orderBy(sql`(${invitePoints.regular} + ${invitePoints.bonus} - ${invitePoints.leaves}) DESC`).limit(limit);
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
        updatedAt: r.updatedAt
      };
    });
  }
  async getMembers(guildId, options = {}) {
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
        if (options.matchingUserIds && options.matchingUserIds.length > 0) {
          conditions.push(
            or(
              ilike(invitePoints.userId, q),
              inArray(invitePoints.userId, options.matchingUserIds)
            )
          );
        } else {
          conditions.push(ilike(invitePoints.userId, q));
        }
      }
    }
    const whereClause = and(...conditions);
    const rows = await this.db.select().from(invitePoints).where(whereClause).orderBy(sql`(${invitePoints.regular} + ${invitePoints.bonus} - ${invitePoints.leaves}) DESC`).limit(limit).offset(offset);
    const countRes = await this.db.select({ count: sql`count(*)` }).from(invitePoints).where(whereClause);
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
        updatedAt: r.updatedAt
      };
    });
    return { members, totalCount };
  }
  async logInvite(data) {
    await this.db.insert(inviteLogs).values({
      guildId: data.guildId,
      invitedId: data.invitedId,
      inviterId: data.inviterId ?? null,
      inviteCode: data.inviteCode ?? null,
      isFake: data.isFake ?? false,
      joinedAt: /* @__PURE__ */ new Date()
    });
  }
  async logLeave(guildId, invitedId) {
    const rows = await this.db.select().from(inviteLogs).where(and(eq(inviteLogs.guildId, guildId), eq(inviteLogs.invitedId, invitedId))).orderBy(desc(inviteLogs.joinedAt)).limit(1);
    if (!rows.length) return null;
    const target = rows[0];
    await this.db.update(inviteLogs).set({ leftAt: /* @__PURE__ */ new Date() }).where(eq(inviteLogs.id, target.id));
    return target.inviterId ?? null;
  }
  async getLogs(guildId, limit = 50) {
    return this.db.select().from(inviteLogs).where(eq(inviteLogs.guildId, guildId)).orderBy(desc(inviteLogs.joinedAt)).limit(limit);
  }
  async getOverview(guildId) {
    const pointsRes = await this.db.select({
      totalRegular: sql`coalesce(sum(${invitePoints.regular}), 0)`,
      totalFake: sql`coalesce(sum(${invitePoints.fake}), 0)`,
      totalLeaves: sql`coalesce(sum(${invitePoints.leaves}), 0)`,
      totalBonus: sql`coalesce(sum(${invitePoints.bonus}), 0)`,
      invitersCount: sql`count(*)`
    }).from(invitePoints).where(eq(invitePoints.guildId, guildId));
    const p = pointsRes[0] || {
      totalRegular: 0,
      totalFake: 0,
      totalLeaves: 0,
      totalBonus: 0,
      invitersCount: 0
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
      leaderboard
    };
  }
}
const pgInvitesRepo = new PgInvitesRepo();
export {
  PgInvitesRepo,
  pgInvitesRepo
};
