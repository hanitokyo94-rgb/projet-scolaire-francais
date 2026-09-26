var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/seo/html.ts
function siteUrl() {
  const raw = process.env.SITE_URL || process.env.PUBLIC_SITE_URL || "https://droxbot.online";
  return raw.replace(/\/+$/, "");
}
function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function escapeXml(s) {
  return escapeHtml(s);
}
function escapeJsonLd(s) {
  return String(s ?? "").replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function inlineMd(s) {
  let out = escapeHtml(s);
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text2, url) => {
    const safeUrl = /^(https?:\/\/|\/)/i.test(String(url)) ? String(url) : "#";
    return `<a href="${escapeHtml(safeUrl)}">${text2}</a>`;
  });
  return out;
}
function renderListBlock(lines) {
  const items = lines.map((l) => `    <li>${inlineMd(l)}</li>`).join("\n");
  return `  <ul>
${items}
  </ul>`;
}
function markdownLiteToHtml(md) {
  const src = String(md ?? "");
  const out = [];
  const lines = src.split(/\r?\n/);
  let i = 0;
  let listBuf = [];
  let listOrdered = false;
  const flushList = () => {
    if (listBuf.length === 0) return;
    const tag = listOrdered ? "ol" : "ul";
    const items = listBuf.map((l) => `    <li>${inlineMd(l)}</li>`).join("\n");
    out.push(`  <${tag}>
${items}
  </${tag}>`);
    listBuf = [];
    listOrdered = false;
  };
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^:::([a-z]+)?(.*)$/i);
    if (fence) {
      flushList();
      const kind = (fence[1] || "").toLowerCase();
      const arg = (fence[2] || "").trim();
      const body = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      i++;
      if (kind === "svg") {
        out.push(`  <figure class="svg-block">
    ${body.join("\n    ")}
  </figure>`);
        continue;
      }
      if (kind === "stats") {
        const items = body.filter(Boolean).map((l) => l.split("|").map((p) => p.trim())).filter((p) => p.length >= 2).map((p) => `    <li><strong>${escapeHtml(p[0])}</strong> ${escapeHtml(p.slice(1).join(" "))}</li>`).join("\n");
        out.push(`  <ul class="stats">
${items}
  </ul>`);
        continue;
      }
      if (kind === "chart") {
        out.push(`  <h3>${escapeHtml(arg || "Chart")}</h3>`);
        const items = body.filter(Boolean).map((l) => l.split("|").map((p) => p.trim())).filter((p) => p.length >= 2).map((p) => `    <li>${escapeHtml(p[0])}: ${escapeHtml(p[1])}</li>`).join("\n");
        out.push(`  <ul class="chart">
${items}
  </ul>`);
        continue;
      }
      if (kind === "callout") {
        out.push(`  <blockquote class="callout callout-${escapeHtml(arg || "info")}">
    ${inlineMd(body.join(" "))}
  </blockquote>`);
        continue;
      }
      if (kind === "cards" || kind === "steps") {
        out.push(renderListBlock(body.filter(Boolean)));
        continue;
      }
      out.push(`  <p>${inlineMd(body.join(" "))}</p>`);
      continue;
    }
    const img = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/);
    if (img) {
      flushList();
      const url = /^(https?:\/\/|\/)/i.test(img[2]) ? img[2] : "";
      if (url) {
        out.push(`  <figure><img src="${escapeHtml(url)}" alt="${escapeHtml(img[1])}" /></figure>`);
      }
      i++;
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushList();
      const level = Math.min(h[1].length + 1, 5);
      out.push(`  <h${level}>${inlineMd(h[2])}</h${level}>`);
      i++;
      continue;
    }
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ol) {
      if (listBuf.length > 0 && !listOrdered) flushList();
      listOrdered = true;
      listBuf.push(ol[1]);
      i++;
      continue;
    }
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    if (ul) {
      if (listBuf.length > 0 && listOrdered) flushList();
      listOrdered = false;
      listBuf.push(ul[1]);
      i++;
      continue;
    }
    if (!line.trim()) {
      flushList();
      i++;
      continue;
    }
    flushList();
    out.push(`  <p>${inlineMd(line.trim())}</p>`);
    i++;
  }
  flushList();
  return out.join("\n");
}
function markdownLiteToText(md) {
  const src = String(md ?? "");
  const lines = src.split(/\r?\n/);
  const out = [];
  let inSvg = false;
  for (const line of lines) {
    if (/^:::svg\s*$/i.test(line)) {
      inSvg = true;
      out.push("[SVG illustration]");
      continue;
    }
    if (inSvg) {
      if (/^:::\s*$/.test(line)) inSvg = false;
      continue;
    }
    if (/^:::/.test(line)) continue;
    out.push(line);
  }
  return out.join("\n").replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, "$1 ($2)").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1 ($2)").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\n{3,}/g, "\n\n").trim();
}
function extractIsoDate(dateDisplay) {
  const m = String(dateDisplay ?? "").match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : void 0;
}
function pageShell(opts) {
  const base = siteUrl();
  const ogImg = `${base}/drox-perview.png`;
  const robotsContent = opts.robots ?? "index, follow";
  const ld = opts.jsonLd.map(
    (obj) => `    <script type="application/ld+json">
      ${escapeJsonLd(JSON.stringify(obj, null, 2))}
    </script>`
  ).join("\n");
  const isAr = opts.lang === "ar";
  const navLabels = isAr ? { home: "\u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629", pricing: "\u0627\u0644\u0623\u0633\u0639\u0627\u0631", blog: "\u0627\u0644\u0645\u062F\u0648\u0646\u0629", docs: "\u0627\u0644\u062F\u0644\u064A\u0644" } : { home: "Home", pricing: "Pricing", blog: "Blog", docs: "Docs" };
  return `<!DOCTYPE html>
<html lang="${escapeHtml(opts.lang)}" dir="${opts.lang === "ar" ? "rtl" : "ltr"}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="${escapeHtml(robotsContent)}" />
${robotsContent !== "index, follow" ? '    <meta name="robots" content="' + escapeHtml(robotsContent) + '" />\n' : ""}    <title>${escapeHtml(opts.title)}</title>
    <meta name="description" content="${escapeHtml(opts.description)}" />
    <link rel="canonical" href="${escapeHtml(opts.canonical)}" />
    <meta property="og:site_name" content="Drox" />
    <meta property="og:title" content="${escapeHtml(opts.title)}" />
    <meta property="og:description" content="${escapeHtml(opts.description)}" />
    <meta property="og:type" content="${escapeHtml(opts.ogType)}" />
    <meta property="og:url" content="${escapeHtml(opts.canonical)}" />
    <meta property="og:image" content="${escapeHtml(ogImg)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(ogImg)}" />
    <meta property="og:image:width" content="1679" />
    <meta property="og:image:height" content="875" />
    <meta property="og:image:alt" content="Drox \u2014 AI agent for Discord server management" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(opts.title)}" />
    <meta name="twitter:description" content="${escapeHtml(opts.description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImg)}" />
${ld}
    <style>${STYLE}</style>
  </head>
  <body>
    <header>
      <a class="logo" href="${base}/"><img src="${base}/drox-64.png" alt="Drox logo" /> Drox</a>
      <nav>
        <a href="${base}/">${navLabels.home}</a>
        <a href="${base}/pricing">${navLabels.pricing}</a>
        <a href="${base}/blog">${navLabels.blog}</a>
        <a href="${base}/docs">${navLabels.docs}</a>
      </nav>
    </header>
    <main>
${opts.bodyHtml}
    </main>
    <footer>Drox \u2014 AI agent for Discord server management &amp; protection \xB7 <a href="${base}/llms.txt">llms.txt</a> \xB7 <a href="${base}/sitemap.xml">Sitemap</a></footer>
  </body>
</html>`;
}
var STYLE;
var init_html = __esm({
  "server/seo/html.ts"() {
    STYLE = `:root{color-scheme:light dark}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans Arabic",sans-serif;line-height:1.7;color:#1c1c22;background:#f6f7fb;max-width:820px;margin:0 auto;padding:24px 20px 64px}
header a.logo{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:#4f46e5;font-weight:800;font-size:1.25rem}
header img{width:36px;height:36px;border-radius:9px}
nav{display:flex;gap:16px;margin:14px 0 32px;flex-wrap:wrap}
nav a{color:#4f46e5;text-decoration:none;font-weight:600}
h1{font-size:1.9rem;line-height:1.3;margin:18px 0 10px}
h2,h3{margin-top:1.6em}
img{max-width:100%;height:auto;border-radius:12px}
blockquote{border-inline-start:4px solid #4f46e5;margin:1em 0;padding:.5em 1em;background:#eceafd;border-radius:8px}
ul.stats{list-style:none;padding:0;display:flex;gap:18px;flex-wrap:wrap}
ul.stats li{background:#fff;border:1px solid #e4e4ef;border-radius:10px;padding:10px 16px}
footer{margin-top:48px;color:#6b6b7b;font-size:.9rem;border-top:1px solid #e4e4ef;padding-top:16px}
footer a{color:#4f46e5}
a{color:#4f46e5}
.meta{color:#6b6b7b;font-size:.92rem;margin-bottom:22px}
@media (prefers-color-scheme: dark){body{background:#101016;color:#e6e6f0}ul.stats li{background:#17171f;border-color:#262633}blockquote{background:#1b1a2e}footer{border-color:#262633}}`;
  }
});

// server/seo/seo-content.ts
var HOME_EN, HOME_AR, PRICING_EN, PRICING_AR, BLOG_LIST_EN, BLOG_LIST_AR, DOCS_LIST_EN, DOCS_LIST_AR, FEATURE_LIST;
var init_seo_content = __esm({
  "server/seo/seo-content.ts"() {
    HOME_EN = {
      title: "Drox \u2014 AI Agent for Discord Server Management & Protection",
      description: "Drox is an AI-powered Discord bot that manages, moderates and protects your server: smart welcome, tickets, auto-roles, levels, AI features, temp voice, protection systems and a full dashboard.",
      heading: "Drox: the AI agent that runs your Discord server",
      tagline: "Automation, moderation and AI \u2014 one bot with a full control dashboard.",
      bodyHtml: `
  <h2>What is Drox?</h2>
  <p>Drox is an advanced AI agent for Discord servers. It combines server
  management, automated moderation, anti-raid protection and on-server AI
  features in a single bot, configured through a web dashboard.</p>
  <h2>Highlights</h2>
  <ul>
    <li><strong>Server management</strong> \u2014 welcome messages, auto-roles, levels &amp; streaks, temp voice, giveaways, suggestions, applications and tickets.</li>
    <li><strong>Protection</strong> \u2014 anti-raid, anti-spam, anti-nuke and rollback systems to keep your community safe.</li>
    <li><strong>AI features</strong> \u2014 an on-server AI agent with server memory, character AI, AI credits and model tiers.</li>
    <li><strong>Integrations</strong> \u2014 YouTube, Twitch, TikTok, Bluesky, Steam, Telegram and podcast notifications, plus music playback.</li>
    <li><strong>Dashboard</strong> \u2014 full web control panel for every system, per server.</li>
    <li><strong>Islamic features</strong> \u2014 prayer times (Adan), Adkar and Quran tools.</li>
  </ul>
  <h2>Get started</h2>
  <p>Add Drox to your server, run first setup from the dashboard, and enable
  the systems you need. See the <a href="/docs">documentation</a> for
  step-by-step guides and the <a href="/pricing">pricing page</a> for plan
  limits and AI credits.</p>`
    };
    HOME_AR = {
      title: "\u062F\u0631\u0648\u0643\u0633 \u2014 \u0648\u0643\u064A\u0644 \u0630\u0643\u064A \u0644\u0625\u062F\u0627\u0631\u0629 \u0648\u062D\u0645\u0627\u064A\u0629 \u0633\u064A\u0631\u0641\u0631\u0627\u062A \u062F\u064A\u0633\u0643\u0648\u0631\u062F",
      description: "\u062F\u0631\u0648\u0643\u0633 \u0628\u0648\u062A \u062F\u064A\u0633\u0643\u0648\u0631\u062F \u0645\u062F\u0639\u0648\u0645 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0644\u0625\u062F\u0627\u0631\u0629 \u0633\u064A\u0631\u0641\u0631\u0643 \u0648\u062D\u0645\u0627\u064A\u062A\u0647: \u062A\u0631\u062D\u064A\u0628 \u0630\u0643\u064A\u060C \u062A\u0630\u0627\u0643\u0631\u060C \u0631\u062A\u0628 \u062A\u0644\u0642\u0627\u0626\u064A\u0629\u060C \u0645\u0633\u062A\u0648\u064A\u0627\u062A\u060C \u0645\u0632\u0627\u064A\u0627 AI\u060C \u0631\u0648\u0645\u0627\u062A \u0635\u0648\u062A\u064A\u0629 \u0645\u0624\u0642\u062A\u0629\u060C \u0623\u0646\u0638\u0645\u0629 \u062D\u0645\u0627\u064A\u0629\u060C \u0648\u0644\u0648\u062D\u0629 \u062A\u062D\u0643\u0645 \u0643\u0627\u0645\u0644\u0629.",
      heading: "\u062F\u0631\u0648\u0643\u0633: \u0627\u0644\u0648\u0643\u064A\u0644 \u0627\u0644\u0630\u0643\u064A \u0627\u0644\u0630\u064A \u064A\u062F\u064A\u0631 \u0633\u064A\u0631\u0641\u0631 \u062F\u064A\u0633\u0643\u0648\u0631\u062F \u0627\u0644\u062E\u0627\u0635 \u0628\u0643",
      tagline: "\u0623\u062A\u0645\u062A\u0629 \u0648\u062D\u0645\u0627\u064A\u0629 \u0648\u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A \u2014 \u0628\u0648\u062A \u0648\u0627\u062D\u062F \u0645\u0639 \u0644\u0648\u062D\u0629 \u062A\u062D\u0643\u0645 \u0643\u0627\u0645\u0644\u0629.",
      bodyHtml: `
  <h2>\u0645\u0627 \u0647\u0648 \u062F\u0631\u0648\u0643\u0633\u061F</h2>
  <p>\u062F\u0631\u0648\u0643\u0633 (Drox) \u0648\u0643\u064A\u0644 \u0630\u0643\u064A \u0645\u062A\u0642\u062F\u0645 \u0644\u0633\u064A\u0631\u0641\u0631\u0627\u062A \u062F\u064A\u0633\u0643\u0648\u0631\u062F\u060C \u064A\u062C\u0645\u0639 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0633\u064A\u0631\u0641\u0631
  \u0648\u0627\u0644\u0625\u0634\u0631\u0627\u0641 \u0627\u0644\u0622\u0644\u064A \u0648\u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u062D\u0645\u0627\u064A\u0629 \u0645\u0646 \u0627\u0644\u063A\u0632\u0648\u0627\u062A \u0648\u0645\u0632\u0627\u064A\u0627 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u062F\u0627\u062E\u0644
  \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0641\u064A \u0628\u0648\u062A \u0648\u0627\u062D\u062F\u060C \u064A\u062A\u0645 \u0636\u0628\u0637\u0647 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u0645\u0646 \u062E\u0644\u0627\u0644 \u0644\u0648\u062D\u0629 \u062A\u062D\u0643\u0645 \u0639\u0644\u0649 \u0627\u0644\u0648\u064A\u0628.</p>
  <h2>\u0623\u0647\u0645 \u0627\u0644\u0645\u0632\u0627\u064A\u0627</h2>
  <ul>
    <li><strong>\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0633\u064A\u0631\u0641\u0631</strong> \u2014 \u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u062A\u0631\u062D\u064A\u0628\u060C \u0627\u0644\u0631\u062A\u0628 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A\u0629\u060C \u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0648\u0627\u0644\u0633\u0644\u0627\u0633\u0644\u060C \u0627\u0644\u0631\u0648\u0645\u0627\u062A \u0627\u0644\u0635\u0648\u062A\u064A\u0629 \u0627\u0644\u0645\u0624\u0642\u062A\u0629\u060C \u0627\u0644\u0633\u062D\u0648\u0628\u0627\u062A\u060C \u0627\u0644\u0627\u0642\u062A\u0631\u0627\u062D\u0627\u062A\u060C \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0627\u0646\u0636\u0645\u0627\u0645 \u0648\u0646\u0638\u0627\u0645 \u0627\u0644\u062A\u0630\u0627\u0643\u0631.</li>
    <li><strong>\u0627\u0644\u062D\u0645\u0627\u064A\u0629</strong> \u2014 \u0645\u0636\u0627\u062F \u0627\u0644\u063A\u0632\u0648\u0627\u062A (Anti-Raid)\u060C \u0645\u0636\u0627\u062F \u0627\u0644\u0633\u0628\u0627\u0645\u060C \u0645\u0636\u0627\u062F \u0627\u0644\u062A\u062F\u0645\u064A\u0631 (Anti-Nuke) \u0648\u0646\u0638\u0627\u0645 \u0627\u0644\u062A\u0631\u0627\u062C\u0639 (Rollback) \u0644\u0644\u062D\u0641\u0627\u0638 \u0639\u0644\u0649 \u0623\u0645\u0627\u0646 \u0645\u062C\u062A\u0645\u0639\u0643.</li>
    <li><strong>\u0645\u0632\u0627\u064A\u0627 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A</strong> \u2014 \u0648\u0643\u064A\u0644 AI \u062F\u0627\u062E\u0644 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0628\u0630\u0627\u0643\u0631\u0629 \u062E\u0627\u0635\u0629\u060C \u0634\u062E\u0635\u064A\u0627\u062A \u0630\u0643\u064A\u0629\u060C \u0623\u0631\u0635\u062F\u0629 AI \u0648\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0645\u0648\u062F\u064A\u0644\u0627\u062A.</li>
    <li><strong>\u0627\u0644\u062A\u0643\u0627\u0645\u0644\u0627\u062A</strong> \u2014 \u0625\u0634\u0639\u0627\u0631\u0627\u062A \u064A\u0648\u062A\u064A\u0648\u0628 \u0648\u062A\u0648\u064A\u062A\u0634 \u0648\u062A\u064A\u0643 \u062A\u0648\u0643 \u0648\u0628\u0644\u0648\u0633\u0643\u0627\u064A \u0648\u0633\u062A\u064A\u0645 \u0648\u062A\u064A\u0644\u064A\u062C\u0631\u0627\u0645 \u0648\u0627\u0644\u0628\u0648\u062F\u0643\u0627\u0633\u062A\u060C \u0628\u0627\u0644\u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0645\u0648\u0633\u064A\u0642\u0649.</li>
    <li><strong>\u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645</strong> \u2014 \u0644\u0648\u062D\u0629 \u062A\u062D\u0643\u0645 \u0648\u064A\u0628 \u0643\u0627\u0645\u0644\u0629 \u0644\u0643\u0644 \u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0648\u0644\u0643\u0644 \u0633\u064A\u0631\u0641\u0631.</li>
    <li><strong>\u0645\u0632\u0627\u064A\u0627 \u0625\u0633\u0644\u0627\u0645\u064A\u0629</strong> \u2014 \u0645\u0648\u0627\u0642\u064A\u062A \u0627\u0644\u0635\u0644\u0627\u0629 (\u0623\u0630\u0627\u0646)\u060C \u0627\u0644\u0623\u0630\u0643\u0627\u0631 \u0648\u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0642\u0631\u0622\u0646.</li>
  </ul>
  <h2>\u0627\u0628\u062F\u0623 \u0627\u0644\u0622\u0646</h2>
  <p>\u0623\u0636\u0641 \u062F\u0631\u0648\u0643\u0633 \u0625\u0644\u0649 \u0633\u064A\u0631\u0641\u0631\u0643\u060C \u0623\u0643\u0645\u0644 \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0623\u0648\u0644 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645\u060C \u062B\u0645 \u0641\u0639\u0651\u0644 \u0627\u0644\u0623\u0646\u0638\u0645\u0629
  \u0627\u0644\u062A\u064A \u062A\u062D\u062A\u0627\u062C\u0647\u0627. \u0631\u0627\u062C\u0639 <a href="/docs">\u062F\u0644\u064A\u0644 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645</a> \u0644\u062E\u0637\u0648\u0627\u062A \u0645\u0641\u0635\u0644\u0629 \u0648\u0635\u0641\u062D\u0629
  <a href="/pricing">\u0627\u0644\u0623\u0633\u0639\u0627\u0631</a> \u0644\u0645\u0639\u0631\u0641\u0629 \u062D\u062F\u0648\u062F \u0627\u0644\u0628\u0627\u0642\u0627\u062A \u0648\u0623\u0631\u0635\u062F\u0629 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A.</p>`
    };
    PRICING_EN = {
      title: "Drox Pricing \u2014 Plans, AI Credits & Limits",
      description: "Drox plans: a free tier with core server systems, paid plans with higher limits, and AI credits via Top-Up. Credits never expire while the subscription is active.",
      heading: "Drox pricing and AI credits",
      tagline: "Core systems for free \u2014 scale limits and AI as your server grows.",
      bodyHtml: `
  <h2>How pricing works</h2>
  <p>Drox uses a subscription plus AI-credits model. Core server systems are
  available on the Free plan with limited quotas, paid plans raise the
  limits, and AI usage consumes credits that you top up separately.</p>
  <h2>Key points</h2>
  <ul>
    <li><strong>Free plan</strong> \u2014 core server management and protection systems with limited quotas.</li>
    <li><strong>Paid plans</strong> \u2014 higher limits for management, protection and AI features.</li>
    <li><strong>AI credits</strong> \u2014 charged via Top-Up; the balance stays yours and is not touched at renewal while your subscription is active.</li>
    <li><strong>Monthly AI allowance</strong> \u2014 granted in full on every renewal; unused allowance does not roll over.</li>
    <li><strong>Refunds</strong> \u2014 digital products are generally non-refundable; ops-cost deductions are excluded from refunds.</li>
    <li><strong>Grace period</strong> \u2014 a short grace window before expiry; after grace, the server falls back to Free plan limits.</li>
  </ul>
  <p>See the live plans, current limits and credit costs on the
  <a href="/pricing">interactive pricing page</a> and in the
  <a href="/docs">documentation</a>.</p>`
    };
    PRICING_AR = {
      title: "\u0623\u0633\u0639\u0627\u0631 \u062F\u0631\u0648\u0643\u0633 \u2014 \u0627\u0644\u0628\u0627\u0642\u0627\u062A \u0648\u0623\u0631\u0635\u062F\u0629 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0648\u0627\u0644\u062D\u062F\u0648\u062F",
      description: "\u0628\u0627\u0642\u0627\u062A \u062F\u0631\u0648\u0643\u0633: \u0628\u0627\u0642\u0629 \u0645\u062C\u0627\u0646\u064A\u0629 \u0628\u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629\u060C \u0628\u0627\u0642\u0627\u062A \u0645\u062F\u0641\u0648\u0639\u0629 \u0628\u062D\u062F\u0648\u062F \u0623\u0639\u0644\u0649\u060C \u0648\u0623\u0631\u0635\u062F\u0629 \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0639\u0628\u0631 Top-Up. \u0627\u0644\u0631\u0635\u064A\u062F \u064A\u0628\u0642\u0649 \u0645\u0644\u0643\u0643 \u0648\u0644\u0627 \u064A\u0645\u0633 \u0645\u0627 \u062F\u0627\u0645 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0641\u0639\u0651\u0627\u0644\u0627\u064B.",
      heading: "\u0623\u0633\u0639\u0627\u0631 \u062F\u0631\u0648\u0643\u0633 \u0648\u0623\u0631\u0635\u062F\u0629 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A",
      tagline: "\u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u0645\u062C\u0627\u0646\u0627\u064B \u2014 \u0648\u0648\u0633\u0651\u0639 \u0627\u0644\u062D\u062F\u0648\u062F \u0648\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0645\u0639 \u0646\u0645\u0648 \u0633\u064A\u0631\u0641\u0631\u0643.",
      bodyHtml: `
  <h2>\u0643\u064A\u0641 \u062A\u0639\u0645\u0644 \u0627\u0644\u0623\u0633\u0639\u0627\u0631\u061F</h2>
  <p>\u064A\u0639\u062A\u0645\u062F \u062F\u0631\u0648\u0643\u0633 \u0639\u0644\u0649 \u0646\u0638\u0627\u0645 \u0627\u0634\u062A\u0631\u0627\u0643 \u0645\u0639 \u0623\u0631\u0635\u062F\u0629 \u0644\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A. \u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629
  \u0645\u062A\u0627\u062D\u0629 \u0641\u064A \u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629 \u0628\u062D\u0635\u0635 \u0645\u062D\u062F\u0648\u062F\u0629\u060C \u0648\u0627\u0644\u0628\u0627\u0642\u0627\u062A \u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0629 \u062A\u0631\u0641\u0639 \u0627\u0644\u062D\u062F\u0648\u062F\u060C \u0628\u064A\u0646\u0645\u0627
  \u064A\u0633\u062A\u0647\u0644\u0643 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0640 AI \u0631\u0635\u064A\u062F\u0627\u064B \u064A\u062A\u0645 \u0634\u062D\u0646\u0647 \u0628\u0634\u0643\u0644 \u0645\u0646\u0641\u0635\u0644 \u0639\u0628\u0631 Top-Up.</p>
  <h2>\u0623\u0647\u0645 \u0627\u0644\u0646\u0642\u0627\u0637</h2>
  <ul>
    <li><strong>\u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629</strong> \u2014 \u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0648\u0627\u0644\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u0628\u062D\u0635\u0635 \u0645\u062D\u062F\u0648\u062F\u0629.</li>
    <li><strong>\u0627\u0644\u0628\u0627\u0642\u0627\u062A \u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0629</strong> \u2014 \u062D\u062F\u0648\u062F \u0623\u0639\u0644\u0649 \u0644\u0645\u0632\u0627\u064A\u0627 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0648\u0627\u0644\u062D\u0645\u0627\u064A\u0629 \u0648\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A.</li>
    <li><strong>\u0623\u0631\u0635\u062F\u0629 AI</strong> \u2014 \u062A\u064F\u0634\u062D\u0646 \u0639\u0628\u0631 Top-Up\u061B \u0648\u0627\u0644\u0631\u0635\u064A\u062F \u064A\u0628\u0642\u0649 \u0645\u0644\u0643\u0643 \u0648\u0644\u0627 \u064A\u064F\u0645\u0633 \u0639\u0646\u062F \u0627\u0644\u062A\u062C\u062F\u064A\u062F \u0645\u0627 \u062F\u0627\u0645 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0641\u0639\u0651\u0627\u0644\u0627\u064B.</li>
    <li><strong>\u0627\u0644\u0645\u0646\u062D\u0629 \u0627\u0644\u0634\u0647\u0631\u064A\u0629 \u0644\u0644\u0640 AI</strong> \u2014 \u062A\u064F\u0645\u0646\u062D \u0643\u0627\u0645\u0644\u0629 \u0639\u0646\u062F \u0643\u0644 \u062A\u062C\u062F\u064A\u062F\u060C \u0648\u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0644\u0627 \u064A\u062A\u0631\u0627\u0643\u0645 \u0644\u0644\u0634\u0647\u0631 \u0627\u0644\u062A\u0627\u0644\u064A.</li>
    <li><strong>\u0627\u0644\u0627\u0633\u062A\u0631\u062C\u0627\u0639</strong> \u2014 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0627\u0644\u0631\u0642\u0645\u064A\u0629 \u063A\u064A\u0631 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0627\u0633\u062A\u0631\u062C\u0627\u0639 \u0643\u0642\u0627\u0639\u062F\u0629\u060C \u0645\u0639 \u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u062E\u0635\u0648\u0645\u0627\u062A \u062A\u0643\u0627\u0644\u064A\u0641 \u0627\u0644\u062A\u0634\u063A\u064A\u0644.</li>
    <li><strong>\u0641\u062A\u0631\u0629 \u0627\u0644\u0633\u0645\u0627\u062D</strong> \u2014 \u0645\u0647\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 \u0642\u0628\u0644 \u0627\u0644\u0627\u0646\u062A\u0647\u0627\u0621\u061B \u0628\u0639\u062F\u0647\u0627 \u064A\u0639\u0648\u062F \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0644\u062D\u062F\u0648\u062F \u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629.</li>
  </ul>
  <p>\u0627\u0637\u0651\u0644\u0639 \u0639\u0644\u0649 \u0627\u0644\u0628\u0627\u0642\u0627\u062A \u0648\u0627\u0644\u062D\u062F\u0648\u062F \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0648\u062A\u0643\u0627\u0644\u064A\u0641 \u0627\u0644\u0623\u0631\u0635\u062F\u0629 \u0645\u0646 \u0635\u0641\u062D\u0629
  <a href="/pricing">\u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u062A\u0641\u0627\u0639\u0644\u064A\u0629</a> \u0648\u0645\u0646
  <a href="/docs">\u062F\u0644\u064A\u0644 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645</a>.</p>`
    };
    BLOG_LIST_EN = {
      title: "Drox Blog \u2014 News, Updates & Guides",
      description: "Official Drox blog: product updates, new features, protection guides and best practices for Discord server owners.",
      heading: "Drox blog"
    };
    BLOG_LIST_AR = {
      title: "\u0645\u062F\u0648\u0646\u0629 \u062F\u0631\u0648\u0643\u0633 \u2014 \u0623\u062E\u0628\u0627\u0631 \u0648\u062A\u062D\u062F\u064A\u062B\u0627\u062A \u0648\u0623\u062F\u0644\u0629",
      description: "\u0627\u0644\u0645\u062F\u0648\u0646\u0629 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0644\u0640 \u062F\u0631\u0648\u0643\u0633: \u062A\u062D\u062F\u064A\u062B\u0627\u062A \u0627\u0644\u0645\u0646\u062A\u062C\u060C \u0627\u0644\u0645\u0632\u0627\u064A\u0627 \u0627\u0644\u062C\u062F\u064A\u062F\u0629\u060C \u0623\u062F\u0644\u0629 \u0627\u0644\u062D\u0645\u0627\u064A\u0629\u060C \u0648\u0623\u0641\u0636\u0644 \u0627\u0644\u0645\u0645\u0627\u0631\u0633\u0627\u062A \u0644\u0623\u0635\u062D\u0627\u0628 \u0633\u064A\u0631\u0641\u0631\u0627\u062A \u062F\u064A\u0633\u0643\u0648\u0631\u062F.",
      heading: "\u0645\u062F\u0648\u0646\u0629 \u062F\u0631\u0648\u0643\u0633"
    };
    DOCS_LIST_EN = {
      title: "Drox Documentation \u2014 Setup, Systems & AI Features",
      description: "Complete Drox documentation: adding the bot, first setup, server management, protection systems, AI features, plans and limits.",
      heading: "Drox documentation"
    };
    DOCS_LIST_AR = {
      title: "\u062F\u0644\u064A\u0644 \u062F\u0631\u0648\u0643\u0633 \u2014 \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0648\u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0648\u0645\u0632\u0627\u064A\u0627 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A",
      description: "\u062F\u0644\u064A\u0644 \u062F\u0631\u0648\u0643\u0633 \u0627\u0644\u0643\u0627\u0645\u0644: \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0628\u0648\u062A\u060C \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0623\u0648\u0644\u060C \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0633\u064A\u0631\u0641\u0631\u060C \u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u062D\u0645\u0627\u064A\u0629\u060C \u0645\u0632\u0627\u064A\u0627 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\u060C \u0627\u0644\u0628\u0627\u0642\u0627\u062A \u0648\u0627\u0644\u062D\u062F\u0648\u062F.",
      heading: "\u062F\u0644\u064A\u0644 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u062F\u0631\u0648\u0643\u0633"
    };
    FEATURE_LIST = [
      "Server management dashboard",
      "Welcome messages and auto-roles",
      "Ticket system and applications",
      "Levels, streaks and giveaways",
      "Temporary voice channels",
      "Anti-raid, anti-spam, anti-nuke protection and rollback",
      "On-server AI agent with server memory",
      "AI credits and model tiers",
      "YouTube, Twitch, TikTok, Bluesky, Steam and Telegram feeds",
      "Music playback",
      "Prayer times (Adan), Adkar and Quran features"
    ];
  }
});

// shared/config/env.js
import { z } from "zod";
import dotenv from "dotenv";
function getEnv() {
  if (_env)
    return _env;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Environment validation failed: ${issues}`);
  }
  _env = parsed.data;
  return _env;
}
var envSchema, _env;
var init_env = __esm({
  "shared/config/env.js"() {
    dotenv.config({ override: true });
    envSchema = z.object({
      NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
      SERVICE_NAME: z.string().default("dorx-api"),
      INSTANCE_ID: z.string().default(() => crypto.randomUUID()),
      REGION: z.string().default("default"),
      LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
      PORT: z.string().default("1096"),
      DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
      DATABASE_REPLICA_URL: z.string().optional(),
      PG_POOL_SIZE: z.string().default("20"),
      MONGO_URI: z.string().min(1, "MONGO_URI is required"),
      MONGO_DB: z.string().default("dorx"),
      REDIS_URL: z.string().optional(),
      REDIS_SENTINELS: z.string().optional(),
      REDIS_MASTER_NAME: z.string().default("dorx-master"),
      REDIS_PASSWORD: z.string().optional(),
      REDIS_TLS: z.string().optional(),
      REDIS_REJECT_UNAUTHORIZED: z.string().optional(),
      BULL_REDIS_URL: z.string().optional(),
      DISCORD_BOT_TOKEN: z.string().min(1, "DISCORD_BOT_TOKEN is required"),
      DISCORD_CLIENT_ID: z.string().min(1, "DISCORD_CLIENT_ID is required"),
      DISCORD_CLIENT_SECRET: z.string().min(1, "DISCORD_CLIENT_SECRET is required"),
      OPENROUTER_API_KEY: z.string().optional(),
      KTAI_API_KEY: z.string().optional(),
      AI_API_KEY: z.string().optional(),
      AI_BASE_URL: z.string().default("https://api.ktai.io/v1"),
      AI_MODEL: z.string().default("gpt-5.4-nano"),
      ENCRYPTION_KEY: z.string().min(1, "ENCRYPTION_KEY is required"),
      JWT_SIGNING_KEY: z.string().min(1, "JWT_SIGNING_KEY is required"),
      RESPONSE_ENCRYPTION_KEY: z.string().optional(),
      S3_ENDPOINT: z.string().optional(),
      S3_BUCKET: z.string().optional(),
      S3_ACCESS_KEY: z.string().optional(),
      S3_SECRET_KEY: z.string().optional(),
      SENTRY_DSN: z.string().optional(),
      OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
      PROMETHEUS_PORT: z.string().default("9100")
    });
    _env = null;
  }
});

// shared/log/index.js
import pino from "pino";
function getLogger() {
  if (_logger)
    return _logger;
  const env = getEnv();
  _logger = pino({
    level: env.LOG_LEVEL,
    formatters: {
      level: (label) => ({ level: label })
    },
    base: {
      service: env.SERVICE_NAME,
      instance: env.INSTANCE_ID
    },
    timestamp: pino.stdTimeFunctions.isoTime
  });
  return _logger;
}
var _logger;
var init_log = __esm({
  "shared/log/index.js"() {
    init_env();
    _logger = null;
  }
});

// server/db/postgres/client.js
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
function getPgPool() {
  if (pool)
    return pool;
  const env = getEnv();
  const requiresSsl = env.DATABASE_URL.includes("sslmode=require") || env.DATABASE_URL.includes("ssl=true") || env.DATABASE_URL.includes("neon.tech") || env.DATABASE_URL.includes("supabase.co") || env.DATABASE_URL.includes("aivencloud.com");
  let connectionString = env.DATABASE_URL;
  try {
    const u = new URL(connectionString);
    if (u.searchParams.has("sslmode")) {
      u.searchParams.delete("sslmode");
      connectionString = u.toString();
    }
  } catch {
  }
  pool = new Pool({
    connectionString,
    max: parseInt(env.PG_POOL_SIZE, 10),
    idleTimeoutMillis: 3e4,
    connectionTimeoutMillis: 3e4,
    ssl: requiresSsl ? { rejectUnauthorized: false } : void 0
  });
  pool.on("error", (err) => {
    getLogger().error({ err }, "pg_pool_error");
  });
  return pool;
}
function getDb() {
  if (db)
    return db;
  db = drizzle(getPgPool());
  return db;
}
var pool, db;
var init_client = __esm({
  "server/db/postgres/client.js"() {
    init_env();
    init_log();
    pool = null;
    db = null;
  }
});

// server/db/postgres/schema/domain.js
import { pgTable, text, timestamp, jsonb, uuid, bigint, integer, smallint, boolean, index, primaryKey, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
var levels, setupLevels, tickets, ticketSettings, protection, welcomeSettings, customActions, autoroles, warns, redeemCodes, characterPersonas, cloudJsonDocuments, streamingSubscriptions;
var init_domain = __esm({
  "server/db/postgres/schema/domain.js"() {
    levels = pgTable("levels", {
      guildId: text("guild_id").notNull(),
      userId: text("user_id").notNull(),
      xp: bigint("xp", { mode: "number" }).notNull().default(0),
      level: integer("level").notNull().default(1),
      lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
      textXp: integer("text_xp").default(0),
      textLevel: integer("text_level").default(0),
      voiceXp: integer("voice_xp").default(0),
      voiceLevel: integer("voice_level").default(0),
      reactionXp: integer("reaction_xp").default(0),
      reactionLevel: integer("reaction_level").default(0),
      lastTextMsg: bigint("last_text_msg", { mode: "number" }).default(0),
      lastReaction: bigint("last_reaction", { mode: "number" }).default(0),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      pk: primaryKey({ columns: [item.guildId, item.userId] }),
      leaderboardIdx: index().on(item.guildId, item.xp)
    }));
    setupLevels = pgTable("setup_levels", {
      guildId: text("guild_id").primaryKey(),
      enabled: boolean("enabled").default(false),
      xpPerMessage: integer("xp_per_message").default(15),
      cooldownSec: integer("cooldown_sec").default(60),
      levelUpChannel: text("level_up_channel"),
      rewardRoles: jsonb("reward_roles").default(sql`'[]'::jsonb`)
    });
    tickets = pgTable("tickets", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      channelId: text("channel_id").unique(),
      userId: text("user_id").notNull(),
      category: text("category"),
      status: text("status", { enum: ["open", "claimed", "closed"] }).default("open"),
      claimedBy: text("claimed_by"),
      rating: smallint("rating"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
      closedAt: timestamp("closed_at", { withTimezone: true }),
      transcriptKey: text("transcript_key")
    }, (item) => ({
      guildStatusIdx: index().on(item.guildId, item.status)
    }));
    ticketSettings = pgTable("ticket_settings", {
      guildId: text("guild_id").primaryKey(),
      panelChannel: text("panel_channel"),
      logChannel: text("log_channel"),
      feedbackChannel: text("feedback_channel"),
      categories: jsonb("categories").default(sql`'[]'::jsonb`),
      supportRoles: text("support_roles").array()
    });
    protection = pgTable("protection", {
      guildId: text("guild_id").primaryKey(),
      config: jsonb("config").notNull().default(sql`'{}'::jsonb`),
      enabled: boolean("enabled").default(true),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
    });
    welcomeSettings = pgTable("welcome_settings", {
      guildId: text("guild_id").primaryKey(),
      enabled: boolean("enabled").default(false),
      channel: text("channel"),
      message: text("message"),
      backgroundUrl: text("background_url"),
      config: jsonb("config").default(sql`'{}'::jsonb`)
    });
    customActions = pgTable("custom_actions", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      name: text("name").notNull(),
      config: jsonb("config").notNull(),
      enabled: boolean("enabled").default(true),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      guildIdx: index().on(item.guildId)
    }));
    autoroles = pgTable("autoroles", {
      guildId: text("guild_id").primaryKey(),
      config: jsonb("config").notNull().default(sql`'{}'::jsonb`)
    });
    warns = pgTable("warns", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      userId: text("user_id").notNull(),
      moderatorId: text("moderator_id").notNull(),
      reason: text("reason"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      userIdx: index().on(item.guildId, item.userId, item.createdAt)
    }));
    redeemCodes = pgTable("redeem_codes", {
      code: text("code").primaryKey(),
      type: text("type").notNull(),
      value: jsonb("value").notNull(),
      maxRedemptions: integer("max_redemptions"),
      redeemedCount: integer("redeemed_count").default(0),
      expiresAt: timestamp("expires_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    });
    characterPersonas = pgTable("character_personas", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      name: text("name").notNull(),
      config: jsonb("config").notNull(),
      createdBy: text("created_by"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      guildIdx: index().on(item.guildId)
    }));
    cloudJsonDocuments = pgTable("cloud_json_documents", {
      namespace: text("namespace").notNull(),
      key: text("key").notNull(),
      data: jsonb("data").notNull().default(sql`'{}'::jsonb`),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      pk: primaryKey({ columns: [item.namespace, item.key] }),
      namespaceIdx: index().on(item.namespace)
    }));
    streamingSubscriptions = pgTable("streaming_subscriptions", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      platform: text("platform", { enum: ["youtube", "tiktok", "twitch", "kick"] }).notNull(),
      channelExternalId: text("channel_external_id").notNull(),
      channelHandle: text("channel_handle"),
      discordChannelId: text("discord_channel_id").notNull(),
      mentionRoles: text("mention_roles").array(),
      customEmbed: jsonb("custom_embed"),
      active: boolean("active").default(true),
      // Full dashboard entry blob (streamerName, avatar, followerCount, message…)
      // so the UI round-trips losslessly on the cloud backend.
      entry: jsonb("entry"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      uniq: uniqueIndex().on(item.guildId, item.platform, item.channelExternalId)
    }));
  }
});

// server/db/postgres/repos/pg-json-document.repo.js
import { and, eq } from "drizzle-orm";
var PgJsonDocumentRepo, pgJsonDocuments;
var init_pg_json_document_repo = __esm({
  "server/db/postgres/repos/pg-json-document.repo.js"() {
    init_client();
    init_domain();
    PgJsonDocumentRepo = class {
      get db() {
        return getDb();
      }
      async get(namespace, key) {
        const rows = await this.db.select().from(cloudJsonDocuments).where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key))).limit(1);
        return rows[0]?.data ?? null;
      }
      async getOrDefault(namespace, key, fallback) {
        const value = await this.get(namespace, key);
        return value ?? fallback;
      }
      async getByNamespace(namespace) {
        const rows = await this.db.select().from(cloudJsonDocuments).where(eq(cloudJsonDocuments.namespace, namespace));
        return Object.fromEntries(rows.map((r) => [r.key, r.data]));
      }
      async save(namespace, key, data) {
        await this.db.insert(cloudJsonDocuments).values({ namespace, key, data }).onConflictDoUpdate({
          target: [cloudJsonDocuments.namespace, cloudJsonDocuments.key],
          set: { data, updatedAt: /* @__PURE__ */ new Date() }
        });
      }
      async delete(namespace, key) {
        await this.db.delete(cloudJsonDocuments).where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key)));
      }
    };
    pgJsonDocuments = new PgJsonDocumentRepo();
  }
});

// server/services/site-content.service.ts
var site_content_service_exports = {};
__export(site_content_service_exports, {
  SiteContentService: () => SiteContentService,
  siteContentService: () => siteContentService
});
import * as fs from "node:fs";
import * as path from "node:path";
function filePath() {
  const dir = process.env.SITE_CONTENT_DIR || path.join(process.cwd(), "server", "data");
  return path.join(dir, "site-content.json");
}
function slugifySlug(input) {
  const base = String(input ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return base;
}
async function readStore_() {
  if (memoryCache) return memoryCache;
  try {
    const doc = await pgJsonDocuments.getOrDefault(
      SITE_CONTENT_NS,
      SITE_CONTENT_KEY,
      EMPTY_FILE
    );
    if (Array.isArray(doc?.blogPosts) && doc.blogPosts.length > 0) {
      memoryCache = doc;
      return doc;
    }
  } catch (err) {
    console.warn("[SiteContentService] Failed to load from PostgreSQL, falling back:", err?.message);
  }
  try {
    const raw = fs.readFileSync(filePath(), "utf8");
    const parsed = JSON.parse(raw);
    const result = {
      blogPosts: Array.isArray(parsed.blogPosts) ? parsed.blogPosts : DEFAULT_POSTS,
      docArticles: Array.isArray(parsed.docArticles) ? parsed.docArticles : []
    };
    memoryCache = result;
    pgJsonDocuments.save(SITE_CONTENT_NS, SITE_CONTENT_KEY, result).catch(() => {
    });
    return result;
  } catch {
    memoryCache = { ...EMPTY_FILE };
    return memoryCache;
  }
}
async function writeStore_(data) {
  memoryCache = data;
  try {
    await pgJsonDocuments.save(SITE_CONTENT_NS, SITE_CONTENT_KEY, data);
  } catch (err) {
    console.error("[SiteContentService] Failed to persist to PostgreSQL:", err?.message);
    try {
      const fp = filePath();
      fs.mkdirSync(path.dirname(fp), { recursive: true });
      fs.writeFileSync(fp, JSON.stringify(data, null, 2), "utf8");
    } catch {
    }
  }
}
function queuedWrite(data) {
  writeQueue = writeQueue.then(() => writeStore_(data)).catch(() => {
  });
  return writeQueue;
}
var DEFAULT_POSTS, EMPTY_FILE, SITE_CONTENT_NS, SITE_CONTENT_KEY, memoryCache, writeQueue, SiteContentService, siteContentService;
var init_site_content_service = __esm({
  "server/services/site-content.service.ts"() {
    init_pg_json_document_repo();
    DEFAULT_POSTS = [
      {
        id: "1",
        featured: true,
        title: "\u062F\u0631\u0639 \u062F\u0631\u0648\u0643\u0633: \u0643\u064A\u0641 \u064A\u064F\u0635\u062F\u0651 \u0627\u0644\u0631\u0627\u064A\u062F \u0648\u0627\u0644\u0646\u0648\u0643 \u0642\u0628\u0644 \u0623\u0646 \u064A\u0637\u0631\u0642\u0648\u0627 \u0628\u0627\u0628\u0643",
        excerpt: "\u062D\u0644\u0644\u0646\u0627 \u0645\u0626\u0627\u062A \u0627\u0644\u0647\u062C\u0645\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0639\u0644\u0649 \u0633\u064A\u0631\u0641\u0631\u0627\u062A \u062F\u064A\u0633\u0643\u0648\u0631\u062F \u0644\u0628\u0646\u0627\u0621 \u0637\u0628\u0642\u0629 \u062D\u0645\u0627\u064A\u0629 \u062A\u0633\u062A\u0634\u0639\u0631 \u0627\u0644\u062E\u0637\u0631 \u0642\u0628\u0644 \u0648\u0642\u0648\u0639\u0647. \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u062A\u0642\u0631\u064A\u0631 \u0646\u0641\u062A\u062D \u0644\u0643 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0623\u0633\u0648\u062F: \u0643\u064A\u0641 \u064A\u0639\u0645\u0644 \u0643\u0634\u0641 \u0627\u0644\u0631\u0627\u064A\u062F \u0641\u064A \u0623\u062C\u0632\u0627\u0621 \u0645\u0646 \u0627\u0644\u062B\u0627\u0646\u064A\u0629\u060C \u0648\u0644\u0645\u0627\u0630\u0627 \u0646\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u062A\u0648\u0642\u064A\u0639 \u0627\u0644\u0633\u0644\u0648\u0643\u064A \u0648\u0633\u0631\u0639\u0629 \u0631\u062F\u0651 \u0627\u0644\u0641\u0639\u0644\u060C \u0648\u0645\u0627 \u0627\u0644\u0630\u064A \u064A\u062C\u0628 \u0623\u0646 \u062A\u0641\u0639\u0644\u0647 \u0623\u0646\u062A \u0643\u0645\u0627\u0644\u0643 \u0644\u0644\u0633\u064A\u0631\u0641\u0631 \u0642\u0628\u0644 \u0623\u064A \u0634\u064A\u0621 \u0622\u062E\u0631.",
        date: "\u0661\u0662 \u0634\u0648\u0627\u0644 \u0662\u0660\u0662\u0666",
        read: "\u0668 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0641\u0631\u064A\u0642 \u0627\u0644\u062D\u0645\u0627\u064A\u0629"
      },
      {
        id: "2",
        title: "Lite \u0623\u0645 Ultra\u061F \u0643\u064A\u0641 \u062A\u062E\u062A\u0627\u0631 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u0646\u0627\u0633\u0628 \u0644\u0633\u064A\u0631\u0641\u0631\u0643",
        excerpt: "\u0623\u0631\u0628\u0639\u0629 \u0646\u0645\u0627\u0630\u062C\u060C \u0623\u0631\u0628\u0639 \u0634\u062E\u0635\u064A\u0627\u062A \u0645\u062E\u062A\u0644\u0641\u0629. \u062F\u0644\u064A\u0644 \u0639\u0645\u0644\u064A \u0642\u0635\u064A\u0631 \u064A\u0634\u0631\u062D \u0645\u062A\u0649 \u062A\u0643\u0641\u064A Lite \u0627\u0644\u0633\u0631\u064A\u0639\u0629\u060C \u0648\u0645\u062A\u0649 \u062A\u0633\u062A\u062D\u0642 Ultra \u0627\u0633\u062A\u0647\u0644\u0627\u0643\u0647\u0627 \u0627\u0644\u0623\u0639\u0644\u0649 \u2014 \u0628\u0645\u0642\u0627\u0631\u0646\u0627\u062A \u0648\u0627\u0642\u0639\u064A\u0629 \u0645\u0646 \u0633\u064A\u0631\u0641\u0631\u0627\u062A \u0641\u0639\u0644\u064A\u0629.",
        date: "\u0664 \u0634\u0648\u0627\u0644 \u0662\u0660\u0662\u0666",
        read: "\u0666 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0644\u064A\u0627\u0646"
      },
      {
        id: "3",
        title: "\u0627\u0642\u062A\u0635\u0627\u062F \u0627\u0644\u0631\u0635\u064A\u062F: \u062E\u0637\u0629 \u0634\u0647\u0631\u064A\u0629 \u0628\u0623\u0642\u0644 \u0627\u0633\u062A\u0647\u0644\u0627\u0643 \u0645\u0645\u0643\u0646",
        excerpt: "\u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0630\u0643\u064A \u0641\u0646\u064C\u0651 \u0644\u0627 \u0631\u0641\u0627\u0647\u064A\u0629. \u0646\u062C\u0645\u0639 \u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0627\u0633\u062A\u0647\u0644\u0627\u0643 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629\u060C \u0648\u062D\u064A\u0644 \u0627\u0644\u062A\u0648\u062C\u064A\u0647 \u0627\u0644\u062A\u064A \u062A\u062E\u0641\u0636 \u0627\u0644\u062A\u0643\u0644\u0641\u0629\u060C \u0648\u0643\u064A\u0641 \u062A\u062C\u0639\u0644 \u0643\u0644 \u062F\u0648\u0644\u0627\u0631 \u0645\u0646 \u0631\u0635\u064A\u062F\u0643 \u064A\u0639\u0645\u0644 \u0623\u0636\u0639\u0627\u0641 \u0645\u0627 \u064A\u0639\u0645\u0644\u0647 \u0627\u0644\u0622\u0646.",
        date: "\u0662\u0668 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0665 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0639\u0645\u0631"
      },
      {
        id: "4",
        title: "\u062C\u062F\u064A\u062F: \u0644\u0648\u062D\u0629 \u062A\u0630\u0627\u0643\u0631 \u0623\u0633\u0631\u0639 \u0628\u062B\u0644\u0627\u062B\u0629 \u0623\u0636\u0639\u0627\u0641",
        excerpt: "\u0623\u0639\u062F\u0646\u0627 \u0628\u0646\u0627\u0621 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u0630\u0627\u0643\u0631 \u0645\u0646 \u0627\u0644\u0635\u0641\u0631: \u0632\u0645\u0646 \u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u0623\u0642\u0644\u060C \u062A\u0646\u0638\u064A\u0645 \u0623\u0630\u0643\u0649 \u0644\u0644\u0623\u0632\u0631\u0627\u0631\u060C \u0648\u062A\u062D\u0643\u0645 \u0623\u062F\u0642 \u0641\u064A \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A. \u062C\u0648\u0644\u0629 \u0645\u0635\u0648\u0651\u0631\u0629 \u0641\u064A \u0643\u0644 \u0645\u0627 \u062A\u063A\u064A\u0651\u0631 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0625\u0635\u062F\u0627\u0631.",
        date: "\u0662\u0660 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0664 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0641\u0631\u064A\u0642 \u0627\u0644\u0645\u0646\u062A\u062C"
      },
      {
        id: "5",
        title: "\u0623\u0648\u0644 \u0663\u0660 \u062B\u0627\u0646\u064A\u0629: \u0647\u0646\u062F\u0633\u0629 \u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u062A\u0631\u062D\u064A\u0628 \u0627\u0644\u0645\u062B\u0627\u0644\u064A\u0629",
        excerpt: "\u0627\u0644\u0627\u0646\u0637\u0628\u0627\u0639 \u0627\u0644\u0623\u0648\u0644 \u0644\u0627 \u064A\u064F\u0639\u0648\u064E\u0651\u0636. \u0642\u0648\u0627\u0644\u0628 \u062C\u0627\u0647\u0632\u0629\u060C \u0623\u0645\u062B\u0644\u0629 \u0645\u0646 \u0645\u062C\u062A\u0645\u0639\u0627\u062A \u0645\u0632\u062F\u0647\u0631\u0629\u060C \u0648\u0627\u0644\u0623\u062E\u0637\u0627\u0621 \u0627\u0644\u0633\u0628\u0639\u0629 \u0627\u0644\u062A\u064A \u062A\u0637\u0631\u062F \u0627\u0644\u0639\u0636\u0648 \u0627\u0644\u062C\u062F\u064A\u062F \u0642\u0628\u0644 \u0623\u0646 \u064A\u062A\u0643\u0644\u0651\u0645.",
        date: "\u0661\u0662 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0667 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0633\u0627\u0631\u0629"
      },
      {
        id: "6",
        title: "\u0645\u0646 \u0627\u0644\u0646\u0634\u0627\u0637 \u0625\u0644\u0649 \u0627\u0644\u0648\u0644\u0627\u0621: \u0646\u0638\u0627\u0645 \u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0628\u0639\u064A\u0646\u064D \u0630\u0643\u064A\u0629",
        excerpt: "\u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0644\u064A\u0633\u062A \u0623\u0631\u0642\u0627\u0645\u0627\u064B\u061B \u0625\u0646\u0647\u0627 \u0642\u0635\u0629 \u0639\u0636\u0648 \u062F\u0627\u062E\u0644 \u0645\u062C\u062A\u0645\u0639\u0643. \u0643\u064A\u0641 \u062A\u0636\u0628\u0637 \u0627\u0644\u0645\u0643\u0627\u0641\u0622\u062A \u0628\u062D\u064A\u062B \u064A\u0635\u0639\u062F \u0627\u0644\u0646\u0634\u0627\u0637 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B \u0648\u0627\u0644\u0648\u0644\u0627\u0621 \u064A\u062A\u062D\u0648\u0651\u0644 \u0625\u0644\u0649 \u0639\u0627\u062F\u0629 \u064A\u0648\u0645\u064A\u0629.",
        date: "\u0663 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0666 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0639\u0645\u0631"
      },
      {
        id: "7",
        title: "\u062E\u0644\u0641 \u0627\u0644\u0643\u0648\u0627\u0644\u064A\u0633: \u0643\u064A\u0641 \u062A\u062F\u0631\u0651\u0628\u0646\u0627 \u0627\u0644\u0648\u0643\u0644\u0627\u0621 \u0639\u0644\u0649 \u0633\u064A\u0631\u0641\u0631\u0643",
        excerpt: "\u0645\u0646 \u062E\u0627\u0645\u0627\u062A \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0625\u0644\u0649 \u062D\u062F\u0648\u062F \u0627\u0644\u0623\u0645\u0627\u0646: \u0631\u062D\u0644\u0629 \u0628\u0646\u0627\u0621 \u0648\u0643\u064A\u0644 \u062F\u0631\u0648\u0643\u0633 \u0627\u0644\u0630\u064A \u064A\u0641\u0647\u0645 \u0633\u064A\u0627\u0642 \u0645\u062C\u062A\u0645\u0639\u0643 \u062F\u0648\u0646 \u0623\u0646 \u064A\u0637\u0627\u0644\u0628\u0647 \u0628\u062E\u0628\u0631\u0629 \u062A\u0642\u0646\u064A\u0629.",
        date: "\u0662\u0665 \u0634\u0639\u0628\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0669 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0641\u0631\u064A\u0642 \u062F\u0631\u0648\u0643\u0633"
      }
    ];
    EMPTY_FILE = { blogPosts: DEFAULT_POSTS, docArticles: [] };
    SITE_CONTENT_NS = "site_content";
    SITE_CONTENT_KEY = "global";
    memoryCache = null;
    writeQueue = Promise.resolve();
    SiteContentService = class {
      // ── Blog ────────────────────────────────────────────────────────────────
      async listBlogPosts() {
        const store = await readStore_();
        return store.blogPosts;
      }
      async addBlogPost(data) {
        const store = await readStore_();
        const maxId = store.blogPosts.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
        let slug = data.slug ? slugifySlug(data.slug) : slugifySlug(data.title);
        if (store.blogPosts.some((p) => p.slug === slug)) slug = `${slug}-${maxId + 1}`;
        const post = {
          id: String(maxId + 1),
          title: String(data.title),
          excerpt: String(data.excerpt ?? ""),
          date: String(data.date ?? (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
          read: String(data.read ?? "\u0665 \u062F\u0642\u0627\u0626\u0642"),
          author: String(data.author ?? "\u0641\u0631\u064A\u0642 \u062F\u0631\u0648\u0643\u0633"),
          featured: data.featured === true,
          ...data.image ? { image: String(data.image) } : {},
          ...slug ? { slug } : {},
          ...data.content ? { content: String(data.content) } : {},
          ...data.background ? { background: String(data.background) } : {}
        };
        store.blogPosts.unshift(post);
        await queuedWrite(store);
        return post;
      }
      async updateBlogPost(id, updates) {
        const store = await readStore_();
        const idx = store.blogPosts.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error(`Blog post not found: ${id}`);
        const allowed = ["title", "excerpt", "date", "read", "author", "featured", "image", "slug", "content", "background"];
        for (const k of allowed) {
          if (updates[k] !== void 0) {
            store.blogPosts[idx][k] = updates[k];
          }
        }
        if (updates.slug !== void 0) {
          const nextSlug = slugifySlug(String(updates.slug));
          if (nextSlug) store.blogPosts[idx].slug = nextSlug;
        }
        await queuedWrite(store);
        return store.blogPosts[idx];
      }
      /** Find one post by slug first, then by numeric id. */
      async getBlogPost(key) {
        const k = String(key ?? "").trim();
        if (!k) return void 0;
        const store = await readStore_();
        return store.blogPosts.find((p) => p.slug === k) ?? store.blogPosts.find((p) => p.id === k);
      }
      async deleteBlogPost(id) {
        const store = await readStore_();
        const before = store.blogPosts.length;
        store.blogPosts = store.blogPosts.filter((p) => p.id !== id);
        if (store.blogPosts.length === before) throw new Error(`Blog post not found: ${id}`);
        await queuedWrite(store);
        return { success: true };
      }
      // ── Docs articles ───────────────────────────────────────────────────────
      async listDocArticles() {
        const store = await readStore_();
        return store.docArticles;
      }
      slugify(input) {
        const base = input.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 48);
        return base || `article-${Date.now()}`;
      }
      async addDocArticle(data) {
        const store = await readStore_();
        let slug = data.slug ? this.slugify(data.slug) : this.slugify(data.title);
        if (store.docArticles.some((a) => a.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
        const font = data.fontSize && ["sm", "lg", "xl"].includes(String(data.fontSize)) ? String(data.fontSize) : void 0;
        const article = {
          slug,
          title: String(data.title),
          content: String(data.content ?? ""),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          ...data.image ? { image: String(data.image) } : {},
          ...font ? { fontSize: font } : {}
        };
        store.docArticles.unshift(article);
        await queuedWrite(store);
        return article;
      }
      async updateDocArticle(slug, updates) {
        const store = await readStore_();
        const idx = store.docArticles.findIndex((a) => a.slug === slug);
        if (idx === -1) throw new Error(`Doc article not found: ${slug}`);
        if (updates.title !== void 0) store.docArticles[idx].title = String(updates.title);
        if (updates.content !== void 0) store.docArticles[idx].content = String(updates.content);
        if (updates.image !== void 0) store.docArticles[idx].image = String(updates.image);
        if (updates.fontSize !== void 0) {
          const fs2 = String(updates.fontSize);
          if (["sm", "md", "lg", "xl"].includes(fs2)) {
            if (fs2 === "md") delete store.docArticles[idx].fontSize;
            else store.docArticles[idx].fontSize = fs2;
          }
        }
        store.docArticles[idx].updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await queuedWrite(store);
        return store.docArticles[idx];
      }
      async deleteDocArticle(slug) {
        const store = await readStore_();
        const before = store.docArticles.length;
        store.docArticles = store.docArticles.filter((a) => a.slug !== slug);
        if (store.docArticles.length === before) throw new Error(`Doc article not found: ${slug}`);
        await queuedWrite(store);
        return { success: true };
      }
    };
    siteContentService = new SiteContentService();
  }
});

// server/seo/llms.ts
async function loadContent() {
  const { siteContentService: siteContentService2 } = await Promise.resolve().then(() => (init_site_content_service(), site_content_service_exports));
  const [posts, docs] = await Promise.all([
    siteContentService2.listBlogPosts(),
    siteContentService2.listDocArticles()
  ]);
  return { posts, docs };
}
function robotsTxt() {
  const lines = [];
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
async function sitemapXml() {
  const { posts, docs } = await loadContent();
  const base = siteUrl();
  const urls = [
    { loc: "/" },
    { loc: "/pricing" },
    { loc: "/blog" },
    { loc: "/docs" }
  ];
  for (const p of posts) {
    urls.push({ loc: `/blog/${encodeURIComponent(p.slug || p.id)}` });
  }
  for (const d of docs) {
    urls.push({
      loc: `/docs/${encodeURIComponent(d.slug)}`,
      ...d.updatedAt ? { lastmod: new Date(d.updatedAt).toISOString().slice(0, 10) } : {}
    });
  }
  const body = urls.map(
    (u) => `  <url>
    <loc>${escapeXml(base + u.loc)}</loc>${u.lastmod ? `
    <lastmod>${u.lastmod}</lastmod>` : ""}
  </url>`
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}
async function llmsTxt() {
  const { posts, docs } = await loadContent();
  const base = siteUrl();
  const lines = [];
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
async function llmsFullTxt() {
  const { posts, docs } = await loadContent();
  const base = siteUrl();
  const out = [];
  out.push("# Drox", "");
  out.push(
    `> Drox is an AI agent for Discord servers: server management (welcome, tickets, auto-roles, levels, temp voice, giveaways), protection (anti-raid, anti-spam, anti-nuke, rollback), on-server AI features with server memory, feed integrations and music. Official site: ${base}`,
    ""
  );
  out.push("## Product overview (EN)", "");
  out.push(`${HOME_EN.heading}. ${HOME_EN.tagline}`);
  out.push(HOME_EN.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), "");
  out.push("## \u0646\u0638\u0631\u0629 \u0639\u0627\u0645\u0629 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u062A\u062C (AR)", "");
  out.push(`${HOME_AR.heading}. ${HOME_AR.tagline}`);
  out.push(HOME_AR.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), "");
  out.push("## Pricing (EN)", "");
  out.push(PRICING_EN.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), "");
  out.push("## \u0627\u0644\u0623\u0633\u0639\u0627\u0631 (AR)", "");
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
function registerSeoRoutes(app) {
  app.get("/robots.txt", (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.type("text/plain").send(robotsTxt());
  });
  app.get("/sitemap.xml", async (_req, res) => {
    try {
      const xml = await sitemapXml();
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.type("application/xml").send(xml);
    } catch (err) {
      console.error("[seo] sitemap failed:", err);
      res.status(500).type("text/plain").send("sitemap error");
    }
  });
  app.get("/llms.txt", async (_req, res) => {
    try {
      const txt = await llmsTxt();
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.type("text/plain; charset=utf-8").send(txt);
    } catch (err) {
      console.error("[seo] llms.txt failed:", err);
      res.status(500).type("text/plain").send("llms.txt error");
    }
  });
  app.get("/llms-full.txt", async (_req, res) => {
    try {
      const txt = await llmsFullTxt();
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.type("text/plain; charset=utf-8").send(txt);
    } catch (err) {
      console.error("[seo] llms-full.txt failed:", err);
      res.status(500).type("text/plain").send("llms-full.txt error");
    }
  });
  app.get("/:key.txt", (req, res) => {
    const key = process.env.INDEXNOW_KEY;
    if (!key || req.params.key !== key) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    res.type("text/plain").send(key);
  });
}
var AI_BOTS, SEARCH_BOTS;
var init_llms = __esm({
  "server/seo/llms.ts"() {
    init_html();
    init_seo_content();
    AI_BOTS = [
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
      "Meta-ExternalAgent"
    ];
    SEARCH_BOTS = ["Googlebot", "Bingbot", "DuckDuckBot", "YandexBot", "Applebot"];
  }
});

// server/seo/faq-data.ts
var FAQ_PAIRS;
var init_faq_data = __esm({
  "server/seo/faq-data.ts"() {
    FAQ_PAIRS = [
      {
        "q": "\u0645\u0627\u0630\u0627 \u064A\u062D\u062F\u062B \u0644\u0631\u0635\u064A\u062F\u064A \u0639\u0646\u062F \u0627\u0646\u062A\u0647\u0627\u0621 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643\u061F",
        "a": "\u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u0634\u062D\u0648\u0646 \u0639\u0628\u0631 Top-Up \u064A\u0628\u0642\u0649 \u0645\u0644\u0643\u0643 \u0648\u0644\u0627 \u064A\u064F\u0645\u0633 \u0623\u0628\u062F\u0627\u064B. \u0623\u0645\u0627 \u0631\u0635\u064A\u062F \u0627\u0644\u0645\u0646\u062D\u0629 \u0627\u0644\u0634\u0647\u0631\u064A\u0629 \u0645\u0646 \u0627\u0644\u0628\u0627\u0642\u0629 \u0641\u064A\u064F\u0648\u0642\u0641 \u0645\u0646\u062D\u0647 \u0627\u0644\u062C\u062F\u064A\u062F \u0628\u0639\u062F \u0627\u0644\u0627\u0646\u062A\u0647\u0627\u0621 \u0648\u064A\u0639\u0648\u062F \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0644\u0631\u0635\u064A\u062F Free \u0627\u0644\u0645\u062C\u0627\u0646\u064A \u2014 \u0644\u0646 \u064A\u062E\u0633\u0631 \u0645\u0627 \u062F\u0641\u0639\u062A\u0647 \u062B\u0645\u0646\u0647 \u0641\u0639\u0644\u0627\u064B."
      },
      {
        "q": "\u0647\u0644 \u064A\u062A\u0631\u0627\u0643\u0645 \u0627\u0644\u0631\u0635\u064A\u062F \u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0644\u0644\u0634\u0647\u0631 \u0627\u0644\u0642\u0627\u062F\u0645\u061F",
        "a": "\u0645\u0646\u062D\u0629 \u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0634\u0647\u0631\u064A\u0629 \u062A\u064F\u0645\u0646\u062D \u0643\u0627\u0645\u0644\u0629 \u0639\u0646\u062F \u0643\u0644 \u062A\u062C\u062F\u064A\u062F \u0648\u062A\u0633\u062A\u0628\u062F\u0644 \u062F\u0648\u0631\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0633\u0627\u0628\u0642\u0629\u060C \u0628\u064A\u0646\u0645\u0627 \u0623\u064A \u0631\u0635\u064A\u062F \u0627\u0634\u062A\u0631\u064A\u062A\u0647 \u0628\u0627\u0644\u0634\u062D\u0646 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u064A\u0628\u0642\u0649 \u062F\u0627\u0626\u0645\u0627\u064B. \u0627\u0644\u0646\u0638\u0627\u0645 \u0644\u0627 \u064A\u062D\u0631\u0642 \u0623\u0628\u062F\u0627\u064B \u0631\u0635\u064A\u062F\u0627\u064B \u062F\u0641\u0639\u062A\u064E \u062B\u0645\u0646\u0647 \u0646\u0642\u062F\u0627\u064B."
      },
      {
        "q": "\u0643\u064A\u0641 \u0623\u0639\u0631\u0641 \u0633\u0628\u0628 \u0643\u0644 \u062E\u0635\u0645\u061F",
        "a": "\u0635\u0641\u062D\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u062A\u0633\u062C\u0644 \u0643\u0644 \u0639\u0645\u0644\u064A\u0629 \u0628\u0627\u0644\u0646\u0648\u0639 \u0648\u0627\u0644\u0645\u0648\u062F\u0627\u0644 \u0648\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0648\u0627\u0644\u0631\u0635\u064A\u062F \u0642\u0628\u0644 \u0648\u0628\u0639\u062F \u2014 \u0644\u0627 \u064A\u0648\u062C\u062F \u062E\u0635\u0645 \u0648\u0627\u062D\u062F \u0628\u0644\u0627 \u0633\u0637\u0631 \u064A\u0634\u0631\u062D\u0647. \u0627\u0644\u0634\u0641\u0627\u0641\u064A\u0629 \u0627\u0644\u0643\u0627\u0645\u0644\u0629 \u0645\u0628\u062F\u0623 \u062A\u0635\u0645\u064A\u0645 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629."
      },
      {
        "q": "\u0645\u0627 \u0627\u0644\u0641\u0631\u0642 \u0628\u064A\u0646 \u0643\u0648\u062F \u0627\u0644\u062E\u0635\u0645 \u0648\u0643\u0648\u062F \u0627\u0644\u0631\u0635\u064A\u062F\u061F",
        "a": "\u0643\u0648\u062F \u0627\u0644\u062E\u0635\u0645 \u064A\u064F\u0633\u062A\u062E\u062F\u0645 \u0641\u064A \u0635\u0641\u062D\u0629 \u0627\u0644\u062F\u0641\u0639 \u0648\u064A\u062E\u0641\u0636 \u0633\u0639\u0631 \u0627\u0644\u0634\u0631\u0627\u0621 \u0641\u0642\u0637. \u0643\u0648\u062F \u0627\u0644\u0631\u0635\u064A\u062F \u064A\u064F\u0633\u062A\u0628\u062F\u0644 \u0645\u0646 \u0635\u0641\u062D\u0629 \u0627\u0644\u0639\u0636\u0648\u064A\u0629 \u0648\u064A\u0636\u064A\u0641 \u0631\u0635\u064A\u062F \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A \u062C\u062F\u064A\u062F\u0627\u064B \u0644\u0633\u064A\u0631\u0641\u0631\u0643 \u062F\u0648\u0646 \u062A\u063A\u064A\u064A\u0631 \u0628\u0627\u0642\u062A\u0643."
      },
      {
        "q": "\u0647\u0644 \u062A\u0633\u062A\u0647\u0644\u0643 \u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u062A\u0630\u0627\u0643\u0631 \u0648\u0627\u0644\u062D\u0645\u0627\u064A\u0629 \u0648\u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0631\u0635\u064A\u062F\u0627\u064B\u061F",
        "a": "\u0644\u0627 \u2014 \u0631\u0635\u064A\u062F \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u064A\u064F\u0633\u062A\u0647\u0644\u0643 \u0641\u0642\u0637 \u0645\u0646 \u0639\u0645\u0644\u064A\u0627\u062A \u0627\u0644\u0630\u0643\u0627\u0621: \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629\u060C \u0627\u0644\u0635\u0648\u0631\u060C \u0627\u0644\u0635\u0648\u062A\u060C \u0648\u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0627\u0644\u0648\u0643\u064A\u0644. \u0643\u0644 \u0628\u0642\u064A\u0629 \u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u062A\u0639\u0645\u0644 \u0645\u062C\u0627\u0646\u0627\u064B \u062D\u062A\u0649 \u0644\u0648 \u0648\u0635\u0644 \u0631\u0635\u064A\u062F\u0643 \u0644\u0644\u0635\u0641\u0631."
      },
      {
        "q": "\u0647\u0644 \u064A\u0639\u0645\u0644 \u0627\u0644\u0628\u0648\u062A \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629\u061F",
        "a": "\u0646\u0639\u0645\u060C \u0628\u0627\u0644\u0643\u0627\u0645\u0644. \u0627\u0644\u0648\u0627\u062C\u0647\u0629\u060C \u0627\u0644\u0631\u062F\u0648\u062F\u060C \u0627\u0644\u062A\u0631\u062D\u064A\u0628\u060C \u0627\u0644\u062A\u0630\u0627\u0643\u0631 \u2014 \u0643\u0644 \u0634\u064A\u0621 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0623\u0648\u0644\u0627\u064B\u060C \u0648\u064A\u0645\u0643\u0646 \u062A\u063A\u064A\u064A\u0631 \u0644\u063A\u0629 \u0627\u0644\u0628\u0648\u062A \u0645\u0646 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0641\u064A \u0623\u064A \u0648\u0642\u062A."
      },
      {
        "q": "\u0647\u0644 \u064A\u0645\u0643\u0646 \u0644\u0644\u0628\u0648\u062A \u0623\u0646 \u064A\u0637\u0631\u062F \u0623\u0648 \u064A\u062D\u0638\u0631\u061F",
        "a": "\u0646\u0639\u0645 \u0639\u0628\u0631 \u0627\u0644\u0648\u0643\u064A\u0644 \u0627\u0644\u0630\u0643\u064A \u0623\u0648 \u0627\u0644\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A\u0629 \u062D\u0633\u0628 \u0625\u0639\u062F\u0627\u062F\u0627\u062A\u0643. \u0643\u0644 \u0625\u062C\u0631\u0627\u0621 \u064A\u064F\u0633\u062C\u0644 \u0641\u064A \u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0628\u0627\u0633\u0645 \u0627\u0644\u0645\u0646\u0641\u0630 \u2014 \u0628\u0634\u0631\u064A\u0627\u064B \u0643\u0627\u0646 \u0623\u0648 \u0646\u0638\u0627\u0645\u0627\u064B \u0622\u0644\u064A\u0627\u064B."
      },
      {
        "q": "\u0643\u0645 \u0639\u062F\u062F \u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0627\u0644\u0630\u064A \u064A\u062F\u0639\u0645\u0647 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0627\u0644\u0648\u0627\u062D\u062F\u061F",
        "a": "\u0644\u0627 \u064A\u0648\u062C\u062F \u062D\u062F \u0645\u0646 Drox \u2014 \u062A\u062F\u0639\u0645 \u0627\u0644\u0628\u0646\u064A\u0629 \u0633\u064A\u0631\u0641\u0631\u0627\u062A \u0628\u0639\u0634\u0631\u0627\u062A \u0627\u0644\u0622\u0644\u0627\u0641 \u0645\u0646 \u0627\u0644\u0623\u0639\u0636\u0627\u0621. \u0627\u0644\u062D\u062F \u0627\u0644\u0648\u062D\u064A\u062F \u0647\u0648 \u062D\u062F\u0648\u062F Discord \u0646\u0641\u0633\u0647\u0627."
      },
      {
        "q": "\u0648\u0635\u0644\u062A \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0644\u0648\u062D\u0627\u062A \u0627\u0644\u062A\u0630\u0627\u0643\u0631 \u2014 \u0645\u0627\u0630\u0627 \u0623\u0641\u0639\u0644\u061F",
        "a": "\u0644\u062F\u064A\u0643 \u062B\u0644\u0627\u062B \u062E\u064A\u0627\u0631\u0627\u062A: \u0627\u0644\u062A\u0631\u0642\u064A\u0629 \u0644\u0628\u0627\u0642\u0629 \u0623\u0639\u0644\u0649 (\u062B\u0644\u0627\u062B \u0644\u0648\u062D\u0627\u062A \u0641\u064A PRO\u060C \u0628\u0644\u0627 \u062D\u062F\u0648\u062F \u0641\u064A MAX)\u060C \u0623\u0648 \u062D\u0630\u0641 \u0644\u0648\u062D\u0629 \u0642\u0627\u0626\u0645\u0629 \u0644\u062A\u062D\u0631\u0631 \u0645\u0643\u0627\u0646\u0627\u064B\u060C \u0623\u0648 \u062F\u0645\u062C \u0623\u063A\u0631\u0627\u0636 \u0627\u0644\u0644\u0648\u062D\u0627\u062A \u0641\u064A \u0644\u0648\u062D\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0642\u0648\u0627\u0626\u0645 \u0645\u0646\u0633\u062F\u0644\u0629 \u0644\u0644\u0641\u0626\u0627\u062A."
      },
      {
        "q": "\u0644\u0645\u0627\u0630\u0627 \u0628\u0639\u0636 \u0627\u0644\u0645\u0648\u062F\u0627\u0644\u0627\u062A \u0645\u0639\u0637\u0644\u0629 \u0644\u0627 \u064A\u0645\u0643\u0646\u0646\u064A \u0627\u062E\u062A\u064A\u0627\u0631\u0647\u0627\u061F",
        "a": "\u0627\u0644\u0645\u0648\u062F\u0627\u0644\u0627\u062A \u0641\u0648\u0642 \u0645\u0633\u062A\u0648\u0649 \u0628\u0627\u0642\u062A\u0643 \u062A\u0638\u0647\u0631 \u0645\u0639\u0637\u0644\u0629 \u0628\u0639\u0644\u0627\u0645\u0629 \u0642\u0641\u0644 \u2014 \u0645\u0641\u0631\u0648\u0636\u0629 \u0645\u0646 \u0627\u0644\u062E\u0627\u062F\u0645 \u0648\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u0641\u0639\u064A\u0644\u0647\u0627 \u0628\u0623\u064A \u0637\u0631\u064A\u0642\u0629. \u0627\u0644\u062A\u0631\u0642\u064A\u0629 \u062A\u0641\u062A\u062D\u0647\u0627 \u0641\u0648\u0631\u0627\u064B \u062F\u0648\u0646 \u0625\u0639\u0627\u062F\u0629 \u0625\u0639\u062F\u0627\u062F."
      },
      {
        "q": "\u0647\u0644 \u062A\u064F\u062D\u0630\u0641 \u0644\u0648\u062D\u0627\u062A\u064A \u0639\u0646\u062F \u0627\u0644\u0631\u062C\u0648\u0639 \u0644\u0628\u0627\u0642\u0629 \u0623\u0642\u0644\u061F",
        "a": "\u0644\u0627 \u2014 \u0644\u0648\u062D\u0627\u062A\u0643 \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u062A\u0628\u0642\u0649 \u0648\u062A\u0639\u0645\u0644. \u0641\u0642\u0637 \u0644\u0627 \u062A\u0633\u062A\u0637\u064A\u0639 \u0625\u0646\u0634\u0627\u0621 \u0644\u0648\u062D\u0627\u062A \u062C\u062F\u064A\u062F\u0629 \u0641\u0648\u0642 \u062D\u062F \u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u062D\u062A\u0649 \u062A\u062D\u0630\u0641 \u0623\u0648 \u062A\u0631\u062A\u0642\u064A."
      },
      {
        "q": "\u0643\u0645 \u0645\u0631\u0629 \u0623\u062D\u0635\u0644 \u0639\u0644\u0649 \u0627\u0644\u062A\u062C\u0631\u0628\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629\u061F",
        "a": "\u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u0644\u0643\u0644 \u0633\u064A\u0631\u0641\u0631 \u2014 3 \u0623\u064A\u0627\u0645 \u0628\u0631\u0635\u064A\u062F $5. \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0627\u0644\u062C\u062F\u064A\u062F \u064A\u0645\u0646\u062D\u0643 \u062A\u062C\u0631\u0628\u0629 \u062C\u062F\u064A\u062F\u0629\u060C \u0644\u0643\u0646 \u0646\u0641\u0633 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0644\u0627 \u064A\u0633\u062A\u0639\u064A\u062F\u0647\u0627 \u0623\u0628\u062F\u0627\u064B \u062D\u062A\u0649 \u0644\u0648 \u063A\u064A\u0651\u0631\u062A \u0627\u0644\u0645\u0627\u0644\u0643."
      },
      {
        "q": "\u0627\u0644\u0628\u0648\u062A \u0644\u0627 \u064A\u0631\u062F \u0641\u064A \u0642\u0646\u0627\u0629 \u0645\u0639\u064A\u0646\u0629\u061F",
        "a": "\u062A\u0623\u0643\u062F \u0645\u0646 \u062B\u0644\u0627\u062B\u0629: \u0635\u0644\u0627\u062D\u064A\u0629 \u0642\u0631\u0627\u0621\u0629 \u0648\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u0644\u0644\u0628\u0648\u062A \u0641\u064A \u062A\u0644\u0643 \u0627\u0644\u0642\u0646\u0627\u0629\u060C \u0623\u0646 \u0627\u0644\u0631\u0635\u064A\u062F \u063A\u064A\u0631 \u0645\u0646\u062A\u0647\u064D\u060C \u0648\u0623\u0646 \u0627\u0644\u0642\u0646\u0627\u0629 \u0644\u064A\u0633\u062A \u0645\u0633\u062A\u062B\u0646\u0627\u0629 \u0645\u0646 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A. \u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u062A\u0643\u0634\u0641 \u0639\u0627\u062F\u0629 \u0627\u0644\u0633\u0628\u0628 \u0641\u0648\u0631\u0627\u064B."
      },
      {
        "q": "\u0633\u064A\u0631\u0641\u0631\u064A \u0644\u0627 \u064A\u0638\u0647\u0631 \u0641\u064A \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645\u061F",
        "a": "\u062A\u0623\u0643\u062F \u0623\u0646\u0643 \u062A\u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u0628\u062D\u0633\u0627\u0628 Discord \u0646\u0641\u0633\u0647 \u0635\u0627\u062D\u0628 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A\u060C \u0648\u0623\u0646 \u0627\u0644\u0628\u0648\u062A \u0645\u0648\u062C\u0648\u062F \u0641\u0639\u0644\u0627\u064B \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631\u060C \u062B\u0645 \u062D\u062F\u0651\u062B \u0627\u0644\u0635\u0641\u062D\u0629. \u0645\u0632\u0627\u0645\u0646\u0629 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0627\u0644\u062C\u062F\u064A\u062F \u0642\u062F \u062A\u0623\u062E\u0630 \u062F\u0642\u064A\u0642\u0629 \u0628\u0639\u062F \u0627\u0644\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0623\u0648\u0644\u0649."
      },
      {
        "q": "\u0645\u0646\u062D \u0627\u0644\u0631\u062A\u0628 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A\u0629 \u064A\u0641\u0634\u0644\u061F",
        "a": "\u0627\u0644\u0633\u0628\u0628 \u0634\u0628\u0647 \u062F\u0627\u0626\u0645\u0627\u064B: \u0631\u062A\u0628\u0629 \u0627\u0644\u0628\u0648\u062A \u0623\u0642\u0644 \u0645\u0646 \u0627\u0644\u0631\u062A\u0628\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0645\u0646\u062D\u0647\u0627 \u0641\u064A \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0631\u062A\u0628. \u0627\u0633\u062D\u0628 \u0631\u062A\u0628\u0629 Drox \u0644\u0623\u0639\u0644\u0649 \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u0645\u0646 \u0625\u0639\u062F\u0627\u062F\u0627\u062A Discord \u0648\u0633\u062A\u0639\u0645\u0644 \u0627\u0644\u0645\u0646\u062D \u0641\u0648\u0631\u0627\u064B."
      },
      {
        "q": "\u0623\u064A\u0646 \u0623\u0628\u0644\u0651\u063A \u0639\u0646 \u0645\u0634\u0643\u0644\u0629 \u0623\u0648 \u0623\u0637\u0644\u0628 \u0645\u064A\u0632\u0629\u061F",
        "a": "\u0633\u064A\u0631\u0641\u0631 \u0627\u0644\u062F\u0639\u0645 \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0640 Drox \u0647\u0648 \u0627\u0644\u0642\u0646\u0627\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u2014 \u0641\u0631\u064A\u0642\u0646\u0627 \u064A\u062A\u0627\u0628\u0639 \u0627\u0644\u0628\u0644\u0627\u063A\u0627\u062A \u064A\u0648\u0645\u064A\u0627\u064B\u060C \u0648\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u064A\u0632\u0627\u062A \u0645\u0646 \u0627\u0644\u0645\u062C\u062A\u0645\u0639 \u0647\u064A \u0645\u0635\u062F\u0631 \u0645\u0639\u0638\u0645 \u0627\u0644\u062A\u062D\u062F\u064A\u062B\u0627\u062A \u0627\u0644\u062C\u062F\u064A\u062F\u0629."
      }
    ];
  }
});

// server/seo/bot-render.ts
function isBotRequest(req) {
  const ua = String(req.headers["user-agent"] ?? "").toLowerCase();
  if (!ua) return false;
  return CRAWLER_TOKENS.some((t) => ua.includes(t));
}
function wantsHtml(req) {
  const accept = String(req.headers.accept ?? "");
  if (!accept.includes("text/html")) return false;
  if (STATIC_EXT.test(req.path)) return false;
  return true;
}
function isAllowedPath(pathname) {
  return ALLOWED_PATHS.some((re) => re.test(pathname));
}
function orgLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Drox",
    url: siteUrl(),
    logo: `${siteUrl()}/drox.png`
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
    description: "AI-powered Discord bot for server management, moderation, protection and on-server AI features.",
    featureList: FEATURE_LIST,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "Drox" }
  };
}
function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Drox",
    url: siteUrl()
  };
}
function breadcrumbLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: it.name,
      item: it.url
    }))
  };
}
function faqLd() {
  if (FAQ_PAIRS.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_PAIRS.map((p) => ({
      "@type": "Question",
      name: p.q,
      acceptedAnswer: { "@type": "Answer", text: p.a }
    }))
  };
}
function renderHome(res, lang) {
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
${p.bodyHtml}`
  });
  res.status(200).type("html").send(html);
}
function renderPricing(res, lang) {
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
${p.bodyHtml}`
  });
  res.status(200).type("html").send(html);
}
async function renderBlogList(res, lang) {
  const { siteContentService: siteContentService2 } = await Promise.resolve().then(() => (init_site_content_service(), site_content_service_exports));
  const posts = await siteContentService2.listBlogPosts();
  const copy = lang === "ar" ? BLOG_LIST_AR : BLOG_LIST_EN;
  const items = posts.map((post) => {
    const slug = post.slug || post.id;
    const excerpt = post.excerpt ? `<br /><small>${escapeHtml(post.excerpt)}</small>` : "";
    return `    <li><a href="${siteUrl()}/blog/${encodeURIComponent(slug)}">${escapeHtml(post.title)}</a>${excerpt}</li>`;
  }).join("\n");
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
${items || "    <li>\u2014</li>"}
      </ul>`
  });
  res.status(200).type("html").send(html);
}
async function renderBlogPost(res, slug) {
  const { siteContentService: siteContentService2 } = await Promise.resolve().then(() => (init_site_content_service(), site_content_service_exports));
  const post = await siteContentService2.getBlogPost(decodeURIComponent(slug));
  if (!post) {
    res.status(404).type("text").send("Not found");
    return;
  }
  const lang = /[\u0600-\u06FF]/.test(post.title) ? "ar" : "en";
  const canonical = `${siteUrl()}/blog/${encodeURIComponent(post.slug || post.id)}`;
  const iso = extractIsoDate(post.date);
  const blogLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    mainEntityOfPage: canonical,
    author: { "@type": "Organization", name: post.author || "Drox" },
    image: post.image ? new URL(post.image, siteUrl()).toString() : `${siteUrl()}/drox-perview.png`,
    ...iso ? { datePublished: iso, dateModified: iso } : {}
  };
  const html = pageShell({
    lang,
    title: `${post.title} \u2014 Drox`,
    description: post.excerpt || post.title,
    canonical,
    ogType: "article",
    jsonLd: [orgLd(), blogLd, breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Blog", url: `${siteUrl()}/blog` }, { name: post.title, url: canonical }])],
    bodyHtml: `
      <h1>${escapeHtml(post.title)}</h1>
      <p class="meta">${escapeHtml([post.author, post.date, post.read].filter(Boolean).join(" \xB7 "))}</p>
${markdownLiteToHtml(post.content || post.excerpt || "")}`
  });
  res.status(200).type("html").send(html);
}
async function renderDocsList(res, lang) {
  const { siteContentService: siteContentService2 } = await Promise.resolve().then(() => (init_site_content_service(), site_content_service_exports));
  const articles = await siteContentService2.listDocArticles();
  const copy = lang === "ar" ? DOCS_LIST_AR : DOCS_LIST_EN;
  const items = articles.map(
    (a) => `    <li><a href="${siteUrl()}/docs/${encodeURIComponent(a.slug)}">${escapeHtml(a.title)}</a></li>`
  ).join("\n");
  const faq = faqLd();
  const faqHtml = FAQ_PAIRS.length ? `      <h2>${lang === "ar" ? "\u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0634\u0627\u0626\u0639\u0629" : "FAQ"}</h2>
` + FAQ_PAIRS.map((p) => `      <h3>${escapeHtml(p.q)}</h3>
      <p>${escapeHtml(p.a)}</p>`).join("\n") : "";
  const jsonLd = [orgLd(), websiteLd(), breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Docs", url: `${siteUrl()}/docs` }])];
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
      <p>${lang === "ar" ? "\u0627\u0644\u0623\u0642\u0633\u0627\u0645 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629 \u0645\u062A\u0627\u062D\u0629 \u062F\u0627\u062E\u0644 \u0627\u0644\u062A\u0637\u0628\u064A\u0642\u061B \u0648\u0641\u064A\u0645\u0627 \u064A\u0644\u064A \u0645\u0642\u0627\u0644\u0627\u062A \u0627\u0644\u062F\u0644\u064A\u0644 \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0629:" : "The full in-app guide covers every system; published docs articles are listed below:"}</p>
      <ul>
${items || "    <li>\u2014</li>"}
      </ul>
${faqHtml}`
  });
  res.status(200).type("html").send(html);
}
async function renderDocArticle(res, docId) {
  const { siteContentService: siteContentService2 } = await Promise.resolve().then(() => (init_site_content_service(), site_content_service_exports));
  const articles = await siteContentService2.listDocArticles();
  const article = articles.find((a) => a.slug === decodeURIComponent(docId));
  if (!article) {
    res.status(404).type("text").send("Not found");
    return;
  }
  const lang = /[\u0600-\u06FF]/.test(article.title) ? "ar" : "en";
  const canonical = `${siteUrl()}/docs/${encodeURIComponent(article.slug)}`;
  const techLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: article.title,
    mainEntityOfPage: canonical,
    author: { "@type": "Organization", name: "Drox" },
    image: article.image ? new URL(article.image, siteUrl()).toString() : `${siteUrl()}/drox-perview.png`,
    ...article.updatedAt ? { dateModified: article.updatedAt } : {}
  };
  const html = pageShell({
    lang,
    title: `${article.title} \u2014 Drox Docs`,
    description: article.title,
    canonical,
    ogType: "article",
    jsonLd: [orgLd(), techLd, breadcrumbLd([{ name: "Home", url: `${siteUrl()}/` }, { name: "Docs", url: `${siteUrl()}/docs` }, { name: article.title, url: canonical }])],
    bodyHtml: `
      <h1>${escapeHtml(article.title)}</h1>
      ${article.updatedAt ? `<p class="meta">${escapeHtml(new Date(article.updatedAt).toISOString().slice(0, 10))}</p>` : ""}
${markdownLiteToHtml(article.content || "")}`
  });
  res.status(200).type("html").send(html);
}
function botRenderMiddleware(req, res, next) {
  if (!wantsHtml(req)) {
    next();
    return;
  }
  const pathOnly = req.path;
  if (!isAllowedPath(pathOnly)) {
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
  const lang = pathOnly.startsWith("/blog") || pathOnly.startsWith("/docs") ? "ar" : "en";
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
      console.error("[bot-render] failed:", err);
      next();
    }
  })();
}
var CRAWLER_TOKENS, STATIC_EXT, ALLOWED_PATHS;
var init_bot_render = __esm({
  "server/seo/bot-render.ts"() {
    init_html();
    init_faq_data();
    init_seo_content();
    CRAWLER_TOKENS = [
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
      "skypeuripreview"
    ];
    STATIC_EXT = /\.(js|css|png|jpe?g|gif|svg|webp|avif|ico|txt|xml|json|webmanifest|map|woff2?|ttf|otf|mp4|webm|mp3|wav|ogg)$/i;
    ALLOWED_PATHS = [
      /^\/$/,
      /^\/home\/?$/,
      /^\/login\/?$/,
      /^\/pricing\/?$/,
      /^\/blog\/?$/,
      /^\/blog\/[^/]+\/?$/,
      /^\/docs\/?$/,
      /^\/docs\/[^/]+\/?$/
    ];
  }
});

// server/seo/seo-index.ts
var seo_index_exports = {};
__export(seo_index_exports, {
  registerSeo: () => registerSeo
});
function registerSeo(app) {
  registerSeoRoutes(app);
  app.use(botRenderMiddleware);
}
var init_seo_index = __esm({
  "server/seo/seo-index.ts"() {
    init_llms();
    init_bot_render();
  }
});

// scripts/seo-verify.ts
import express from "express";
import { createServer } from "node:http";
import path2 from "node:path";
import { fileURLToPath } from "node:url";
var repoRoot = path2.resolve(path2.dirname(fileURLToPath(import.meta.url)), "..");
process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.SITE_URL = process.env.SITE_URL || "https://droxbot.online";
process.env.SITE_CONTENT_DIR = path2.join(repoRoot, "server", "data");
async function main() {
  const { registerSeo: registerSeo2 } = await Promise.resolve().then(() => (init_seo_index(), seo_index_exports));
  const { siteContentService: siteContentService2 } = await Promise.resolve().then(() => (init_site_content_service(), site_content_service_exports));
  const app = express();
  registerSeo2(app);
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    res.status(200).type("html").send('<!DOCTYPE html><html><head><title>SPA</title></head><body><div id="root"></div></body></html>');
  });
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  const base = `http://127.0.0.1:${addr.port}`;
  const uaGooglebot = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  const uaGptBot = "GPTBot/1.0";
  const uaBrowser = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36";
  let failures = 0;
  function check(name, cond, extra) {
    console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond || !extra ? "" : ` :: ${extra}`}`);
    if (!cond) failures++;
  }
  async function fetchText(pathname, headers = {}) {
    const res = await fetch(base + pathname, { headers });
    const text2 = await res.text();
    return { status: res.status, text: text2, headers: res.headers };
  }
  const posts = await siteContentService2.listBlogPosts();
  const docs = await siteContentService2.listDocArticles();
  console.log(`content source: ${posts.length} blog post(s), ${docs.length} docs article(s)`);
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
  {
    const r = await fetchText("/llms-full.txt");
    check("llms-full.txt 200", r.status === 200);
    check("llms-full has documentation section", r.text.includes("## Documentation"));
    check("llms-full has blog section", r.text.includes("## Blog posts"));
    check("llms-full has features", r.text.includes("Anti-raid"));
    check("llms-full has product overview", r.text.includes("What is Drox?") || r.text.includes("\u0645\u0627 \u0647\u0648 \u062F\u0631\u0648\u0643\u0633"));
    const firstDoc = docs[0];
    if (firstDoc) {
      check("llms-full includes first doc content", r.text.includes(firstDoc.title));
    }
  }
  {
    const r = await fetchText("/", { "User-Agent": uaGooglebot, Accept: "text/html" });
    check("home(Googlebot) 200", r.status === 200);
    check("home has JSON-LD", r.text.includes("application/ld+json"));
    check("home has SoftwareApplication", r.text.includes("SoftwareApplication"));
    check("home has absolute og:image", r.text.includes(`property="og:image" content="${process.env.SITE_URL}/drox-perview.png"`));
    check("home has canonical", r.text.includes(`rel="canonical" href="${process.env.SITE_URL}/"`));
    check("home has real text content", r.text.includes("What is Drox?"));
    check("home no external <script src>", !/<script[^>]+src=/.test(r.text));
  }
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
  {
    const r = await fetchText("/docs", { "User-Agent": uaGooglebot, Accept: "text/html" });
    check("docs(GPTBot) 200", r.status === 200);
    check("docs has FAQPage JSON-LD", r.text.includes("FAQPage"));
    check("docs renders FAQ questions", r.text.includes("\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643") || r.text.includes("\u0627\u0644\u0628\u0627\u0642\u0629"));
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
  {
    const r = await fetchText("/dashboard", { "User-Agent": uaGooglebot, Accept: "text/html" });
    check("dashboard(bot) keeps noindex", r.headers.get("x-robots-tag")?.includes("noindex") === true, String(r.headers.get("x-robots-tag")));
  }
  {
    const r = await fetchText("/", { "User-Agent": uaBrowser, Accept: "text/html" });
    check("home(browser) is SPA", r.text.includes('id="root"') && !r.text.includes("application/ld+json"));
  }
  server.close();
  console.log(failures === 0 ? "\nALL SEO CHECKS PASSED" : `
${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
