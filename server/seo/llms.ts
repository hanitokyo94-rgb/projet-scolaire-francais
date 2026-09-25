/* SEO + AI-agent discovery endpoints:
   /robots.txt, /sitemap.xml, /llms.txt, /llms-full.txt, /<key>.txt (IndexNow)
   All generated from the live site-content store — no invented content. */
import type { Express, Request, Response } from "express";
import { siteUrl, escapeXml, markdownLiteToText } from "./html.js";
import { HOME_EN, HOME_AR, PRICING_EN, PRICING_AR, FEATURE_LIST } from "./seo-content.js";

const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "YouBot",
  "Bytespider",
  "CCBot",
  "Amazonbot",
  "Meta-ExternalAgent",
] as const;

const SEARCH_BOTS = ["Googlebot", "Bingbot", "DuckDuckBot", "YandexBot", "Applebot"] as const;

const PUBLIC_BOT_PATHS = ["/", "/pricing", "/blog", "/docs"];

async function loadContent() {
  const { siteContentService } = await import("../services/site-content.service.js");
  const [posts, docs] = await Promise.all([
    siteContentService.listBlogPosts(),
    siteContentService.listDocArticles(),
  ]);
  return { posts, docs };
}

/* ── robots.txt ─────────────────────────────────────────────────────── */

function robotsTxt(): string {
  const lines: string[] = [];
  for (const b of SEARCH_BOTS) {
    lines.push(`User-agent: ${b}`, "Allow: /", "");
  }
  for (const b of AI_BOTS) {
    lines.push(`User-agent: ${b}`, "Allow: /", "");
  }
  lines.push(
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /dashboard",
    "Disallow: /admin",
    "Disallow: /uploads/",
    "",
    `Sitemap: ${siteUrl()}/sitemap.xml`,
    ""
  );
  return lines.join("\n");
}

/* ── sitemap.xml ────────────────────────────────────────────────────── */

async function sitemapXml(): Promise<string> {
  const { posts, docs } = await loadContent();
  const base = siteUrl();
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: "/" },
    { loc: "/pricing" },
    { loc: "/blog" },
    { loc: "/docs" },
  ];
  for (const p of posts) {
    urls.push({ loc: `/blog/${encodeURIComponent(p.slug || p.id)}` });
  }
  for (const d of docs) {
    urls.push({
      loc: `/docs/${encodeURIComponent(d.slug)}`,
      ...(d.updatedAt ? { lastmod: new Date(d.updatedAt).toISOString().slice(0, 10) } : {}),
    });
  }
  const body = urls
    .map((u) =>
      `  <url>\n    <loc>${escapeXml(base + u.loc)}</loc>${
        u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""
      }\n  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/* ── llms.txt / llms-full.txt (llmstxt.org style) ───────────────────── */

async function llmsTxt(): Promise<string> {
  const { posts, docs } = await loadContent();
  const base = siteUrl();
  const lines: string[] = [];
  lines.push("# Drox", "");
  lines.push(
    `> Drox is an AI agent for Discord servers: server management (welcome, tickets, auto-roles, levels, temp voice, giveaways), protection (anti-raid, anti-spam, anti-nuke, rollback), on-server AI features with server memory, feed integrations and music. Official site: ${base}`,
    ""
  );
  lines.push("Drox is an Arabic-first product; most blog and docs content is in Arabic.", "");
  lines.push("## Docs", "");
  for (const d of docs) {
    lines.push(`- [${d.title}](${base}/docs/${encodeURIComponent(d.slug)}): documentation article`);
  }
  lines.push(
    `- [Documentation home](${base}/docs): full in-app guide (adding the bot, first setup, every system, plans and limits)`,
    ""
  );
  lines.push("## Blog", "");
  for (const p of posts) {
    lines.push(`- [${p.title}](${base}/blog/${encodeURIComponent(p.slug || p.id)}): ${p.excerpt}`);
  }
  lines.push("");
  lines.push("## Pages", "");
  lines.push(`- [Home](${base}/): product overview and feature highlights`);
  lines.push(`- [Pricing](${base}/pricing): plans, limits and AI credits`);
  lines.push("");
  lines.push(`- [llms-full.txt](${base}/llms-full.txt): the full content of this site in plain text`, "");
  return lines.join("\n");
}

async function llmsFullTxt(): Promise<string> {
  const { posts, docs } = await loadContent();
  const base = siteUrl();
  const out: string[] = [];
  out.push("# Drox", "");
  out.push(
    `> Drox is an AI agent for Discord servers: server management (welcome, tickets, auto-roles, levels, temp voice, giveaways), protection (anti-raid, anti-spam, anti-nuke, rollback), on-server AI features with server memory, feed integrations and music. Official site: ${base}`,
    ""
  );

  out.push("## Product overview (EN)", "");
  out.push(`${HOME_EN.heading}. ${HOME_EN.tagline}`);
  out.push(HOME_EN.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), "");
  out.push("## نظرة عامة على المنتج (AR)", "");
  out.push(`${HOME_AR.heading}. ${HOME_AR.tagline}`);
  out.push(HOME_AR.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), "");
  out.push("## Pricing (EN)", "");
  out.push(PRICING_EN.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), "");
  out.push("## الأسعار (AR)", "");
  out.push(PRICING_AR.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), "");

  out.push("## Features", "");
  for (const f of FEATURE_LIST) out.push(`- ${f}`);
  out.push("");

  if (true) {
    out.push("## Documentation", "");
    out.push(`The complete in-app documentation lives at ${base}/docs and covers adding the bot, first setup, every management system, protection systems, AI features, plans and limits.`, "");
    for (const d of docs) {
      out.push(`### ${d.title}`, "");
      out.push(`Source: ${base}/docs/${encodeURIComponent(d.slug)}${d.updatedAt ? ` (updated ${new Date(d.updatedAt).toISOString().slice(0, 10)})` : ""}`, "");
      out.push(markdownLiteToText(d.content || ""), "");
    }
  }
  if (posts.length) {
    out.push("## Blog posts", "");
    for (const p of posts) {
      out.push(`### ${p.title}`, "");
      out.push(`Source: ${base}/blog/${encodeURIComponent(p.slug || p.id)}${p.date ? ` (${p.date})` : ""}`, "");
      if (p.excerpt) out.push(p.excerpt, "");
      if (p.content) out.push(markdownLiteToText(p.content), "");
    }
  }
  return out.join("\n");
}

/* ── Route registration ─────────────────────────────────────────────── */

export function registerSeoRoutes(app: Express): void {
  app.get("/robots.txt", (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.type("text/plain").send(robotsTxt());
  });

  app.get("/sitemap.xml", async (_req: Request, res: Response) => {
    try {
      const xml = await sitemapXml();
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.type("application/xml").send(xml);
    } catch (err) {
      console.error("[seo] sitemap failed:", err);
      res.status(500).type("text/plain").send("sitemap error");
    }
  });

  app.get("/llms.txt", async (_req: Request, res: Response) => {
    try {
      const txt = await llmsTxt();
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.type("text/plain; charset=utf-8").send(txt);
    } catch (err) {
      console.error("[seo] llms.txt failed:", err);
      res.status(500).type("text/plain").send("llms.txt error");
    }
  });

  app.get("/llms-full.txt", async (_req: Request, res: Response) => {
    try {
      const txt = await llmsFullTxt();
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.type("text/plain; charset=utf-8").send(txt);
    } catch (err) {
      console.error("[seo] llms-full.txt failed:", err);
      res.status(500).type("text/plain").send("llms-full.txt error");
    }
  });

  // IndexNow key file (enabled when INDEXNOW_KEY is set)
  app.get("/:key.txt", (req: Request, res: Response) => {
    const key = process.env.INDEXNOW_KEY;
    if (!key || req.params.key !== key) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    res.type("text/plain").send(key);
  });
}
