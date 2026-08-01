import type { Express } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { AdminLavalinkController } from "../controllers/admin-lavalink.controller.js";

export function registerAdminLavalinkRoutes(app: Express): void {
  app.get("/api/admin/lavalink", requireAuth as any, requireGlobalAdmin as any, AdminLavalinkController.getAllNodes);
  app.post("/api/admin/lavalink", requireAuth as any, requireGlobalAdmin as any, AdminLavalinkController.createNode);
  app.delete("/api/admin/lavalink/:id", requireAuth as any, requireGlobalAdmin as any, AdminLavalinkController.deleteNode);
  app.post("/api/admin/lavalink/:id/ping", requireAuth as any, requireGlobalAdmin as any, AdminLavalinkController.pingNode);
  app.post("/api/admin/lavalink/reload", requireAuth as any, requireGlobalAdmin as any, AdminLavalinkController.reloadNodes);
}
