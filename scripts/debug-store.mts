import path from "node:path";
import fs from "node:fs";

const repoRoot = "D:/Malek-3mk/proj/dorx";
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://seo-test:seo-test@127.0.0.1:1/seo_test";
process.env.SITE_CONTENT_DIR = path.join(repoRoot, "server", "data");

console.log("file exists:", fs.existsSync(path.join(repoRoot, "server", "data", "site-content.json")));

const { siteContentService } = await import("../server/services/site-content.service.js");
const posts = await siteContentService.listBlogPosts();
const docs = await siteContentService.listDocArticles();
console.log("posts:", posts.length, JSON.stringify(posts.map((p: any) => p.slug || p.id)));
console.log("docs:", docs.length, JSON.stringify(docs.map((d: any) => d.slug)));
process.exit(0);

