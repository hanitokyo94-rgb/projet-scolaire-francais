import type { Express } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { adminAgentService } from "../services/admin-agent.service.js";

/* Admin Agent — natural-language operator for global admins.
   POST /api/admin/agent/command { command, history? } → { ok, reply, steps[], changes[], model? }
   history: recent turns [{ role: "user" | "agent", text }] from the client's
   local conversation store, giving the agent short-term memory so follow-up
   answers (e.g. "yes, generate the banner") work. */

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
        const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
        const history = rawHistory
          .slice(-12)
          .map((h: any) => ({
            role: h?.role === "agent" ? "agent" : "user",
            text: String(h?.text ?? ""),
          }))
          .filter((h: { text: string }) => h.text.trim().length > 0) as {
          role: "user" | "agent";
          text: string;
        }[];
        const result = await adminAgentService.run(command, history);
        res.json(result);
      } catch (err: any) {
        console.error("[AdminAgent] command failed:", err);
        res.status(500).json({ ok: false, error: err?.message || "Agent failed" });
      }
    }
  );
}
