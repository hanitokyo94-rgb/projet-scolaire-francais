import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { adminAgentService, createAgentJob, getAgentJobEvents } from "../services/admin-agent.service.js";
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
  // POLLING transport (proxy-safe live streaming): the preview gateway
  // buffers streamed responses (SSE/chunked arrive as one final burst), so
  // the client runs the agent as a JOB and pulls new events with cursor
  // polling every ~350ms — plain JSON flows through any proxy.
  app.post(
    "/api/admin/agent/jobs",
    requireAuth as any,
    requireGlobalAdmin as any,
    (req, res) => {
      try {
        const command = (req.body?.command ?? "").toString();
        if (!command.trim()) {
          return res.status(400).json({ ok: false, error: "command is required" });
        }
        const jobId = createAgentJob(command, parseHistory(req.body?.history));
        res.json({ ok: true, jobId });
      } catch (err: any) {
        console.error("[AdminAgent] job create failed:", err);
        res.status(500).json({ ok: false, error: err?.message || "Job failed" });
      }
    }
  );

  app.get(
    "/api/admin/agent/jobs/:id/events",
    requireAuth as any,
    requireGlobalAdmin as any,
    (req, res) => {
      const cursor = Math.max(0, Number(req.query.cursor ?? 0) || 0);
      const data = getAgentJobEvents(String(req.params.id), cursor);
      if (!data) {
        return res.status(404).json({ ok: false, error: "job not found" });
      }
      res.json({ ok: true, ...data });
    }
  );

  // Device image upload: { name, dataUrl } → saves to the generated-images
  // dir (served from /api/generated-images) and returns the public URL the
  // agent can then attach to blog/docs articles.
  app.post(
    "/api/admin/agent/upload",
    requireAuth as any,
    requireGlobalAdmin as any,
    (req, res) => {
      try {
        const name = String(req.body?.name ?? "image");
        const dataUrl = String(req.body?.dataUrl ?? "");
        const m = /^data:(image\/(png|jpe?g|webp|gif));base64,(.+)$/i.exec(dataUrl);
        if (!m) {
          return res.status(400).json({ ok: false, error: "الملف يجب أن يكون صورة (png/jpg/webp/gif) بصيغة dataURL" });
        }
        const base64 = m[3];
        const sizeBytes = Math.floor((base64.length * 3) / 4);
        if (sizeBytes > 8 * 1024 * 1024) {
          return res.status(413).json({ ok: false, error: "حجم الصورة يتجاوز 8MB" });
        }
        const ext = m[1].toLowerCase() === "image/jpeg" ? "jpg"
          : m[1].toLowerCase() === "image/webp" ? "webp"
          : m[1].toLowerCase() === "image/gif" ? "gif"
          : "png";
        const dir = path.join(process.cwd(), "server", "data", "generated-images");
        fs.mkdirSync(dir, { recursive: true });
        const safeName = name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 40);
        const fileName = `up-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${safeName || "image"}.${ext}`;
        fs.writeFileSync(path.join(dir, fileName), Buffer.from(base64, "base64"));
        res.json({ ok: true, url: `/api/generated-images/${fileName}`, size: sizeBytes });
      } catch (err: any) {
        console.error("[AdminAgent] upload failed:", err);
        res.status(500).json({ ok: false, error: err?.message || "Upload failed" });
      }
    }
  );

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
