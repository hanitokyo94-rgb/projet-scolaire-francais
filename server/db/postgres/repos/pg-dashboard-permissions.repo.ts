import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../client.js";
import { dashboardRoles, dashboardRoleAssignments } from "../schema/guilds.js";

export interface DashboardRole {
  id: string;
  guildId: string;
  name: string;
  level: string;
  permissions: string[];
  color: string | null;
  createdAt: Date | null;
  createdBy: string;
}

export interface DashboardRoleAssignment {
  id: string;
  guildId: string;
  discordUserId: string | null;
  discordRoleId: string | null;
  dashboardRoleId: string;
  assignedBy: string;
  assignedAt: Date | null;
}

export class PgDashboardPermissionsRepo {
  private get db() {
    return getDb();
  }

  async getRolesForGuild(guildId: string): Promise<DashboardRole[]> {
    const rows = await this.db.select().from(dashboardRoles).where(eq(dashboardRoles.guildId, guildId));
    return rows.map(normalizeRole);
  }

  async getRoleById(roleId: string): Promise<DashboardRole | null> {
    const rows = await this.db.select().from(dashboardRoles).where(eq(dashboardRoles.id, roleId)).limit(1);
    return rows[0] ? normalizeRole(rows[0]) : null;
  }

  async createRole(
    guildId: string,
    data: { name: string; level: string; permissions: string[]; color?: string | null; createdBy: string }
  ): Promise<DashboardRole> {
    const [row] = await this.db
      .insert(dashboardRoles)
      .values({
        guildId,
        name: data.name,
        level: data.level,
        permissions: data.permissions,
        color: data.color ?? null,
        createdBy: data.createdBy,
      } as any)
      .returning();
    return normalizeRole(row);
  }

  async updateRole(
    roleId: string,
    data: { name?: string; level?: string; permissions?: string[]; color?: string | null }
  ): Promise<DashboardRole | null> {
    const set: Record<string, unknown> = {};
    if (data.name !== undefined) set.name = data.name;
    if (data.level !== undefined) set.level = data.level;
    if (data.permissions !== undefined) set.permissions = data.permissions;
    if (data.color !== undefined) set.color = data.color;
    if (Object.keys(set).length === 0) return this.getRoleById(roleId);
    const [row] = await this.db.update(dashboardRoles).set(set as any).where(eq(dashboardRoles.id, roleId)).returning();
    return row ? normalizeRole(row) : null;
  }

  async deleteRole(roleId: string): Promise<void> {
    await this.db.delete(dashboardRoles).where(eq(dashboardRoles.id, roleId));
  }

  async getAssignmentsForGuild(guildId: string): Promise<DashboardRoleAssignment[]> {
    return this.db.select().from(dashboardRoleAssignments).where(eq(dashboardRoleAssignments.guildId, guildId));
  }

  async assignRole(
    guildId: string,
    data: { discordUserId?: string | null; discordRoleId?: string | null; dashboardRoleId: string; assignedBy: string }
  ): Promise<DashboardRoleAssignment> {
    const [row] = await this.db
      .insert(dashboardRoleAssignments)
      .values({
        guildId,
        discordUserId: data.discordUserId ?? null,
        discordRoleId: data.discordRoleId ?? null,
        dashboardRoleId: data.dashboardRoleId,
        assignedBy: data.assignedBy,
      } as any)
      .returning();
    return row;
  }

  async removeAssignment(assignmentId: string): Promise<void> {
    await this.db.delete(dashboardRoleAssignments).where(eq(dashboardRoleAssignments.id, assignmentId));
  }

  // Aggregate every effective permission scope for a user, merging direct user
  // assignments with assignments tied to any of the user's Discord roles.
  async getUserEffectivePermissions(
    guildId: string,
    discordUserId: string,
    discordRoleIds: string[]
  ): Promise<string[]> {
    const assignments = await this.getAssignmentsForGuild(guildId);
    const matched = assignments.filter(
      (a) =>
        (a.discordUserId && a.discordUserId === discordUserId) ||
        (a.discordRoleId && discordRoleIds.includes(a.discordRoleId))
    );
    if (!matched.length) return [];

    const roleIds = Array.from(new Set(matched.map((a) => a.dashboardRoleId)));
    const roleRows = roleIds.length
      ? await this.db.select().from(dashboardRoles).where(inArray(dashboardRoles.id, roleIds))
      : [];

    const scopes = new Set<string>();
    for (const r of roleRows) {
      for (const p of normalizeRole(r).permissions) scopes.add(p);
    }
    return Array.from(scopes);
  }

  async hasAnyAssignment(guildId: string, discordUserId: string, discordRoleIds: string[]): Promise<boolean> {
    const assignments = await this.getAssignmentsForGuild(guildId);
    return assignments.some(
      (a) =>
        (a.discordUserId && a.discordUserId === discordUserId) ||
        (a.discordRoleId && discordRoleIds.includes(a.discordRoleId))
    );
  }
}

function normalizeRole(row: any): DashboardRole {
  return {
    id: row.id,
    guildId: row.guildId,
    name: row.name,
    level: row.level,
    permissions: Array.isArray(row.permissions) ? row.permissions : [],
    color: row.color ?? null,
    createdAt: row.createdAt ?? null,
    createdBy: row.createdBy,
  };
}

export const dashboardPermissionsRepo = new PgDashboardPermissionsRepo();
