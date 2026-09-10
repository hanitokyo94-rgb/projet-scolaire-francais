import type { Express } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { adminAgentService } from "../services/admin-agent.service.js";
import type { AdminAgentHistoryTurn } from "../services/admin-agent.service.js";

/* Admin Agent — natural-language operator for global admins.
   POST /api/admin/agent/command { command, history? } → { ok, reply, steps[], changes[], model? }
   POST /api/admin/agent/stream   { command, history? } → SSE stream of live
   events (thinking / reply_delta / step_started / step_done / change / done
   / error) so the chat shows the agent working in real time — thinking,
   writing and executing step by step — instead of one final response.
   history: recent turns [{ role: "user" | "agent", text }] from the client's
   local conversation store, giving the agent short-term memory so follow-up
   answers (e.g. "yes, generate the banner") work. */

function parseHistory(raw: unknown): AdminAgentHistoryTurn[] {
  return (Array.isArray(raw) ? raw : [])
    .slice(-12)
    .map((h: any) => ({
      role: h?.role === "agent" ? "agent" : "user",
      text: String(h?.text ?? ""),
    }))
    .filter((h: { text: string }) => h.text.trim().length > 0) as AdminAgentHistoryTurn[];
}

export function registerAdminAgentRoutes(app: Express): void {
  // Non-streaming endpoint (kept for compatibility / quick checks).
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
        const result = await adminAgentService.run(command, parseHistory(req.body?.history));
        res.json(result);
      } catch (err: any) {
        console.error("[AdminAgent] command failed:", err);
        res.status(500).json({ ok: false, error: err?.message || "Agent failed" });
      }
    }
  );

  // LIVE endpoint: Server-Sent Events stream of the agent's activity.
  app.post(
    "/api/admin/agent/stream",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req, res) => {
      const command = (req.body?.command ?? "").toString();
      if (!command.trim()) {
        return res.status(400).json({ ok: false, error: "command is required" });
      }
      const history = parseHistory(req.body?.history);

      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      res.flushHeaders?.();

      let closed = false;
      const heartbeat = setInterval(() => {
        if (!closed) {
          try {
            res.write(": ping\n\n");
          } catch {
            /* connection gone */
          }
        }
      }, 15000);
      req.on("close", () => {
        closed = true;
        clearInterval(heartbeat);
      });

      const send = (evt: Record<string, unknown>) => {
        if (closed) return;
        try {
          res.write(`data: ${JSON.stringify(evt)}\n\n`);
        } catch {
          /* connection gone */
        }
      };

      try {
        await adminAgentService.runStreaming(
          command,
          history,
          (evt) => send(evt as unknown as Record<string, unknown>),
          () => closed,
        );
      } catch (err: any) {
        console.error("[AdminAgent] stream failed:", err);
        send({ type: "error", error: err?.message || "Agent failed" });
      } finally {
        clearInterval(heartbeat);
        if (!closed) {
          try {
            res.end();
          } catch {
            /* already closed */
          }
        }
      }
    }
  );
}
