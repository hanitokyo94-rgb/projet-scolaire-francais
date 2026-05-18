import type { Express, Request, Response } from "express";
import { requireAuth, getSettings } from "./helpers.js";
import fs from "fs";
import path from "path";

export function registerSettingsRoutes(app: Express): void {
  app.get("/api/settings/get", requireAuth, (req, res) => {
    try {
      const data = getSettings();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/settings/export', requireAuth, (req: Request, res: Response) => {
    try {
      const settingsPath = path.join(process.cwd(), 'JSON', 'settings.json');
      if (fs.existsSync(settingsPath)) {
        const content = fs.readFileSync(settingsPath, 'utf8');
        const data = JSON.parse(content);
        res.json(data);
      } else {
        res.json({});
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}
