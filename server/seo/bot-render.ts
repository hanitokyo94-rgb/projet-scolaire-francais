/* Bot renderer: serves complete, script-free HTML for known crawlers
   (search engines + AI agents) on public marketing/content pages.
   Human traffic is untouched — it still gets the SPA. */
import type { Express, Request, Response, NextFunction } from "express";
import { siteUrl, escapeHtml, markdownLiteToHtml, extractIsoDate, pageShell } from "./html.js";
import { FAQ_PAIRS } from "./faq-data.js";
import { HOME_EN, HOME_AR, PRICING_EN, PRICING_AR, BLOG_LIST_EN, BLOG_LIST_AR, DOCS_LIST_EN, DOCS_LIST_AR, FEATURE_LIST } from "./seo-content.js";

/* ── Crawler detection ─────────────────────────────────────────────── */

const CRAWLER_TOKENS = [
  // Search engines
  "googlebot",
  "bingbot",
  "duckduckbot",
  "yandexbot",
  "applebot",
  "baiduspider",
  // AI training / agent crawlers
  "gptbot",
  "oai-searchbot",
  "chatgpt-user",
  "claudebot",
  "claude-user",
  "claude-searchbot",
  "claude-web",
  "anthropic-ai",
  "perplexitybot",
  "perplexity-user",
  "youbot",
  "bytespider",
  "amazonbot",
  "ccbot",
  "diffbot",
  "google-extended",
  // Social preview bots
  "meta-externalagent",
  "facebookexternalhit",
  "twitterbot",
  "linkedinbot",
  "slackbot",
  "discordbot",
  "whatsapp",
  "telegrambot",
  "skypeuripreview",
] as const;

const STATIC_EXT = /\.(js|css|png|jpe?g|gif|svg|webp|avif|ico|txt|xml|json|webmanifest|map|woff2?|ttf|otf|mp4|webm|mp3|wav|ogg)$/i;

const ALLOWED_PATHS = [
  /^\/$/,
  /^\/home\/?$/,
  /^\/login\/?$/,
  /^\/pricing\/?$/,
  /^\/blog\/?$/,
  /^\/blog\/[^/]+\/?$/,
  /^\/docs\/?$/,
  /^\/docs\/[^/]+\/?$/,
];

export function isBotRequest(req: Request): boolean {
  const ua = String(req.headers["user-agent"] ?? "").toLowerCase();
  if (!ua) return false;
  return CRAWLER_TOKENS.some((t) => ua.includes(t));
}

function wantsHtml(req: Request): boolean {
  const accept = String(req.headers.accept ?? "");
  if (!accept.includes("text/html")) return false;
  if (STATIC_EXT.test(req.path)) return false;
  return true;
}

function isAllowedPath(pathname: string): boolean {
  return ALLOWED_PATHS.some((re) => re.test(pathname));
}

/* ── Shared JSON-LD builders ───────────────────────────────────────── */

function orgLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Drox",
    url: siteUrl(),
    logo: `${siteUrl()}/drox.png`,
  };
}

function appLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Drox",
    applicationCategory: "BotApplication",
    operatingSystem: "Discord",
    url: siteUrl(),
    description:
      "AI-powered Discord bot for server management, moderation, protection and on-server AI features.",
    featureList: FEATURE_LIST,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "Drox" },
  };
}

function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Drox",
    url: siteUrl(),
  };
}

function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

/** FAQPage from verbatim-extracted docs FAQ pairs (no invented content). */
function faqLd() {
  if (FAQ_PAIRS.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_PAIRS.map((p) => ({
      "@type": "Question",
      name: p.q,
      acceptedAnswer: { "@type": "Answer", text: p.a },
    })),
  };
}

/* ── Page renderers ────────────────────────────────────────────────── */

function renderHome(res: Response, lang: "en" | "ar") {
  const p = lang === "ar" ? HOME_AR : HOME_EN;
  const html = pageShell({
    lang,
    title: p.title,
    description: p.description,
    canonical: `${siteUrl()}/`,
    ogType: "website",
    jsonLd: [orgLd(), appLd(), websiteLd()],
    bodyHtml: `
      <h1>${escapeHtml(p.heading)}</h1>
      <p class="meta">${escapeHtml(p.tagline)}</p>
${p.bodyHtml}`,
  });
  res.status(200).type("html").send(html);
}

function renderPricing(res: Response, lang: "en" | "ar") {
  const p = lang === "ar" ? PRICING_AR : PRICING_EN;
  const html = pageShell({
    lang,
    title: p.title,
    description: p.description,
    canonical: `${siteUrl()}/pricing`,
    ogType: "website",
    jsonLd: [orgLd(), websiteLd(), breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Pricing", url: `${siteUrl()}/pricing` }])],
    bodyHtml: `
      <h1>${escapeHtml(p.heading)}</h1>
      <p class="meta">${escapeHtml(p.tagline)}</p>
${p.bodyHtml}`,
  });
  res.status(200).type("html").send(html);
}

async function renderBlogList(res: Response, lang: "en" | "ar") {
  const { siteContentService } = await import("../services/site-content.service.js");
  const posts = await siteContentService.listBlogPosts();
  const copy = lang === "ar" ? BLOG_LIST_AR : BLOG_LIST_EN;
  const items = posts
    .map((post) => {
      const slug = post.slug || post.id;
      const excerpt = post.excerpt ? `<br /><small>${escapeHtml(post.excerpt)}</small>` : "";
      return `    <li><a href="${siteUrl()}/blog/${encodeURIComponent(slug)}">${escapeHtml(post.title)}</a>${excerpt}</li>`;
    })
    .join("\n");
  const html = pageShell({
    lang,
    title: copy.title,
    description: copy.description,
    canonical: `${siteUrl()}/blog`,
    ogType: "website",
    jsonLd: [orgLd(), websiteLd(), breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Blog", url: `${siteUrl()}/blog` }])],
    bodyHtml: `
      <h1>${escapeHtml(copy.heading)}</h1>
      <ul>
${items || "    <li>—</li>"}
      </ul>`,
  });
  res.status(200).type("html").send(html);
}

async function renderBlogPost(res: Response, slug: string) {
  const { siteContentService } = await import("../services/site-content.service.js");
  const post = await siteContentService.getBlogPost(decodeURIComponent(slug));
  if (!post) {
    res.status(404).type("text").send("Not found");
    return;
  }
  const lang = /[\u0600-\u06FF]/.test(post.title) ? "ar" : "en";
  const canonical = `${siteUrl()}/blog/${encodeURIComponent(post.slug || post.id)}`;
  const iso = extractIsoDate(post.date);
  const blogLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    mainEntityOfPage: canonical,
    author: { "@type": "Organization", name: post.author || "Drox" },
    image: post.image ? new URL(post.image, siteUrl()).toString() : `${siteUrl()}/drox-perview.png`,
    ...(iso ? { datePublished: iso, dateModified: iso } : {}),
  };
  const html = pageShell({
    lang,
    title: `${post.title} — Drox`,
    description: post.excerpt || post.title,
    canonical,
    ogType: "article",
    jsonLd: [orgLd(), blogLd, breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Blog", url: `${siteUrl()}/blog` }, { name: post.title, url: canonical }])],
    bodyHtml: `
      <h1>${escapeHtml(post.title)}</h1>
      <p class="meta">${escapeHtml([post.author, post.date, post.read].filter(Boolean).join(" · "))}</p>
${markdownLiteToHtml(post.content || post.excerpt || "")}`,
  });
  res.status(200).type("html").send(html);
}

async function renderDocsList(res: Response, lang: "en" | "ar") {
  const { siteContentService } = await import("../services/site-content.service.js");
  const articles = await siteContentService.listDocArticles();
  const copy = lang === "ar" ? DOCS_LIST_AR : DOCS_LIST_EN;
  const items = articles
    .map(
      (a) =>
        `    <li><a href="${siteUrl()}/docs/${encodeURIComponent(a.slug)}">${escapeHtml(a.title)}</a></li>`
    )
    .join("\n");
  const faq = faqLd();
  const faqHtml = FAQ_PAIRS.length
    ? `      <h2>${lang === "ar" ? "الأسئلة الشائعة" : "FAQ"}</h2>\n` +
      FAQ_PAIRS.map((p) => `      <h3>${escapeHtml(p.q)}</h3>\n      <p>${escapeHtml(p.a)}</p>`).join("\n")
    : "";
  const jsonLd: unknown[] = [orgLd(), websiteLd(), breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Docs", url: `${siteUrl()}/docs` }])];
  if (faq) jsonLd.push(faq);
  const html = pageShell({
    lang,
    title: copy.title,
    description: copy.description,
    canonical: `${siteUrl()}/docs`,
    ogType: "website",
    jsonLd,
    bodyHtml: `
      <h1>${escapeHtml(copy.heading)}</h1>
      <p>${lang === "ar" ? "الأقسام الرئيسية متاحة داخل التطبيق؛ وفيما يلي مقالات الدليل المنشورة:" : "The full in-app guide covers every system; published docs articles are listed below:"}</p>
      <ul>
${items || "    <li>—</li>"}
      </ul>
${faqHtml}`,
  });
  res.status(200).type("html").send(html);
}

async function renderDocArticle(res: Response, docId: string) {
  const { siteContentService } = await import("../services/site-content.service.js");
  const articles = await siteContentService.listDocArticles();
  const article = articles.find((a) => a.slug === decodeURIComponent(docId));
  if (!article) {
    res.status(404).type("text").send("Not found");
    return;
  }
  const lang = /[\u0600-\u06FF]/.test(article.title) ? "ar" : "en";
  const canonical = `${siteUrl()}/docs/${encodeURIComponent(article.slug)}`;
  const techLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: article.title,
    mainEntityOfPage: canonical,
    author: { "@type": "Organization", name: "Drox" },
    image: article.image ? new URL(article.image, siteUrl()).toString() : `${siteUrl()}/drox-perview.png`,
    ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
  };
  const html = pageShell({
    lang,
    title: `${article.title} — Drox Docs`,
    description: article.title,
    canonical,
    ogType: "article",
    jsonLd: [orgLd(), techLd, breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Docs", url: `${siteUrl()}/docs` }, { name: article.title, url: canonical }])],
    bodyHtml: `
      <h1>${escapeHtml(article.title)}</h1>
      ${article.updatedAt ? `<p class="meta">${escapeHtml(new Date(article.updatedAt).toISOString().slice(0, 10))}</p>` : ""}
${markdownLiteToHtml(article.content || "")}`,
  });
  res.status(200).type("html").send(html);
}

/* ── Middleware ────────────────────────────────────────────────────── */

export function botRenderMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!wantsHtml(req)) {
    next();
    return;
  }
  const pathOnly = req.path;

  if (!isAllowedPath(pathOnly)) {
    // Non-public area for bots: keep humans flowing, tell crawlers to skip.
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    next();
    return;
  }

  if (!isBotRequest(req)) {
    next();
    return;
  }

  res.setHeader("Vary", "User-Agent");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "index, follow");

  const m = pathOnly.match(/^\/blog\/([^/]+)\/?$/);
  const d = pathOnly.match(/^\/docs\/([^/]+)\/?$/);
  const lang: "en" | "ar" = pathOnly.startsWith("/blog") || pathOnly.startsWith("/docs") ? "ar" : "en";

  (async () => {
    try {
      if (pathOnly === "/" || pathOnly === "/home" || pathOnly === "/login" || pathOnly === "/home/" || pathOnly === "/login/") {
        renderHome(res, lang);
      } else if (pathOnly === "/pricing" || pathOnly === "/pricing/") {
        renderPricing(res, lang);
      } else if (pathOnly === "/blog" || pathOnly === "/blog/") {
        await renderBlogList(res, lang);
      } else if (m) {
        await renderBlogPost(res, m[1]);
      } else if (pathOnly === "/docs" || pathOnly === "/docs/") {
        await renderDocsList(res, lang);
      } else if (d) {
        await renderDocArticle(res, d[1]);
      } else {
        next();
      }
    } catch (err) {
      // Never break the page for bots: fall through to the normal SPA.
      console.error("[bot-render] failed:", err);
      next();
    }
  })();
}
