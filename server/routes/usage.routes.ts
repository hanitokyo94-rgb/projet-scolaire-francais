import type { Express } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { repos } from "../../shared/repos/registry.js";

/**
 * Phase 7: Usage logs and analytics endpoints for Billing UI.
 * Reads from usage_events (Mongo) to provide detailed operation logs and
 * aggregated analytics by type/model/provider.
 */

export function registerUsageRoutes(app: Express): void {
  /**
   * Get detailed usage logs (recent AI operations with model, cost, duration, status).
   * Returns raw usage_events for the Usage Logs tab.
   */
  app.get("/api/usage/:guildId/logs", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const limit = req.query.limit ? Number(req.query.limit) : 100;

      // usageRepo stores usage_events in Mongo — we need to read them
      // Current interface has get(guildId) which returns aggregated data.
      // For logs, we need raw events. This requires either:
      // 1. Extending IUsageRepo with a getEvents(guildId, limit) method
      // 2. Or reading from usageRepo and extracting events array

      const usage = await repos.usageRepo.get(guildId);
      const events = (usage as any)?.events || [];

      // Sort by timestamp desc, limit
      const sorted = events
        .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, limit);

      res.json({ events: sorted });
    } catch (error: any) {
      console.error("[Usage] logs error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * Get usage analytics (aggregated by type/model/provider).
   * Calculates totals from usage_events for the Analytics tab.
   */
  app.get("/api/usage/:guildId/analytics", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;

      const usage = await repos.usageRepo.get(guildId);
      const events = (usage as any)?.events || [];

      // Aggregate by type
      const byType: Record<string, { count: number; cost: number }> = {};
      const byModel: Record<string, { count: number; cost: number }> = {};
      const byProvider: Record<string, { count: number; cost: number }> = {};

      let totalCost = 0;
      let totalCount = 0;

      for (const evt of events) {
        const type = evt.type || "unknown";
        const model = evt.model || "unknown";
        const cost = evt.costMicroCredits ? evt.costMicroCredits / 1_000_000 : 0;

        // By type
        if (!byType[type]) byType[type] = { count: 0, cost: 0 };
        byType[type].count++;
        byType[type].cost += cost;

        // By model
        if (!byModel[model]) byModel[model] = { count: 0, cost: 0 };
        byModel[model].count++;
        byModel[model].cost += cost;

        // By provider (derived from model id prefix: google/..., anthropic/..., etc)
        const provider = model.split("/")[0] || "unknown";
        if (!byProvider[provider]) byProvider[provider] = { count: 0, cost: 0 };
        byProvider[provider].count++;
        byProvider[provider].cost += cost;

        totalCost += cost;
        totalCount++;
      }

      res.json({
        byType,
        byModel,
        byProvider,
        totalCost,
        totalCount,
      });
    } catch (error: any) {
      console.error("[Usage] analytics error:", error);
      res.status(500).json({ error: error.message });
    }
  });
}
