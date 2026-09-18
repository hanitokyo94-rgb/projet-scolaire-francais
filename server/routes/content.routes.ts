import type { Express, Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { siteContentService } from "../services/site-content.service.js";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { generateGradientBannerSvg } from "../lib/gradient-banner-generator.js";

/* Public endpoints feeding the /blog and /docs pages with agent-managed
   content. No auth: same content a visitor sees in the browser. */

export function registerContentRoutes(app: Express): void {
  app.get("/api/blog/posts", async (_req, res) => {
    try {
      const posts = await siteContentService.listBlogPosts();
      res.json({ posts });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to load blog posts" });
    }
  });

  /* Single post for the reader page /blog/<slug-or-id>. */
  app.get("/api/blog/posts/:key", async (req, res) => {
    try {
      const post = await siteContentService.getBlogPost(String(req.params.key));
      if (!post) return res.status(404).json({ error: "Post not found" });
      res.json({ post });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to load blog post" });
    }
  });

  app.get("/api/docs/articles", async (_req, res) => {
    try {
      const articles = await siteContentService.listDocArticles();
      res.json({ articles });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to load docs articles" });
    }
  });

  /* ── Admin Blog Endpoints (Admin-only) ─────────────────────────────────── */
  app.get(
    "/api/admin/blog/posts",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const posts = await siteContentService.listBlogPosts();
        res.json({ posts });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || "Failed to load admin blog posts" });
      }
    }
  );

  app.post(
    "/api/admin/blog/posts",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const body = req.body || {};
        if (!body.title || !String(body.title).trim()) {
          return res.status(400).json({ error: "Title is required" });
        }
        const post = await siteContentService.addBlogPost(body);
        res.status(201).json({ success: true, post });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || "Failed to create blog post" });
      }
    }
  );

  app.put(
    "/api/admin/blog/posts/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const post = await siteContentService.updateBlogPost(String(req.params.id), req.body || {});
        res.json({ success: true, post });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || "Failed to update blog post" });
      }
    }
  );

  app.delete(
    "/api/admin/blog/posts/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        await siteContentService.deleteBlogPost(String(req.params.id));
        res.json({ success: true, id: req.params.id });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || "Failed to delete blog post" });
      }
    }
  );

  /* ── Fast Static Gradient Banner Generator ────────────────────────────── */
  app.post(
    "/api/admin/generate-gradient-banner",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const result = await generateGradientBannerSvg(req.body || {});
        res.json({ success: true, ...result });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || "Failed to generate gradient banner" });
      }
    }
  );

  /* Generated + uploaded images (base64 results saved by the admin agent's
     generate_image tool and device uploads are written to
     server/data/generated-images). */
  const IMAGE_MIME: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
  };
  app.get("/api/generated-images/:file", (req, res) => {
    const file = String(req.params.file || "");
    const ext = path.extname(file).toLowerCase();
    if (!/^[a-zA-Z0-9._-]+$/.test(file) || !IMAGE_MIME[ext]) {
      return res.status(400).json({ error: "Invalid file name" });
    }
    const fp = path.join(process.cwd(), "server", "data", "generated-images", file);
    if (!fs.existsSync(fp)) {
      return res.status(404).json({ error: "Not found" });
    }
    res.setHeader("Content-Type", IMAGE_MIME[ext]);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.sendFile(fp);
  });
}

