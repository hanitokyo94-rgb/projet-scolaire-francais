import { type Express } from "express";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../../vite.config.js";
import fs from "fs";
import path from "path";
import { nanoid } from "nanoid";
import express from "express";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const viteLogger = createLogger();

export async function setupVite(server: Server, app: Express) {
  const serverOptions = {
    middlewareMode: true,
    host: "127.0.0.1",
    hmr: { server, path: "/vite-hmr" },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);

  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path.resolve(
        __dirname,
        "..",
        "..",
        "client",
        "index.html",
      );
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      console.error("[Vite] transform error:", e);
      // Fallback: serve raw index.html to avoid blank page
      const fallbackPath = path.resolve(
        __dirname,
        "..",
        "..",
        "client",
        "index.html",
      );
      if (fs.existsSync(fallbackPath)) {
        const fallback = await fs.promises.readFile(fallbackPath, "utf-8");
        res.status(200).set({ "Content-Type": "text/html" }).end(fallback);
      } else {
        next(e);
      }
    }
  });
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "..", "dist");

  if (!fs.existsSync(distPath)) {
    throw new Error(`dist not found at ${distPath}. Run build first.`);
  }

  app.use(
    express.static(distPath, {
      maxAge: "1y",
      immutable: true,
    }),
  );

  app.use("*", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}