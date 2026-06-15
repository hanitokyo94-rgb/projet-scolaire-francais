import type { Response, NextFunction } from "express";
import { buildPermissionContext } from "../lib/dashboard-permissions.js";

// Guards a route behind a specific dashboard permission scope.
// Must run AFTER requireAuth and requireGuildAccess. Owner / Discord admin /
// global admin bypass all scope checks. Populates req.permissionContext.
export function requireDashboardPermission(scope: string) {
  return async (req: any, res: Response, next: NextFunction): Promise<void> => {
    const guildId = req.params.guildId || req.body?.guildId || (req.query?.guildId as string);
    if (!guildId) {
      res.status(400).json({ error: "Missing guildId" });
      return;
    }
    if (guildId === "default_server") return next();

    try {
      const ctx = await buildPermissionContext(req, guildId);
      req.permissionContext = ctx;

      if (ctx.isFullAccess || ctx.permissions.includes(scope)) {
        return next();
      }

      res.status(403).json({ error: "INSUFFICIENT_PERMISSION", required: scope });
    } catch (err: any) {
      res.status(500).json({ error: "Permission check failed", message: err?.message });
    }
  };
}
