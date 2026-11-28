import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { requireAuth } from "../middleware/auth.js";
import { createAgentJob, getAgentJobEvents } from "../services/admin-agent.service.js";
import type { AdminAgentHistoryTurn } from "../services/admin-agent.service.js";

/* ── User Agent — personal AI operator, hidden from the whole platform ────
   The admin agent's full engine (adminAgentService: streaming, tools,
   changes, image generation) exposed under user-facing routes, gated by an
   explicit Discord-ID allowlist so ONLY the listed user(s) can reach it:

     POST /api/agent/jobs            { command, history? } → { ok, jobId }
     GET  /api/agent/jobs/:id/events ?cursor= → { ok, events[], done }
     POST /api/agent/upload          { name, dataUrl } → { ok, url }

   Transport = the same proxy-safe job + cursor polling as the admin agent
   (the preview gateway buffers SSE, so the client pulls plain JSON every
   ~350ms). Allowlist comes from USER_AGENT_DISCORD_IDS (comma-separated),
   defaulting to the one user this agent was built for. Every other user —
   even a global admin NOT on the list — gets 403. */

const USER_AGENT_DISCORD_IDS = new Set(
  // 1268500000000000001 = the deterministic demo identity (OAUTH_MOCK preview
  // user, lib/auth.ts getMockDiscordUser) — allowed so the demo build's
  // one-click login can open /agent. Production allowlist is unchanged.
  (process.env.USER_AGENT_DISCORD_IDS ??
    "1170686818224705607,1268500000000000001")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

function requireAgentUser(req: any, res: any, next: () => void): void {
  const discordId: string | undefined = req.user?.discordId;
  if (!discordId || !USER_AGENT_DISCORD_IDS.has(discordId)) {
    console.warn(
      `[UserAgent] blocked request from discordId=${discordId ?? "anonymous"} (allowlist: ${[...USER_AGENT_DISCORD_IDS].join(",")})`,
    );
    res.status(403).json({ ok: false, error: "Cet agent est réservé à un utilisateur spécifique" });
    return;
  }
  next();
}

function parseHistory(raw: unknown): AdminAgentHistoryTurn[] {
  return (Array.isArray(raw) ? raw : [])
    .slice(-12)
    .map((h: any) => ({
      role: h?.role === "agent" ? "agent" : "user",
      text: String(h?.text ?? ""),
    }))
    .filter((h: { text: string }) => h.text.trim().length > 0) as AdminAgentHistoryTurn[];
}

export function registerUserAgentRoutes(app: Express): void {
  // Start an agent run as a background job (events accumulate server-side).
  app.post(
    "/api/agent/jobs",
    requireAuth as any,
    requireAgentUser as any,
    (req, res) => {
      try {
        const command = (req.body?.command ?? "").toString();
        if (!command.trim()) {
          return res.status(400).json({ ok: false, error: "command is required" });
        }
        // mode "user" → admin-free personal engine: no platform-admin tools,
        // dedicated personal-assistant system prompt (see admin-agent.service).
        // discordId → the agent's personal integrations (Canva) run as THIS user.
        const jobId = createAgentJob(command, parseHistory(req.body?.history), {
          mode: "user",
          discordId: String(req.user?.discordId ?? ""),
        });
        res.json({ ok: true, jobId });
      } catch (err: any) {
        console.error("[UserAgent] job create failed:", err);
        res.status(500).json({ ok: false, error: err?.message || "Job failed" });
      }
    }
  );

  // Cursor-polled event buffer for a running job.
  app.get(
    "/api/agent/jobs/:id/events",
    requireAuth as any,
    requireAgentUser as any,
    (req, res) => {
      const cursor = Math.max(0, Number(req.query.cursor ?? 0) || 0);
      const data = getAgentJobEvents(String(req.params.id), cursor);
      if (!data) {
        return res.status(404).json({ ok: false, error: "job not found" });
      }
      res.json({ ok: true, ...data });
    }
  );

  // Device image upload — same sink as the admin agent so generated/uploaded
  // images are servable from /api/generated-images and attachable to
  // blog/docs content the agent writes.
  app.post(
    "/api/agent/upload",
    requireAuth as any,
    requireAgentUser as any,
    (req, res) => {
      try {
        const name = String(req.body?.name ?? "image");
        const dataUrl = String(req.body?.dataUrl ?? "");
        const m = /^data:(image\/(png|jpe?g|webp|gif));base64,(.+)$/i.exec(dataUrl);
        if (!m) {
          return res.status(400).json({ ok: false, error: "Le fichier doit être une image (png/jpg/webp/gif) au format dataURL" });
        }
        const base64 = m[3];
        const sizeBytes = Math.floor((base64.length * 3) / 4);
        if (sizeBytes > 8 * 1024 * 1024) {
          return res.status(413).json({ ok: false, error: "L'image dépasse 8 Mo" });
        }
        const ext = m[1].toLowerCase() === "image/jpeg" ? "jpg"
          : m[1].toLowerCase() === "image/webp" ? "webp"
          : m[1].toLowerCase() === "image/gif" ? "gif"
          : "png";
        const dir = path.join(process.cwd(), "server", "data", "generated-images");
        fs.mkdirSync(dir, { recursive: true });
        const safeName = name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 40);
        const fileName = `ua-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${safeName || "image"}.${ext}`;
        fs.writeFileSync(path.join(dir, fileName), Buffer.from(base64, "base64"));
        res.json({ ok: true, url: `/api/generated-images/${fileName}`, size: sizeBytes });
      } catch (err: any) {
        console.error("[UserAgent] upload failed:", err);
        res.status(500).json({ ok: false, error: err?.message || "Upload failed" });
      }
    }
  );

  console.log(
    `[UserAgent] routes registered — allowlist: ${[...USER_AGENT_DISCORD_IDS].join(", ")}`,
  );
}
