import type { Express, Request, Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { mongoNewsRepo } from "../db/mongo/repos/mongo-news.repo.js";
import type { INewsFeature, INewsItem } from "../db/mongo/schemas/news.schema.js";

export type { INewsFeature, INewsItem };

/**
 * Resolves a unique user identifier:
 * 1. Discord User ID if authenticated.
 * 2. `x-visitor-id` header or `visitorId` query/body for guest visitors.
 * 3. Session ID as fallback.
 */
async function resolveUserIdAsync(req: any): Promise<string | null> {
  const authHeader = req.headers.authorization;
  if (authHeader && typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    try {
      const { getSessionUser } = await import("../lib/auth.js");
      const token = authHeader.split(" ")[1];
      const user = await getSessionUser(token);
      if (user?.discordId) return String(user.discordId);
      if (user?.id) return String(user.id);
    } catch {}
  }

  if (req.user?.id) return String(req.user.id);
  if (req.user?.discordId) return String(req.user.discordId);

  const headerVisitor = req.headers["x-visitor-id"];
  if (headerVisitor && typeof headerVisitor === "string" && headerVisitor.trim()) {
    return `guest_${headerVisitor.trim().slice(0, 64)}`;
  }

  const queryVisitor = req.query?.visitorId || req.body?.visitorId;
  if (queryVisitor && typeof queryVisitor === "string" && queryVisitor.trim()) {
    return `guest_${queryVisitor.trim().slice(0, 64)}`;
  }

  if (req.sessionID) {
    return `session_${req.sessionID}`;
  }

  return null;
}

export function registerNewsRoutes(app: Express): void {
  // ── GET /api/news — Public / Authenticated feed for active announcements ───
  app.get("/api/news", async (req: Request, res: Response) => {
    try {
      const activeItems = await mongoNewsRepo.getActiveNews();
      const userId = await resolveUserIdAsync(req);
      const seenSet = userId ? await mongoNewsRepo.getUserSeenIds(userId) : new Set<string>();

      const enriched = activeItems.map((item: any) => {
        const id = item.id || item.newsId;
        return {
          ...item,
          id,
          isSeen: userId ? seenSet.has(id) : false,
        };
      });

      res.json(enriched);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to fetch news feed" });
    }
  });

  // ── POST /api/news/:id/view — Mark a news item as seen ────────────────────
  app.post("/api/news/:id/view", async (req: Request, res: Response) => {
    try {
      const newsId = req.params.id;
      const userId = await resolveUserIdAsync(req);

      if (!userId || !newsId) {
        return res.status(400).json({ error: "Missing user identifier or newsId" });
      }

      await mongoNewsRepo.recordView(userId, newsId);
      res.json({ success: true, id: newsId });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to record view" });
    }
  });

  // ── POST /api/news/mark-all-read — Mark all active news as seen ────────────
  app.post("/api/news/mark-all-read", async (req: Request, res: Response) => {
    try {
      const userId = await resolveUserIdAsync(req);
      if (!userId) {
        return res.status(400).json({ error: "Missing user identifier" });
      }

      await mongoNewsRepo.markAllSeen(userId);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to mark all as read" });
    }
  });

  // ── GET /api/admin/news — List all news items (admin only) ─────────────────
  app.get(
    "/api/admin/news",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const items = await mongoNewsRepo.getAllForAdmin();
        res.json(items);
      } catch (err: any) {
        res.status(500).json({ error: err.message || "Failed to load admin news" });
      }
    }
  );

  // ── POST /api/admin/news — Create new news item (admin only) ───────────────
  app.post(
    "/api/admin/news",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const body = req.body || {};

        if (!body.title || !String(body.title).trim()) {
          return res.status(400).json({ error: "Title is required" });
        }

        const features: INewsFeature[] = Array.isArray(body.features)
          ? body.features
              .filter((f: any) => f && typeof f.text === "string" && f.text.trim())
              .map((f: any, i: number) => ({
                id: f.id || `f_${i}_${Date.now()}`,
                icon: f.icon ? String(f.icon).slice(0, 50) : "Sparkles",
                text: String(f.text).trim().slice(0, 300),
              }))
          : [];

        const deliveryMode =
          body.deliveryMode === "notification_only" ? "notification_only" : "popup_modal";

        const newItem = await mongoNewsRepo.create({
          title: String(body.title).trim().slice(0, 250),
          description: String(body.description || "").trim().slice(0, 4000),
          imageUrl: body.imageUrl ? String(body.imageUrl).trim().slice(0, 1000) : undefined,
          badge: body.badge ? String(body.badge).trim().slice(0, 40) : undefined,
          deliveryMode,
          features,
          ctaLabel: body.ctaLabel ? String(body.ctaLabel).trim().slice(0, 80) : undefined,
          ctaUrl: body.ctaUrl ? String(body.ctaUrl).trim().slice(0, 1000) : undefined,
          secondaryCtaLabel: body.secondaryCtaLabel
            ? String(body.secondaryCtaLabel).trim().slice(0, 80)
            : undefined,
          secondaryCtaUrl: body.secondaryCtaUrl
            ? String(body.secondaryCtaUrl).trim().slice(0, 1000)
            : undefined,
          expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
          active: body.active !== false,
        });

        res.json(newItem);
      } catch (err: any) {
        res.status(500).json({ error: err.message || "Failed to create news item" });
      }
    }
  );

  // ── PUT /api/admin/news/:id — Update existing news item (admin only) ───────
  app.put(
    "/api/admin/news/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const newsId = req.params.id;
        const body = req.body || {};

        const existing = await mongoNewsRepo.getById(newsId);
        if (!existing) {
          return res.status(404).json({ error: "News item not found" });
        }

        const updates: Partial<INewsItem> = {};

        if (body.title !== undefined) {
          updates.title = String(body.title).trim().slice(0, 250);
        }
        if (body.description !== undefined) {
          updates.description = String(body.description).trim().slice(0, 4000);
        }
        if (body.imageUrl !== undefined) {
          updates.imageUrl = body.imageUrl ? String(body.imageUrl).trim().slice(0, 1000) : "";
        }
        if (body.badge !== undefined) {
          updates.badge = body.badge ? String(body.badge).trim().slice(0, 40) : "";
        }
        if (body.deliveryMode !== undefined) {
          updates.deliveryMode =
            body.deliveryMode === "notification_only" ? "notification_only" : "popup_modal";
        }
        if (body.features !== undefined && Array.isArray(body.features)) {
          updates.features = body.features
            .filter((f: any) => f && typeof f.text === "string" && f.text.trim())
            .map((f: any, i: number) => ({
              id: f.id || `f_${i}_${Date.now()}`,
              icon: f.icon ? String(f.icon).slice(0, 50) : "Sparkles",
              text: String(f.text).trim().slice(0, 300),
            }));
        }
        if (body.ctaLabel !== undefined) {
          updates.ctaLabel = body.ctaLabel ? String(body.ctaLabel).trim().slice(0, 80) : "";
        }
        if (body.ctaUrl !== undefined) {
          updates.ctaUrl = body.ctaUrl ? String(body.ctaUrl).trim().slice(0, 1000) : "";
        }
        if (body.secondaryCtaLabel !== undefined) {
          updates.secondaryCtaLabel = body.secondaryCtaLabel
            ? String(body.secondaryCtaLabel).trim().slice(0, 80)
            : "";
        }
        if (body.secondaryCtaUrl !== undefined) {
          updates.secondaryCtaUrl = body.secondaryCtaUrl
            ? String(body.secondaryCtaUrl).trim().slice(0, 1000)
            : "";
        }
        if (body.expiresAt !== undefined) {
          updates.expiresAt = body.expiresAt ? new Date(body.expiresAt) : undefined;
        }
        if (body.active !== undefined) {
          updates.active = !!body.active;
        }

        const updated = await mongoNewsRepo.update(newsId, updates);
        res.json(updated);
      } catch (err: any) {
        res.status(500).json({ error: err.message || "Failed to update news item" });
      }
    }
  );

  // ── DELETE /api/admin/news/:id — Delete news item (admin only) ─────────────
  app.delete(
    "/api/admin/news/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const newsId = req.params.id;
        const deleted = await mongoNewsRepo.delete(newsId);
        if (!deleted) {
          return res.status(404).json({ error: "News item not found" });
        }
        res.json({ success: true, id: newsId });
      } catch (err: any) {
        res.status(500).json({ error: err.message || "Failed to delete news item" });
      }
    }
  );

  // ── GET /api/admin/news/:id/analytics — View analytics (admin only) ─────────
  app.get(
    "/api/admin/news/:id/analytics",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const newsId = req.params.id;
        const analytics = await mongoNewsRepo.getAnalytics(newsId);
        if (!analytics) {
          return res.status(404).json({ error: "News item not found" });
        }
        res.json(analytics);
      } catch (err: any) {
        res.status(500).json({ error: err.message || "Failed to fetch analytics" });
      }
    }
  );
}
