import type { Express } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { adminAiController } from "../controllers/admin-ai.controller.js";

export function registerAdminAiRoutes(app: Express): void {
  // ── GET /api/admin/ai-models ─────────────────────────────────────────────
  app.get(
    "/api/admin/ai-models",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.getAllModels.bind(adminAiController)
  );

  // ── POST /api/admin/ai-models ────────────────────────────────────────────
  app.post(
    "/api/admin/ai-models",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.createModel.bind(adminAiController)
  );

  // ── PUT /api/admin/ai-models/:id ─────────────────────────────────────────
  app.put(
    "/api/admin/ai-models/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.updateModel.bind(adminAiController)
  );

  // ── DELETE /api/admin/ai-models/:id ──────────────────────────────────────
  app.delete(
    "/api/admin/ai-models/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.deleteModel.bind(adminAiController)
  );

  // ── POST /api/admin/ai-models/:id/set-primary ────────────────────────────
  app.post(
    "/api/admin/ai-models/:id/set-primary",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.setPrimaryModel.bind(adminAiController)
  );

  // ── POST /api/admin/ai-models/:id/toggle ──────────────────────────────────
  app.post(
    "/api/admin/ai-models/:id/toggle",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.toggleModel.bind(adminAiController)
  );

  // ── POST /api/admin/ai-models/:id/test ───────────────────────────────────
  app.post(
    "/api/admin/ai-models/:id/test",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.testModel.bind(adminAiController)
  );

  // ── GET /api/admin/ai-providers ──────────────────────────────────────────
  app.get(
    "/api/admin/ai-providers",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.getAllProviders.bind(adminAiController)
  );

  // ── POST /api/admin/ai-providers ─────────────────────────────────────────
  app.post(
    "/api/admin/ai-providers",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.createProvider.bind(adminAiController)
  );

  // ── PUT /api/admin/ai-providers/:id ──────────────────────────────────────
  app.put(
    "/api/admin/ai-providers/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.updateProvider.bind(adminAiController)
  );

  // ── DELETE /api/admin/ai-providers/:id ───────────────────────────────────
  app.delete(
    "/api/admin/ai-providers/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.deleteProvider.bind(adminAiController)
  );

  // ── POST /api/admin/ai-providers/:id/keys ────────────────────────────────
  app.post(
    "/api/admin/ai-providers/:id/keys",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.saveProviderKey.bind(adminAiController)
  );

  // ── DELETE /api/admin/ai-providers/:id/keys/:label ───────────────────────
  app.delete(
    "/api/admin/ai-providers/:id/keys/:label",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.deleteProviderKey.bind(adminAiController)
  );

  // ── POST /api/admin/ai-providers/:id/test ────────────────────────────────
  app.post(
    "/api/admin/ai-providers/:id/test",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.testProvider.bind(adminAiController)
  );

  // ── GET /api/admin/bot-config ────────────────────────────────────────────
  app.get(
    "/api/admin/bot-config",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.getAllConfig.bind(adminAiController)
  );

  // ── PUT /api/admin/bot-config ────────────────────────────────────────────
  app.put(
    "/api/admin/bot-config",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminAiController.saveConfig.bind(adminAiController)
  );
}
