/* Minimal, dependency-free rendering helpers for bot-facing HTML.
   Everything here must produce honest, static, script-free HTML:
   no external fonts, no JS, no third-party requests. */

export function siteUrl(): string {
  const raw =
    process.env.SITE_URL ||
    process.env.PUBLIC_SITE_URL ||
    "https://droxbot.online";
  return raw.replace(/\/+$/, "");
}

export function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeXml(s: string): string {
  return escapeHtml(s);
}

export function escapeJsonLd(s: string): string {
  return String(s ?? "")
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function inlineMd(s: string): string {
  let out = escapeHtml(s);
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text, url) => {
    const safeUrl = /^(https?:\/\/|\/)/i.test(String(url)) ? String(url) : "#";
    return `<a href="${escapeHtml(safeUrl)}">${text}</a>`;
  });
  return out;
}

function renderListBlock(lines: string[]): string {
  const items = lines.map((l) => `    <li>${inlineMd(l)}</li>`).join("\n");
  return `  <ul>\n${items}\n  </ul>`;
}

/**
 * Convert the project's markdown-lite (used by site-content) into plain,
 * semantic HTML. Supported syntax (subset of the client renderer):
 *  - "# / ## / ###" headings
 *  - paragraphs, **bold**, [text](url), ![alt](url)
 *  - "- " bullet lists, "1. " ordered lists
 *  - ":::svg ... :::" emitted as-is (content is trusted project content)
 *  - :::stats / :::chart <title> / :::callout <type> / :::cards / :::steps
 */
export function markdownLiteToHtml(md: string): string {
  const src = String(md ?? "");
  const out: string[] = [];
  const lines = src.split(/\r?\n/);

  let i = 0;
  let listBuf: string[] = [];
  let listOrdered = false;

  const flushList = () => {
    if (listBuf.length === 0) return;
    const tag = listOrdered ? "ol" : "ul";
    const items = listBuf.map((l) => `    <li>${inlineMd(l)}</li>`).join("\n");
    out.push(`  <${tag}>\n${items}\n  </${tag}>`);
    listBuf = [];
    listOrdered = false;
  };

  while (i < lines.length) {
    const line = lines[i];

    // Fenced custom blocks ::: ... :::
    const fence = line.match(/^:::([a-z]+)?(.*)$/i);
    if (fence) {
      flushList();
      const kind = (fence[1] || "").toLowerCase();
      const arg = (fence[2] || "").trim();
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      i++; // skip closing :::

      if (kind === "svg") {
        // Project-authored SVG block: emit verbatim (no escaping).
        out.push(`  <figure class="svg-block">\n    ${body.join("\n    ")}\n  </figure>`);
        continue;
      }
      if (kind === "stats") {
        const items = body
          .filter(Boolean)
          .map((l) => l.split("|").map((p) => p.trim()))
          .filter((p) => p.length >= 2)
          .map((p) => `    <li><strong>${escapeHtml(p[0])}</strong> ${escapeHtml(p.slice(1).join(" "))}</li>`)
          .join("\n");
        out.push(`  <ul class="stats">\n${items}\n  </ul>`);
        continue;
      }
      if (kind === "chart") {
        out.push(`  <h3>${escapeHtml(arg || "Chart")}</h3>`);
        const items = body
          .filter(Boolean)
          .map((l) => l.split("|").map((p) => p.trim()))
          .filter((p) => p.length >= 2)
          .map((p) => `    <li>${escapeHtml(p[0])}: ${escapeHtml(p[1])}</li>`)
          .join("\n");
        out.push(`  <ul class="chart">\n${items}\n  </ul>`);
        continue;
      }
      if (kind === "callout") {
        out.push(`  <blockquote class="callout callout-${escapeHtml(arg || "info")}">\n    ${inlineMd(body.join(" "))}\n  </blockquote>`);
        continue;
      }
      if (kind === "cards" || kind === "steps") {
        out.push(renderListBlock(body.filter(Boolean)));
        continue;
      }
      // Unknown block kind: emit text content safely.
      out.push(`  <p>${inlineMd(body.join(" "))}</p>`);
      continue;
    }

    // Images: ![alt](url)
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

    // Headings
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushList();
      const level = Math.min(h[1].length + 1, 5); // shift down: page h1 is the title
      out.push(`  <h${level}>${inlineMd(h[2])}</h${level}>`);
      i++;
      continue;
    }

    // Ordered list item
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ol) {
      if (listBuf.length > 0 && !listOrdered) flushList();
      listOrdered = true;
      listBuf.push(ol[1]);
      i++;
      continue;
    }

    // Bullet list item
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    if (ul) {
      if (listBuf.length > 0 && listOrdered) flushList();
      listOrdered = false;
      listBuf.push(ul[1]);
      i++;
      continue;
    }

    // Blank line
    if (!line.trim()) {
      flushList();
      i++;
      continue;
    }

    // Paragraph
    flushList();
    out.push(`  <p>${inlineMd(line.trim())}</p>`);
    i++;
  }
  flushList();
  return out.join("\n");
}

/** Strip markdown-lite down to readable plain text (for llms-full.txt). */
export function markdownLiteToText(md: string): string {
  const src = String(md ?? "");
  const lines = src.split(/\r?\n/);
  const out: string[] = [];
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
  return out
    .join("\n")
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, "$1 ($2)")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1 ($2)")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Pick the first ISO-ish date string embedded in a display date, if any. */
export function extractIsoDate(dateDisplay: string): string | undefined {
  const m = String(dateDisplay ?? "").match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : undefined;
}

const STYLE = `:root{color-scheme:light dark}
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

export function pageShell(opts: {
  lang: string;
  title: string;
  description: string;
  canonical: string;
  ogType: string;
  jsonLd: unknown[];
  bodyHtml: string;
  robots?: string;
}): string {
  const base = siteUrl();
  const ogImg = "https://upload.mthaiand123.workers.dev/Wos8G493Rb.png";
  const robotsContent = opts.robots ?? "index, follow";
  const ld = opts.jsonLd
    .map((obj) =>
      `    <script type="application/ld+json">\n      ${escapeJsonLd(JSON.stringify(obj, null, 2))}\n    </script>`
    )
    .join("\n");

  const isAr = opts.lang === "ar";
  const navLabels = isAr
    ? { home: "الرئيسية", pricing: "الأسعار", blog: "المدونة", docs: "الدليل" }
    : { home: "Home", pricing: "Pricing", blog: "Blog", docs: "Docs" };
  return `<!DOCTYPE html>
<html lang="${escapeHtml(opts.lang)}" dir="${opts.lang === "ar" ? "rtl" : "ltr"}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="${escapeHtml(robotsContent)}" />
${robotsContent !== "index, follow" ? "    <meta name=\"robots\" content=\"" + escapeHtml(robotsContent) + "\" />\n" : ""}    <title>${escapeHtml(opts.title)}</title>
    <meta name="description" content="${escapeHtml(opts.description)}" />
    <link rel="canonical" href="${escapeHtml(opts.canonical)}" />
    <meta property="og:site_name" content="Drox" />
    <meta property="og:title" content="${escapeHtml(opts.title)}" />
    <meta property="og:description" content="${escapeHtml(opts.description)}" />
    <meta property="og:type" content="${escapeHtml(opts.ogType)}" />
    <meta property="og:url" content="${escapeHtml(opts.canonical)}" />
    <meta property="og:image" content="${escapeHtml(ogImg)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(ogImg)}" />
    <meta property="og:image:width" content="1731" />
    <meta property="og:image:height" content="909" />
    <meta property="og:image:alt" content="Drox — AI agent for Discord server management" />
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
    <footer>Drox — AI agent for Discord server management &amp; protection · <a href="${base}/llms.txt">llms.txt</a> · <a href="${base}/sitemap.xml">Sitemap</a></footer>
  </body>
</html>`;
}
