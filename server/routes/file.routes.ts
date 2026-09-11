import type { Express, Request, Response } from "express";
import { requireAuth, encryptData } from "./helpers.js";
import { requireBotOwner } from "../middleware/auth.js";
import fs from "fs";
import path from "path";

function isSensitivePath(filePath: string): boolean {
  const norm = filePath.replace(/\\/g, "/").toLowerCase();
  const base = path.basename(norm);
  if (base.startsWith(".env") || base.startsWith(".git") || base.includes("id_rsa") || base.endsWith(".pem") || base.endsWith(".key")) return true;
  if (norm.includes("/.git/") || norm.includes("/node_modules/") || norm.includes("/dist/")) return true;
  return false;
}

// SECURITY: the old confinement used `fullPath.startsWith(process.cwd())`, a raw
// prefix match that (a) lets sibling directories pass (cwd=/app matches /appx/…)
// and (b) never resolves symlinks pointing outside the project. path.relative
// handles both: anything escaping the project root starts with "..".
function isInsideProject(targetPath: string): boolean {
  const cwd = fs.realpathSync(process.cwd());
  let real: string;
  try {
    real = fs.existsSync(targetPath)
      ? fs.realpathSync(targetPath)
      : fs.realpathSync(path.dirname(targetPath)) + path.sep + path.basename(targetPath);
  } catch {
    return false;
  }
  const rel = path.relative(cwd, real);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

export function registerFileRoutes(app: Express): void {
  app.get("/api/files/all", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const getFilesRecursively = (dir: string, relative: string = ""): any => {
        const name = path.basename(dir);
        const stats = fs.statSync(dir);
        if (stats.isFile()) {
          if (isSensitivePath(relative || name)) return null;
          return { type: "file", name, path: relative || name };
        }
        const items = fs.readdirSync(dir)
          .filter(item => !["node_modules", ".git", ".upm", ".replit", "dist"].includes(item) && !item.startsWith(".env"))
          .map(item => getFilesRecursively(path.join(dir, item), path.join(relative, item)))
          .filter(Boolean);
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
          if (["node_modules", ".git", ".upm", ".replit", "dist"].includes(item) || item.startsWith(".env")) continue;
          const fullPath = path.join(dir, item);
          const relativePath = path.relative(process.cwd(), fullPath);
          if (isSensitivePath(relativePath)) continue;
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
      if (isSensitivePath(filePath)) return res.status(403).json({ error: "Access to sensitive file is forbidden" });
      const fullPath = path.resolve(process.cwd(), filePath);
      if (!isInsideProject(fullPath)) return res.status(403).json({ error: "Forbidden" });
      if (isSensitivePath(fullPath)) return res.status(403).json({ error: "Access to sensitive file is forbidden" });
      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return res.status(404).json({ error: "File not found" });
      res.send(fs.readFileSync(fullPath, "utf8"));
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.post("/api/files/save", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const { path: filePath, content } = req.body;
      if (!filePath || content === undefined) return res.status(400).json({ error: "Path and content are required" });
      if (isSensitivePath(filePath)) return res.status(403).json({ error: "Modification of sensitive file is forbidden" });
      const fullPath = path.resolve(process.cwd(), filePath);
      if (!isInsideProject(fullPath)) return res.status(403).json({ error: "Forbidden" });
      if (isSensitivePath(fullPath)) return res.status(403).json({ error: "Modification of sensitive file is forbidden" });
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fullPath, content, "utf8");
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });
}
