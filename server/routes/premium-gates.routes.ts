import type { Express, Request, Response } from "express";
import { requireAuth } from "./helpers.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { PremiumGatesService } from "../services/premium-gates.service.js";

/**
 * Premium Gates — effective gate map for the dashboard (any authenticated
 * member) + admin read/write of the raw config.
 */
export function registerPremiumGatesRoutes(app: Express): void {
  app.get("/api/premium-gates/effective", requireAuth, async (_req: Request, res: Response) => {
    try {
      const effective = await PremiumGatesService.getEffective();
      res.json({ gates: effective });
    } catch (err) {
      console.error("[PremiumGates] effective failed:", err);
      res.status(500).json({ error: "gates_failed" });
    }
  });

  app.get("/api/admin/premium-gates", requireAuth, requireGlobalAdmin, async (_req: Request, res: Response) => {
    try {
      const config = await PremiumGatesService.getConfig();
      res.json({ config });
    } catch (err) {
      console.error("[PremiumGates] get failed:", err);
      res.status(500).json({ error: "gates_failed" });
    }
  });

  app.put("/api/admin/premium-gates", requireAuth, requireGlobalAdmin, async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const config = await PremiumGatesService.saveConfig(req.body?.config, user?.username || user?.id);
      res.json({ config });
    } catch (err) {
      console.error("[PremiumGates] save failed:", err);
      res.status(500).json({ error: "gates_save_failed" });
    }
  });
}
