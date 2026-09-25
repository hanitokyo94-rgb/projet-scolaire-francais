import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const srcPath = join(here, "..", "client", "src", "pages", "Docs", "sections", "FaqLegal.tsx");
const src = readFileSync(srcPath, "utf8");

const re = /([qa]):\s*"((?:[^"\\]|\\.)*)"/g;
const matches = [...src.matchAll(re)];
console.log("[extract-faq] here:", here);
console.log("[extract-faq] src len:", src.length, "matches:", matches.length);

const pairs = [];
let cur = null;
let qCount = 0;
let aCount = 0;
for (const m of matches) {
  if (m[1] === "q") { qCount++; cur = { q: m[2] }; }
  else if (cur) { aCount++; cur.a = m[2]; pairs.push(cur); cur = null; }
}
console.log("[extract-faq] qCount:", qCount, "aCount:", aCount, "pairs:", pairs.length);
console.log("[extract-faq] first pair q:", pairs[0] ? pairs[0].q.slice(0, 30) : "NONE");
console.log("[extract-faq] first pair a len:", pairs[0] ? pairs[0].a.length : "NONE");

const out = pairs.filter((p) => p.q && p.a);
const ts = `/* Auto-extracted verbatim from client/src/pages/Docs/sections/FaqLegal.tsx.
   Regenerate with: node scripts/extract-faq.mjs */

export interface FaqPair {
  q: string;
  a: string;
}

export const FAQ_PAIRS: FaqPair[] = ${JSON.stringify(out, null, 2)};
`;
const outPath = join(here, "..", "server", "seo", "faq-data.ts");
writeFileSync(outPath, ts, "utf8");
console.log("[extract-faq] pairs extracted:", out.length, "->", outPath);
