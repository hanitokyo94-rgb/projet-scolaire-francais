/* Dump sitemap.xml body for inspection. */
const base = "http://127.0.0.1:5999";
// reuse verify app quickly: just import seo routes on a fresh server
import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.SITE_URL = "https://droxbot.online";
process.env.SITE_CONTENT_DIR = path.join(repoRoot, "server", "data");
const { registerSeo } = await import("../server/seo/seo-index.js");
const app = express();
registerSeo(app);
app.use((_req, res) => res.status(200).type("html").send("SPA"));
const server = createServer(app);
await new Promise<void>((r) => server.listen(5999, "127.0.0.1", r));
const res = await fetch("http://127.0.0.1:5999/sitemap.xml");
const text = await res.text();
console.log("status", res.status);
console.log(text.slice(0, 1200));
server.close();
process.exit(0);
