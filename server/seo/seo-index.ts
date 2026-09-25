/* Single registration point for everything SEO / AI-visibility related.
   Called from server/index.ts BEFORE the static/SPA fallback so that
   crawler routes and bot-rendered pages win over the SPA shell. */
import type { Express } from "express";
import { registerSeoRoutes } from "./llms.js";
import { botRenderMiddleware } from "./bot-render.js";

export function registerSeo(app: Express): void {
  // Static discovery files first (robots.txt, sitemap.xml, llms.txt, ...)
  registerSeoRoutes(app);
  // Then selective bot rendering for public HTML pages.
  app.use(botRenderMiddleware);
}
