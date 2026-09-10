import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { siteContentService } from "../services/site-content.service.js";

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

  /* Generated + uploaded images (base64 results saved by the admin agent's
     generate_image tool and device uploads are written to
     server/data/generated-images). */
  const IMAGE_MIME: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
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
