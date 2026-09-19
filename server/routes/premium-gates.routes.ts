import type { Express, Request, Response } from "express";
import { requireAuth } from "./helpers.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { PremiumGatesService } from "../services/premium-gates.service.js";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { getObjectStorage } from "../lib/object-storage.js";

/**
 * Premium Gates — effective gate map for the dashboard (any authenticated
 * member) + admin read/write of the raw config + event-banner media upload.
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

  /**
   * Event-banner background upload (admin) — animated promo surface on the
   * user dashboard. Accepts images (png/jpeg/webp/gif) and looping videos
   * (mp4/webm/mov). Stored in object storage when configured, else local
   * uploads/event-banner/. Returns the URL the event config should keep.
   */
  app.post("/api/admin/premium-gates/banner-bg", requireAuth, requireGlobalAdmin, (req: Request, res: Response) => {
    try {
      const multer = require("multer");
      const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024 } }).single("file");

      upload(req, res, async (err: any) => {
        if (err) return res.status(400).json({ error: err.message });
        const file = (req as any).file;
        if (!file) return res.status(400).json({ error: "No file uploaded" });

        const ext = path.extname(file.originalname || "").toLowerCase() || ".bin";
        const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
        const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
        const VIDEO_MIMES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
        const VIDEO_EXTS = new Set([".mp4", ".webm", ".mov"]);

        const isImage = IMAGE_MIMES.has(file.mimetype) && IMAGE_EXTS.has(ext);
        const isVideo = VIDEO_MIMES.has(file.mimetype) && VIDEO_EXTS.has(ext);
        if (!isImage && !isVideo) {
          return res.status(400).json({ error: "Only images (PNG, JPEG, WebP, GIF) or videos (MP4, WebM, MOV) are allowed" });
        }

        const filename = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext}`;
        const key = `uploads/event-banner/${filename}`;

        const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);
        try {
          if (isS3Configured) {
            const storage = getObjectStorage();
            await storage.put(key, file.buffer, file.mimetype);
          } else {
            const dir = path.join(process.cwd(), "uploads", "event-banner");
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, filename), file.buffer);
          }
          res.json({
            url: `/api/premium-gates/banner-media/${filename}`,
            kind: isVideo ? "video" : "image",
            success: true,
          });
        } catch (uploadErr: any) {
          console.error("[PremiumGates] banner bg upload error:", uploadErr);
          res.status(500).json({ error: uploadErr.message });
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  /** Serve an uploaded banner background to authenticated dashboard clients. */
  app.get("/api/premium-gates/banner-media/:filename", requireAuth, async (req: Request, res: Response) => {
    try {
      const filename = path.basename(String(req.params.filename || ""));
      if (!filename || filename.includes("..")) return res.status(404).end();

      const localPath = path.join(process.cwd(), "uploads", "event-banner", filename);
      if (fs.existsSync(localPath)) {
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.sendFile(localPath);
      }

      const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);
      if (isS3Configured) {
        const storage = getObjectStorage();
        const buffer = await storage.get(`uploads/event-banner/${filename}`);
        const ext = path.extname(filename).toLowerCase();
        const mime =
          ext === ".png" ? "image/png"
          : ext === ".webp" ? "image/webp"
          : ext === ".gif" ? "image/gif"
          : ext === ".mp4" ? "video/mp4"
          : ext === ".webm" ? "video/webm"
          : ext === ".mov" ? "video/quicktime"
          : "application/octet-stream";
        res.setHeader("Content-Type", mime);
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.send(buffer);
      }

      return res.status(404).end();
    } catch {
      return res.status(404).end();
    }
  });
}
