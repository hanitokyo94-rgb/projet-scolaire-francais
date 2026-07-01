import type { Express, Request, Response } from "express";
import { requireAuth, encryptData } from "./helpers.js";
import { requireBotOwner } from "../middleware/auth.js";
import fs from "fs";
import path from "path";

export function registerFileRoutes(app: Express): void {
  app.get("/api/files/all", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const getFilesRecursively = (dir: string, relative: string = ""): any => {
        const name = path.basename(dir);
        const stats = fs.statSync(dir);
        if (stats.isFile()) {
          return { type: "file", name, path: relative || name };
        }
        const items = fs.readdirSync(dir)
          .filter(item => !["node_modules", ".git", ".upm", ".replit", "dist"].includes(item))
          .map(item => getFilesRecursively(path.join(dir, item), path.join(relative, item)));
        return { type: "folder", name: name || "root", path: relative || name, children: items };
      };
      const fileData = getFilesRecursively(process.cwd());
      res.json(encryptData(fileData));
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.get("/api/files", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const getFilesRecursively = (dir: string): any => {
        const items = fs.readdirSync(dir);
        const result: any = {};
        for (const item of items) {
          if (["node_modules", ".git", ".upm", ".replit", "dist"].includes(item)) continue;
          const fullPath = path.join(dir, item);
          const relativePath = path.relative(process.cwd(), fullPath);
          const stats = fs.statSync(fullPath);
          if (stats.isDirectory()) {
            const children = getFilesRecursively(fullPath);
            result[relativePath] = {
              type: "folder", name: item, path: relativePath,
              children: Object.entries(children).map(([name, data]: [string, any]) => ({
                name: path.basename(name), path: data.path, type: data.type,
              })),
            };
          } else {
            result[relativePath] = { type: "file", name: item, path: relativePath, content: fs.readFileSync(fullPath, "utf8") };
          }
        }
        return result;
      };
      const fileData = getFilesRecursively(process.cwd());
      res.json(encryptData(fileData));
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.get("/api/files/content", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const filePath = req.query.path as string;
      if (!filePath) return res.status(400).json({ error: "Path parameter is required" });
      const fullPath = path.resolve(process.cwd(), filePath);
      if (!fullPath.startsWith(process.cwd())) return res.status(403).json({ error: "Forbidden" });
      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return res.status(404).json({ error: "File not found" });
      res.send(fs.readFileSync(fullPath, "utf8"));
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.post("/api/files/save", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const { path: filePath, content } = req.body;
      if (!filePath || content === undefined) return res.status(400).json({ error: "Path and content are required" });
      const fullPath = path.resolve(process.cwd(), filePath);
      if (!fullPath.startsWith(process.cwd())) return res.status(403).json({ error: "Forbidden" });
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fullPath, content, "utf8");
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });
}
