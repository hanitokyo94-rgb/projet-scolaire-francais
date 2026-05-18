import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import fs from "fs";
import path from "path";

const LEVEL_SETUP_PATH = path.join(process.cwd(), "discord_bot", "setup-level.json");

const loadLevelSetup = (): Record<string, any> => {
  try {
    if (!fs.existsSync(LEVEL_SETUP_PATH)) fs.writeFileSync(LEVEL_SETUP_PATH, JSON.stringify({}, null, 2));
    return JSON.parse(fs.readFileSync(LEVEL_SETUP_PATH, "utf8"));
  } catch { return {}; }
};

const saveLevelSetup = (data: Record<string, any>) => {
  try { fs.writeFileSync(LEVEL_SETUP_PATH, JSON.stringify(data, null, 2)); return true; }
  catch { return false; }
};

export function registerLevelRoutes(app: Express): void {
  app.get("/api/levels/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const all = loadLevelSetup();
      res.json(all[guildId] || null);
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/levels/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const body = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });
      const all = loadLevelSetup();
      all[guildId] = body;
      const ok = saveLevelSetup(all);
      if (ok) res.json({ success: true });
      else res.status(500).json({ error: "Failed to save level settings" });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}

const ACTIONS_PATH = path.join(process.cwd(), "discord_bot", "ActionTools", "custom-actions.json");

const loadActions = (): Record<string, any> => {
  try { if (fs.existsSync(ACTIONS_PATH)) return JSON.parse(fs.readFileSync(ACTIONS_PATH, "utf8")); } catch {}
  return {};
};

const saveActions = (data: Record<string, any>): boolean => {
  try {
    const dir = path.dirname(ACTIONS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(ACTIONS_PATH, JSON.stringify(data, null, 2));
    return true;
  } catch (e) { console.error("[CustomActions] save error:", e); return false; }
};

export function registerCustomActionRoutes(app: Express): void {
  app.get("/api/custom-actions/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const all = loadActions();
      const guildData = all[guildId];
      if (!guildData?.panels) return res.json([]);
      res.json(guildData.panels.map((p: any) => ({ ...p.config, id: p.id })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/custom-actions/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const { config } = req.body;
      const all = loadActions();
      const guildData = all[guildId] || { panels: [] };
      let panels: any[] = guildData.panels || [];

      const MAX_PANELS = 20;
      let idx = config.id ? panels.findIndex((p: any) => p.id === config.id) : -1;
      if (idx === -1 && panels.length >= MAX_PANELS) {
        return res.status(400).json({ error: `Maximum of ${MAX_PANELS} action panels per server reached.` });
      }

      if (idx > -1) {
        panels[idx].config = config;
      } else {
        const newId = Date.now().toString();
        config.id = newId;
        panels.push({ id: newId, config });
        idx = panels.length - 1;
      }

      all[guildId] = { ...guildData, panels };
      saveActions(all);

      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "CUSTOM_ACTION_UPDATE", guildId, panelId: panels[idx].id });
      }

      res.json({ success: true, config: panels[idx].config });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete("/api/custom-actions/:guildId/:id", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId, id } = req.params;
      const all = loadActions();
      const guildData = all[guildId] || { panels: [] };
      guildData.panels = (guildData.panels || []).filter((p: any) => p.id !== id);
      all[guildId] = guildData;
      saveActions(all);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
}
