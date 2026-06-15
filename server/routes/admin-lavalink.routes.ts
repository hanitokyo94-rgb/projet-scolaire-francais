import type { Express, Request, Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { PgLavalinkNodeRepo } from "../db/postgres/repos/index.js";

const nodeRepo = new PgLavalinkNodeRepo();

export function registerAdminLavalinkRoutes(app: Express): void {
  // ── GET /api/admin/lavalink ──────────────────────────────────────────────
  app.get(
    "/api/admin/lavalink",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const nodes = await nodeRepo.getAll();
        res.json(nodes);
      } catch (err) {
        console.error("[Admin Lavalink] Failed to fetch nodes:", err);
        res.status(500).json({ error: "Failed to fetch Lavalink nodes" });
      }
    }
  );

  // ── POST /api/admin/lavalink ─────────────────────────────────────────────
  app.post(
    "/api/admin/lavalink",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { name, host, port, password, secure, isEnabled } = req.body ?? {};

        if (!name || !host || !password) {
          res.status(400).json({ error: "name, host and password are required" });
          return;
        }

        const node = await nodeRepo.create({
          name,
          host,
          port: port !== undefined ? Number(port) : 2333,
          password,
          secure: secure !== undefined ? Boolean(secure) : false,
          isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : true,
        });

        res.json(node);
      } catch (err: any) {
        console.error("[Admin Lavalink] Failed to create node:", err);
        res.status(500).json({ error: err.message || "Failed to create node" });
      }
    }
  );

  // ── DELETE /api/admin/lavalink/:id ───────────────────────────────────────
  app.delete(
    "/api/admin/lavalink/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        await nodeRepo.delete(id);
        res.json({ success: true });
      } catch (err: any) {
        console.error("[Admin Lavalink] Failed to delete node:", err);
        res.status(500).json({ error: err.message || "Failed to delete node" });
      }
    }
  );

  // ── POST /api/admin/lavalink/:id/ping ────────────────────────────────────
  app.post(
    "/api/admin/lavalink/:id/ping",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const node = await nodeRepo.getById(id);
        if (!node) {
          res.status(404).json({ error: "Node not found" });
          return;
        }

        const protocol = node.secure ? "https" : "http";
        const url = `${protocol}://${node.host}:${node.port}/version`;
        const start = Date.now();
        let pingSuccess = false;
        let version = "";
        let errorMsg = "";

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4000); // 4 seconds timeout

          const response = await fetch(url, {
            headers: { Authorization: node.password },
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (response.ok) {
            version = await response.text();
            pingSuccess = true;
          } else {
            // Even if unauthorized or bad request, if we got a response, it's alive!
            pingSuccess = true;
            errorMsg = `Lavalink answered with status ${response.status}`;
          }
        } catch (fetchErr: any) {
          // Fallback check: try just standard landing page
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2000);
            const fallbackRes = await fetch(`${protocol}://${node.host}:${node.port}/`, {
              signal: controller.signal,
            });
            clearTimeout(timeoutId);
            pingSuccess = true;
            errorMsg = `Version check failed but base URL is reachable: status ${fallbackRes.status}`;
          } catch {
            pingSuccess = false;
            errorMsg = fetchErr.message || "Connection timed out";
          }
        }

        res.json({
          success: pingSuccess,
          latency: Date.now() - start,
          version: version || null,
          error: pingSuccess ? (errorMsg || null) : errorMsg,
        });
      } catch (err: any) {
        console.error("[Admin Lavalink] Failed to ping node:", err);
        res.status(500).json({ error: err.message || "Failed to ping node" });
      }
    }
  );

  // ── POST /api/admin/lavalink/reload ──────────────────────────────────────
  app.post(
    "/api/admin/lavalink/reload",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const botProcess: any = (global as any).botProcess;
        if (!botProcess) {
          res.status(503).json({ error: "Discord bot process is not running" });
          return;
        }

        // Send a reload message to the child process
        botProcess.send({ type: "RELOAD_LAVALINK" });
        res.json({ success: true, message: "Reload signal sent to bot process" });
      } catch (err: any) {
        console.error("[Admin Lavalink] Failed to reload nodes:", err);
        res.status(500).json({ error: err.message || "Failed to send reload signal" });
      }
    }
  );
}
