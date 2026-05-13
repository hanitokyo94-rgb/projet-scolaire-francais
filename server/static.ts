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
    setHeaders: (res, path) => {
      const fileName = path.toLowerCase();
      if (fileName.endsWith(".map") || fileName.includes("users.json") || fileName.includes(".env")) {
        res.status(403).end("Security Restriction: File Access Blocked");
      }
    }
  }));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
