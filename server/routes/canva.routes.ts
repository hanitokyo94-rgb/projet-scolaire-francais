// canva.routes.ts — OAuth + status routes for the agent's Canva connector.
//
//   GET  /api/canva/status            → { configured, connected, scope? }
//   GET  /api/canva/connect           → 302 to Canva's authorize screen
//   GET  /api/canva/oauth/callback    → exchanges the code, saves tokens,
//                                       then 302 back to /agent?canva=connected
//   POST /api/canva/disconnect        → forgets the user's tokens
//
// Status/connect/disconnect require a logged-in session; the callback is
// authenticated by the signed `state` parameter instead (the user's browser
// is redirected to Canva, so no session header comes back with it).

import type { Express, Request, Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  isCanvaConfigured,
  getCanvaStatus,
  disconnectCanva,
  buildAuthorizeRedirect,
  verifyCanvaState,
  completeCanvaConnect,
} from "../services/canva.service.js";

export function registerCanvaRoutes(app: Express): void {
  app.get("/api/canva/status", requireAuth as any, async (req: Request, res: Response) => {
    try {
      const status = await getCanvaStatus(String((req as any).user?.discordId ?? ""));
      res.json({ ok: true, ...status });
    } catch (err: any) {
      // Mongo not connected etc. — report unconfigured rather than failing the sheet.
      res.json({ ok: true, configured: isCanvaConfigured(), connected: false });
    }
  });

  app.get("/api/canva/connect", requireAuth as any, (req: Request, res: Response) => {
    const discordId = String((req as any).user?.discordId ?? "");
    if (!discordId) return res.status(401).json({ ok: false, error: "سجّل الدخول أولاً" });
    if (!isCanvaConfigured()) {
      return res.status(400).json({
        ok: false,
        error: "تكامل Canva غير مفعّل بعد — يحتاج CANVA_CLIENT_ID و CANVA_CLIENT_SECRET من لوحة مطوري Canva",
      });
    }
    res.redirect(buildAuthorizeRedirect(req, discordId));
  });

  app.get("/api/canva/oauth/callback", async (req: Request, res: Response) => {
    try {
      const code = String(req.query.code ?? "");
      const state = String(req.query.state ?? "");
      const error = String(req.query.error ?? "");
      if (error) {
        return res.redirect(`/agent?canva=error&reason=${encodeURIComponent(error)}`);
      }
      const st = verifyCanvaState(state);
      if (!code || !st) {
        return res.redirect(`/agent?canva=error&reason=invalid_state`);
      }
      await completeCanvaConnect(st.discordId, code, req);
      res.redirect(`/agent?canva=connected`);
    } catch (err: any) {
      console.error("[Canva] callback failed:", err?.message || err);
      res.redirect(`/agent?canva=error&reason=${encodeURIComponent(err?.message || "callback_failed")}`);
    }
  });

  app.post("/api/canva/disconnect", requireAuth as any, async (req: Request, res: Response) => {
    try {
      await disconnectCanva(String((req as any).user?.discordId ?? ""));
      res.json({ ok: true, connected: false });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || "فشل فصل Canva" });
    }
  });

  console.log(
    `[Canva] routes registered — ${isCanvaConfigured() ? "credentials present" : "CANVA_CLIENT_ID/SECRET missing (connect will explain this)"}`,
  );
}
