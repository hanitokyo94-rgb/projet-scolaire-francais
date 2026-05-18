import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import fs from "fs";
import path from "path";

export function registerCharacterRoutes(app: Express): void {
  const CHARACTERS_PATH = path.join(process.cwd(), "discord_bot", "charcters.json");
  const MODALAI_PATH = path.join(process.cwd(), "discord_bot", "modalai.json");

  const loadCharacters = () => {
    try {
      if (!fs.existsSync(CHARACTERS_PATH)) fs.writeFileSync(CHARACTERS_PATH, JSON.stringify({}, null, 2));
      return JSON.parse(fs.readFileSync(CHARACTERS_PATH, "utf8"));
    } catch { return {}; }
  };
  const saveCharacters = (data: any) => fs.writeFileSync(CHARACTERS_PATH, JSON.stringify(data, null, 2));

  function buildDays(stats: any, n: number) {
    const days: { date: string; chatReqs: number; chatTokens: number; imageReqs: number }[] = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ date: key, chatReqs: stats.chatByDay?.[key]?.requests || 0, chatTokens: stats.chatByDay?.[key]?.tokens || 0, imageReqs: stats.imageByDay?.[key]?.requests || 0 });
    }
    return days;
  }

  function buildMonths(stats: any, n: number) {
    const months: { date: string; chatReqs: number; chatTokens: number; imageReqs: number }[] = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
      const prefix = d.toISOString().slice(0, 7);
      const chatReqs = Object.entries(stats.chatByDay || {}).filter(([k]) => k.startsWith(prefix)).reduce((s, [, v]: any) => s + (v.requests || 0), 0);
      const chatTokens = Object.entries(stats.chatByDay || {}).filter(([k]) => k.startsWith(prefix)).reduce((s, [, v]: any) => s + (v.tokens || 0), 0);
      const imageReqs = Object.entries(stats.imageByDay || {}).filter(([k]) => k.startsWith(prefix)).reduce((s, [, v]: any) => s + (v.requests || 0), 0);
      months.push({ date: prefix, chatReqs, chatTokens, imageReqs });
    }
    return months;
  }

  app.get("/api/modalai", requireAuth, (_req, res) => {
    try {
      if (!fs.existsSync(MODALAI_PATH)) return res.json({ chatModels: [], imageModels: [] });
      res.json(JSON.parse(fs.readFileSync(MODALAI_PATH, "utf8")));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const chars = loadCharacters();
      res.json({ character: chars[req.params.guildId] || null });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/character/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const { name, personality, customPrompt, chatModel, imageModel, features, channels } = req.body;
      const chars = loadCharacters();
      const existing = chars[guildId] || { usage: { tokens: 0, requests: 0 } };
      chars[guildId] = {
        ...existing, name: name || "Assistant", personality: personality || "friendly", customPrompt: customPrompt || "",
        chatModel: chatModel || "ktai-inc-provider1/gpt-5.3-codex", imageModel: imageModel || "black-forest-labs/flux-2-pro",
        features: features || { generateImages: false, createFiles: false, voiceMessages: false }, channels: channels || [],
        updatedAt: new Date().toISOString(),
      };
      saveCharacters(chars);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId/usage", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const chars = loadCharacters();
      const char = chars[req.params.guildId];
      res.json({ usage: char?.usage || { tokens: 0, requests: 0 } });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId/stats", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const chars = loadCharacters();
      const char = chars[req.params.guildId];
      if (!char) return res.json({ usage: { tokens: 0, requests: 0, imageRequests: 0 }, usageStats: { chatByDay: {}, imageByDay: {}, models: {} } });
      const stats = char.usageStats || { chatByDay: {}, imageByDay: {}, models: {} };
      const usage = char.usage || { tokens: 0, requests: 0, imageRequests: 0 };
      res.json({ usage, models: stats.models || {}, week: buildDays(stats, 7), month: buildDays(stats, 30), year: buildMonths(stats, 12) });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
}
