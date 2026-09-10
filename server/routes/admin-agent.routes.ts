import type { Express } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { adminAgentService } from "../services/admin-agent.service.js";

/* Admin Agent — natural-language operator for global admins.
   POST /api/admin/agent/command { command } → { ok, reply, steps[], model? } */

export function registerAdminAgentRoutes(app: Express): void {
  app.post(
    "/api/admin/agent/command",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req, res) => {
      try {
        const command = (req.body?.command ?? "").toString();
        if (!command.trim()) {
          return res.status(400).json({ ok: false, error: "command is required" });
        }
        const result = await adminAgentService.run(command);
        res.json(result);
      } catch (err: any) {
        console.error("[AdminAgent] command failed:", err);
        res.status(500).json({ ok: false, error: err?.message || "Agent failed" });
      }
    }
  );
}
