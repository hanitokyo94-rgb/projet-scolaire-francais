import type { Express, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { buildPermissionContext } from "../lib/dashboard-permissions.js";
import { dashboardPermissionsRepo } from "../db/postgres/repos/pg-dashboard-permissions.repo.js";
import { isValidScope, DASHBOARD_ROLE_LEVELS } from "../../shared/permissions/scopes.js";
import { auditGuildAction } from "../lib/audit.js";

// Returns the set of scopes the actor is allowed to grant. Full-access users
// (owner / Discord admin) may grant anything; delegated managers may only grant
// scopes they themselves hold. Prevents privilege escalation.
function grantableScopes(ctx: { isFullAccess: boolean; permissions: string[] }): Set<string> | null {
  if (ctx.isFullAccess) return null; // null = unrestricted
  return new Set(ctx.permissions);
}

function validateRequestedPermissions(perms: unknown): string[] | { error: string } {
  if (!Array.isArray(perms)) return { error: "permissions must be an array" };
  const cleaned = Array.from(new Set(perms.filter((p) => typeof p === "string")));
  const invalid = cleaned.filter((p) => !isValidScope(p));
  if (invalid.length) return { error: `Invalid scopes: ${invalid.join(", ")}` };
  return cleaned;
}

export function registerPermissionRoutes(app: Express): void {
  // Current user's effective permissions — any authorized member may call this.
  app.get(
    "/api/guilds/:guildId/permissions/my",
    requireAuth,
    requireGuildAccess,
    async (req: any, res: Response) => {
      try {
        const { guildId } = req.params;
        const ctx = await buildPermissionContext(req, guildId);
        res.json({
          isOwner: ctx.isOwner,
          isDiscordAdmin: ctx.isDiscordAdmin,
          isGlobalAdmin: ctx.isGlobalAdmin,
          isFullAccess: ctx.isFullAccess,
          permissions: ctx.permissions,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Full roles + assignments listing — managers only.
  app.get(
    "/api/guilds/:guildId/permissions",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_permissions"),
    async (req: any, res: Response) => {
      try {
        const { guildId } = req.params;
        const [roles, assignments] = await Promise.all([
          dashboardPermissionsRepo.getRolesForGuild(guildId),
          dashboardPermissionsRepo.getAssignmentsForGuild(guildId),
        ]);
        const ctx = req.permissionContext;
        res.json({
          roles,
          assignments,
          grantable: ctx?.isFullAccess ? null : ctx?.permissions ?? [],
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Create role
  app.post(
    "/api/guilds/:guildId/permissions/roles",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_permissions"),
    async (req: any, res: Response) => {
      try {
        const { guildId } = req.params;
        const { name, level, permissions, color } = req.body ?? {};
        if (!name || typeof name !== "string") return res.status(400).json({ error: "name is required" });
        if (!DASHBOARD_ROLE_LEVELS.includes(level)) return res.status(400).json({ error: "invalid level" });

        const perms = validateRequestedPermissions(permissions);
        if ("error" in perms) return res.status(400).json({ error: perms.error });

        const allowed = grantableScopes(req.permissionContext);
        if (allowed) {
          const escalation = perms.filter((p) => !allowed.has(p));
          if (escalation.length) {
            return res.status(403).json({ error: "ESCALATION_BLOCKED", scopes: escalation });
          }
        }

        const actorId = req.user?.discordId ?? req.user?.id;
        const role = await dashboardPermissionsRepo.createRole(guildId, {
          name,
          level,
          permissions: perms,
          color: color ?? null,
          createdBy: actorId,
        });
        await auditGuildAction(req, guildId, "Created dashboard role", { name, level, permissions: perms });
        res.json(role);
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Update role
  app.put(
    "/api/guilds/:guildId/permissions/roles/:id",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_permissions"),
    async (req: any, res: Response) => {
      try {
        const { guildId, id } = req.params;
        const existing = await dashboardPermissionsRepo.getRoleById(id);
        if (!existing || existing.guildId !== guildId) return res.status(404).json({ error: "Role not found" });

        const { name, level, permissions, color } = req.body ?? {};
        const update: { name?: string; level?: string; permissions?: string[]; color?: string | null } = {};
        if (name !== undefined) update.name = name;
        if (level !== undefined) {
          if (!DASHBOARD_ROLE_LEVELS.includes(level)) return res.status(400).json({ error: "invalid level" });
          update.level = level;
        }
        if (color !== undefined) update.color = color;

        if (permissions !== undefined) {
          const perms = validateRequestedPermissions(permissions);
          if ("error" in perms) return res.status(400).json({ error: perms.error });
          const allowed = grantableScopes(req.permissionContext);
          if (allowed) {
            // Block adding any scope the actor lacks (existing scopes they lack are preserved untouched).
            const added = perms.filter((p) => !existing.permissions.includes(p));
            const escalation = added.filter((p) => !allowed.has(p));
            if (escalation.length) {
              return res.status(403).json({ error: "ESCALATION_BLOCKED", scopes: escalation });
            }
          }
          update.permissions = perms;
        }

        const role = await dashboardPermissionsRepo.updateRole(id, update);
        await auditGuildAction(req, guildId, "Updated dashboard role", { id, ...update }, existing);
        res.json(role);
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Delete role
  app.delete(
    "/api/guilds/:guildId/permissions/roles/:id",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_permissions"),
    async (req: any, res: Response) => {
      try {
        const { guildId, id } = req.params;
        const existing = await dashboardPermissionsRepo.getRoleById(id);
        if (!existing || existing.guildId !== guildId) return res.status(404).json({ error: "Role not found" });
        await dashboardPermissionsRepo.deleteRole(id);
        await auditGuildAction(req, guildId, "Deleted dashboard role", { id, name: existing.name });
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Assign a user or Discord role to a dashboard role
  app.post(
    "/api/guilds/:guildId/permissions/assign",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_permissions"),
    async (req: any, res: Response) => {
      try {
        const { guildId } = req.params;
        const { discordUserId, discordRoleId, dashboardRoleId } = req.body ?? {};
        if (!dashboardRoleId) return res.status(400).json({ error: "dashboardRoleId is required" });
        if (!discordUserId && !discordRoleId) {
          return res.status(400).json({ error: "discordUserId or discordRoleId is required" });
        }

        const role = await dashboardPermissionsRepo.getRoleById(dashboardRoleId);
        if (!role || role.guildId !== guildId) return res.status(404).json({ error: "Role not found" });

        // Anti-escalation: a delegated manager cannot assign a role that contains
        // scopes they don't themselves hold.
        const allowed = grantableScopes(req.permissionContext);
        if (allowed) {
          const escalation = role.permissions.filter((p) => !allowed.has(p));
          if (escalation.length) {
            return res.status(403).json({ error: "ESCALATION_BLOCKED", scopes: escalation });
          }
        }

        const actorId = req.user?.discordId ?? req.user?.id;
        const assignment = await dashboardPermissionsRepo.assignRole(guildId, {
          discordUserId: discordUserId ?? null,
          discordRoleId: discordRoleId ?? null,
          dashboardRoleId,
          assignedBy: actorId,
        });
        await auditGuildAction(req, guildId, "Assigned dashboard role", {
          dashboardRoleId,
          discordUserId,
          discordRoleId,
        });
        res.json(assignment);
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Remove an assignment
  app.delete(
    "/api/guilds/:guildId/permissions/assign/:id",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_permissions"),
    async (req: any, res: Response) => {
      try {
        const { guildId, id } = req.params;
        await dashboardPermissionsRepo.removeAssignment(id);
        await auditGuildAction(req, guildId, "Removed dashboard role assignment", { id });
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
