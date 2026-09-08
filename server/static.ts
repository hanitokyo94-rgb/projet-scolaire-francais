import express, { type Express } from "express";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  // In CJS (built) mode, __dirname is dist/ so "public" resolves correctly.
  // In ESM source mode, __dirname is undefined — fall back to dist/public from project root.
  let distPath: string;
  try {
    if (typeof __dirname !== "undefined") {
      distPath = path.resolve(__dirname, "public");
    } else {
      distPath = path.join(process.cwd(), "dist", "public");
    }
  } catch {
    distPath = path.join(process.cwd(), "dist", "public");
  }
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath, {
    setHeaders: (res, filePath) => {
      const fileName = filePath.toLowerCase();
      if (fileName.endsWith(".map") || fileName.includes("users.json") || fileName.includes(".env")) {
        res.status(403).end("Security Restriction: File Access Blocked");
        return;
      }

      // HTML shell must never be cached: it references content-hashed bundles,
      // and a stale index.html pins users to old bundles (e.g. old client_id).
      if (fileName.endsWith(".html")) {
        res.setHeader("Cache-Control", "no-store");
        return;
      }

      // Aggressive caching for video files, audio, fonts, and hashed production assets
      if (
        fileName.endsWith(".mp4") ||
        fileName.endsWith(".webm") ||
        fileName.endsWith(".ogg") ||
        fileName.endsWith(".mp3") ||
        fileName.endsWith(".wav") ||
        fileName.endsWith(".woff") ||
        fileName.endsWith(".woff2") ||
        fileName.endsWith(".ttf") ||
        filePath.includes(path.sep + "assets" + path.sep)
      ) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else {
        // Shorter caching for other standard resources
        res.setHeader("Cache-Control", "public, max-age=86400");
      }
    }
  }));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
