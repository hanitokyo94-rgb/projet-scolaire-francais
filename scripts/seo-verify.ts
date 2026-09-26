/* Standalone SEO verification: mounts the SEO module on a minimal express
   app (no local databases required) and asserts real HTTP responses.
   Content-source note: shared/config/env.ts force-loads .env (dotenv
   override), so the content store may be the live cloud Postgres OR the
   local JSON fallback depending on network. This verifier therefore
   compares endpoints against what siteContentService returns at runtime —
   it validates the plumbing, whichever store is live.
   Build & run (deterministic, no tsx):
     npx esbuild scripts/seo-verify.ts --bundle --platform=node --format=esm --packages=external --outfile=scripts/.seo-verify.mjs
     node scripts/.seo-verify.mjs
*/
import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.SITE_URL = process.env.SITE_URL || "https://droxbot.online";
process.env.SITE_CONTENT_DIR = path.join(repoRoot, "server", "data");

async function main() {
  const { registerSeo } = await import("../server/seo/seo-index.js");
  const { siteContentService } = await import("../server/services/site-content.service.js");

  const app = express();
  registerSeo(app);

  // Minimal stand-in for the real SPA fallback: returns the shell HTML
  // for everything that falls through (same contract as serveStatic).
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    res
      .status(200)
      .type("html")
      .send('<!DOCTYPE html><html><head><title>SPA</title></head><body><div id="root"></div></body></html>');
  });

  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  const base = `http://127.0.0.1:${addr.port}`;

  const uaGooglebot = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  const uaGptBot = "GPTBot/1.0";
  const uaBrowser = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36";

  let failures = 0;
  function check(name: string, cond: boolean, extra?: string) {
    console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond || !extra ? "" : ` :: ${extra}`}`);
    if (!cond) failures++;
  }

  async function fetchText(pathname: string, headers: Record<string, string> = {}) {
    const res = await fetch(base + pathname, { headers });
    const text = await res.text();
    return { status: res.status, text, headers: res.headers };
  }

  // Live content source (whichever store is actually reachable).
  const posts = await siteContentService.listBlogPosts();
  const docs = await siteContentService.listDocArticles();
  console.log(`content source: ${posts.length} blog post(s), ${docs.length} docs article(s)`);

  // 1. robots.txt
  {
    const r = await fetchText("/robots.txt");
    check("robots.txt 200", r.status === 200);
    check("robots.txt has Sitemap", r.text.includes(`Sitemap: ${process.env.SITE_URL}/sitemap.xml`));
    check("robots.txt allows GPTBot", r.text.includes("User-agent: GPTBot"));
    check("robots.txt allows ClaudeBot", r.text.includes("User-agent: ClaudeBot"));
    check("robots.txt allows PerplexityBot", r.text.includes("User-agent: PerplexityBot"));
    check("robots.txt allows Googlebot", r.text.includes("User-agent: Googlebot"));
    check("robots.txt disallows /api/", r.text.includes("Disallow: /api/"));
  }

  // 2. sitemap.xml mirrors the live store
  {
    const r = await fetchText("/sitemap.xml");
    check("sitemap.xml 200", r.status === 200);
    check("sitemap is XML", r.text.startsWith("<?xml"));
    check("sitemap has static pages", ["/", "/pricing", "/blog", "/docs"].every((p) => r.text.includes(`<loc>${process.env.SITE_URL.replace(/\/+$/, "")}${p}</loc>`)));
    const blogLocs = posts.filter((p) => p.slug || p.id).length;
    const blogInSitemap = (r.text.match(/\/blog\//g) || []).length;
    check("sitemap blog URLs match store", blogInSitemap >= blogLocs, `sitemap=${blogInSitemap} store=${blogLocs}`);
    const docsInSitemap = (r.text.match(/\/docs\/[^<]/g) || []).length;
    check("sitemap docs URLs match store", docsInSitemap >= docs.length, `sitemap=${docsInSitemap} store=${docs.length}`);
  }

  // 3. llms.txt
  {
    const r = await fetchText("/llms.txt");
    check("llms.txt 200", r.status === 200);
    check("llms.txt starts with # Drox", r.text.startsWith("# Drox"));
    check("llms.txt has blockquote summary", r.text.startsWith("# Drox\n\n> Drox is an AI agent"));
    check("llms.txt has Docs section", r.text.includes("## Docs"));
    check("llms.txt has Blog section", r.text.includes("## Blog"));
    check("llms.txt links llms-full", r.text.includes("/llms-full.txt"));
    check("llms.txt lists live docs", docs.every((d) => r.text.includes(`/docs/${encodeURIComponent(d.slug)}`)));
  }

  // 4. llms-full.txt contains real content
  {
    const r = await fetchText("/llms-full.txt");
    check("llms-full.txt 200", r.status === 200);
    check("llms-full has documentation section", r.text.includes("## Documentation"));
    check("llms-full has blog section", r.text.includes("## Blog posts"));
    check("llms-full has features", r.text.includes("Anti-raid"));
    check("llms-full has product overview", r.text.includes("What is Drox?") || r.text.includes("ما هو دروكس"));
    const firstDoc = docs[0];
    if (firstDoc) {
      check("llms-full includes first doc content", r.text.includes(firstDoc.title));
    }
  }

  // 5. Home page as Googlebot → full static HTML
  {
    const r = await fetchText("/", { "User-Agent": uaGooglebot, Accept: "text/html" });
    check("home(Googlebot) 200", r.status === 200);
    check("home has JSON-LD", r.text.includes("application/ld+json"));
    check("home has SoftwareApplication", r.text.includes("SoftwareApplication"));
    check("home has absolute og:image", r.text.includes(`property="og:image" content="https://upload.mthaiand123.workers.dev/Wos8G493Rb.png"`));
    check("home has canonical", r.text.includes(`rel="canonical" href="${process.env.SITE_URL}/"`));
    check("home has real text content", r.text.includes("What is Drox?"));
    check("home no external <script src>", !/<script[^>]+src=/.test(r.text));
  }

  // 6. Blog list + post as GPTBot (dynamic slug from live store)
  {
    const r = await fetchText("/blog", { "User-Agent": uaGptBot, Accept: "text/html" });
    check("blog list(GPTBot) 200", r.status === 200);
    const firstPost = posts[0];
    if (firstPost) {
      const slug = firstPost.slug || firstPost.id;
      const pr = await fetchText(`/blog/${encodeURIComponent(slug)}`, { "User-Agent": uaGptBot, Accept: "text/html" });
      check(`blog post(GPTBot) 200 [${slug}]`, pr.status === 200);
      check("blog post has BlogPosting", pr.text.includes("BlogPosting"));
      check("blog post has canonical", pr.text.includes(`/blog/${encodeURIComponent(slug)}`));
      check("blog post renders content", pr.text.includes("<h2>") || pr.text.includes("<p>"));
    } else {
      console.log("SKIP  blog post checks (no posts in store)");
    }
  }

  // 7. Docs list + article as Googlebot (dynamic slug, FAQ always present)
  {
    const r = await fetchText("/docs", { "User-Agent": uaGooglebot, Accept: "text/html" });
    check("docs(GPTBot) 200", r.status === 200);
    check("docs has FAQPage JSON-LD", r.text.includes("FAQPage"));
    check("docs renders FAQ questions", r.text.includes("الاشتراك") || r.text.includes("الباقة"));
    const firstDoc = docs[0];
    if (firstDoc) {
      const dr = await fetchText(`/docs/${encodeURIComponent(firstDoc.slug)}`, { "User-Agent": uaGooglebot, Accept: "text/html" });
      check(`docs article(Googlebot) 200 [${firstDoc.slug}]`, dr.status === 200);
      check("docs article has TechArticle", dr.text.includes("TechArticle"));
      check("docs article has BreadcrumbList", dr.text.includes("BreadcrumbList"));
    } else {
      console.log("SKIP  docs article checks (no articles in store)");
    }
  }

  // 8. Dashboard as bot → noindex header, falls through
  {
    const r = await fetchText("/dashboard", { "User-Agent": uaGooglebot, Accept: "text/html" });
    check("dashboard(bot) keeps noindex", r.headers.get("x-robots-tag")?.includes("noindex") === true, String(r.headers.get("x-robots-tag")));
  }

  // 9. Home as real browser → SPA shell (not bot HTML)
  {
    const r = await fetchText("/", { "User-Agent": uaBrowser, Accept: "text/html" });
    check("home(browser) is SPA", r.text.includes('id="root"') && !r.text.includes("application/ld+json"));
  }

  server.close();
  console.log(failures === 0 ? "\nALL SEO CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
