import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import { auditGuildAction } from "../lib/audit.js";
import { resolveGuildPlan, isFeatureAllowed } from "../../shared/entitlements.js";
import { PremiumGatesService } from "../services/premium-gates.service.js";

export function registerCharacterRoutes(app: Express): void {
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

  const DEFAULT_MODALAI = {
    chatModels: [
      { id: "auto", name: "Automatic (تلقائي)", provider: "dorx", costTier: "auto" },
      { id: "lite", name: "Lite", provider: "dorx", costTier: "lite" },
      { id: "standard", name: "Standard", provider: "dorx", costTier: "standard" },
      { id: "pro", name: "Pro", provider: "dorx", costTier: "pro" },
      { id: "ultra", name: "Ultra / MAX", provider: "dorx", costTier: "ultra" },
    ],
    imageModels: [
      { id: "auto", name: "Automatic (تلقائي)", provider: "dorx", isDefault: true },
      { id: "black-forest-labs/flux-2-pro", name: "Flux.1 Pro", provider: "flux" },
    ],
  };

  app.get("/api/modalai", requireAuth, async (_req, res) => {
    try {
      const saved = await pgJsonDocuments.getOrDefault("modalai", "models", DEFAULT_MODALAI);
      if (
        (!saved.chatModels || saved.chatModels.length === 0) &&
        (!saved.imageModels || saved.imageModels.length === 0)
      ) {
        return res.json(DEFAULT_MODALAI);
      }
      res.json(saved);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const character = await repos.characterPersonaRepo.getById(req.params.guildId);
      res.json({ character: character || null });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/character/:guildId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_character"), async (req, res) => {
    try {
      const { guildId } = req.params;
      const { name, personality, customPrompt, chatModel, imageModel, features, channels } = req.body;

      // Gate AI Character Persona on the plan's aiCharacters entitlement (MAX only per NEW_PRICING_SYSTEM.md).
      // Admin premium-gates override (page/feature freed) beats the plan entitlement.
      const plan = await resolveGuildPlan(guildId);
      const allowed = (await isFeatureAllowed(plan, "aiCharacters"))
        || (await PremiumGatesService.isFreed("characterai", "characterai.page"));
      if (!allowed) {
        return res.status(403).json({
          error: "FEATURE_NOT_AVAILABLE",
          message: "AI Characters are not available on your plan. Upgrade to MAX to unlock this feature.",
        });
      }

      const existing: any = (await repos.characterPersonaRepo.getById(guildId)) || { usage: { tokens: 0, requests: 0 } };
      const updated = {
        ...existing,
        guildId,
        name: name || "Assistant",
        personality: personality || "friendly",
        customPrompt: customPrompt || "",
        chatModel: chatModel || "auto",
        imageModel: imageModel || "auto",
        features: features || { generateImages: false, createFiles: false, voiceMessages: false },
        channels: channels || [],
        updatedAt: new Date().toISOString(),
      };
      await repos.characterPersonaRepo.save(guildId, updated);
      await auditGuildAction(req, guildId, "Updated character_persona module", { name, personality, chatModel, imageModel });
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId/usage", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const char: any = await repos.characterPersonaRepo.getById(req.params.guildId);
      res.json({ usage: char?.usage || { tokens: 0, requests: 0 } });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId/stats", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const char: any = await repos.characterPersonaRepo.getById(req.params.guildId);
      if (!char) return res.json({ usage: { tokens: 0, requests: 0, imageRequests: 0 }, usageStats: { chatByDay: {}, imageByDay: {}, models: {} } });
      const stats = char.usageStats || { chatByDay: {}, imageByDay: {}, models: {} };
      const usage = char.usage || { tokens: 0, requests: 0, imageRequests: 0 };
      res.json({ usage, models: stats.models || {}, week: buildDays(stats, 7), month: buildDays(stats, 30), year: buildMonths(stats, 12) });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
}
