import type { Express } from "express";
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

  app.get("/api/docs/articles", async (_req, res) => {
    try {
      const articles = await siteContentService.listDocArticles();
      res.json({ articles });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to load docs articles" });
    }
  });
}
