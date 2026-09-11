import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeSuggestionSettings } from "../../shared/config/suggestions-defaults.js";

// Suggestions system settings — one jsonb document per guild stored through
// the shared jsonDocumentRepo (key "suggestions_settings"), same pattern as
// server logs config.
export function registerSuggestionsRoutes(app: Express): void {
  // Read per-guild suggestions settings
  app.get(
    "/api/suggestions/settings/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(
          "suggestions_settings",
          guildId,
          {},
        );
        res.json(mergeSuggestionSettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Save per-guild suggestions settings
  app.post(
    "/api/suggestions/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_suggestions"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeSuggestionSettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save("suggestions_settings", guildId, config);

        await auditGuildAction(req, guildId, "Updated suggestions settings", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
