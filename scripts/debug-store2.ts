/* Diagnostic: run the same import chain as seo-verify and print what the
   content store actually sees, straight from plain node + esbuild bundle. */
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://seo-test:seo-test@127.0.0.1:1/seo_test";
process.env.SITE_URL = "https://droxbot.online";
process.env.SITE_CONTENT_DIR = "D:/Malek-3mk/proj/dorx/server/data";

const { siteContentService } = await import("../server/services/site-content.service.js");
const posts = await siteContentService.listBlogPosts();
const docs = await siteContentService.listDocArticles();
console.log("posts:", posts.length, JSON.stringify(posts.map((p) => p.slug || p.id)));
console.log("docs:", docs.length, JSON.stringify(docs.map((d) => d.slug)));
process.exit(0);
