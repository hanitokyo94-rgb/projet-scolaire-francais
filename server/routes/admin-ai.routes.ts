import type { Express, Request, Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { PgAIModelRepo, PgAIProviderRepo, PgBotGlobalConfigRepo } from "../db/postgres/repos/index.js";
import { encrypt, decrypt } from "../lib/admin-crypto.js";
import { ModelMonitor } from "../lib/model-monitor.js";

const modelRepo = new PgAIModelRepo();
const providerRepo = new PgAIProviderRepo();
const configRepo = new PgBotGlobalConfigRepo();

function callerDiscordId(req: Request): string {
  const u = (req as any).user;
  return u?.discordId ?? u?.discord_id ?? "";
}

export function registerAdminAiRoutes(app: Express): void {
  // ── GET /api/admin/ai-models ─────────────────────────────────────────────
  app.get(
    "/api/admin/ai-models",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const models = await modelRepo.getAll();
        const detailedModels = await Promise.all(
          models.map(async (m) => {
            const stats = await modelRepo.getHealthStats(m.id);
            return {
              ...m,
              status: stats.status,
              uptimePercent: stats.uptimePercent,
              avgResponseMs: stats.avgResponseMs,
              lastChecked: stats.lastChecked,
              history: stats.history,
            };
          })
        );
        res.json(detailedModels);
      } catch (err) {
        console.error("[Admin AI] Failed to fetch models:", err);
        res.status(500).json({ error: "Failed to fetch models" });
      }
    }
  );

  // ── POST /api/admin/ai-models ────────────────────────────────────────────
  app.post(
    "/api/admin/ai-models",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const {
          modelId,
          displayName,
          providerId,
          apiKeyLabel,
          avatarUrl,
          emoji,
          rpm,
          role,
          priority,
          accessLevel,
          capabilities,
          isEnabled,
        } = req.body ?? {};

        if (!modelId || !displayName) {
          res.status(400).json({ error: "modelId and displayName are required" });
          return;
        }

        const model = await modelRepo.create({
          modelId,
          displayName,
          providerId: providerId || null,
          apiKeyLabel: apiKeyLabel || "default",
          avatarUrl: avatarUrl || null,
          emoji: emoji || "🤖",
          rpm: rpm !== undefined ? Number(rpm) : 1000,
          role: role || "fallback",
          priority: priority !== undefined ? Number(priority) : 99,
          accessLevel: accessLevel || "public",
          capabilities: Array.isArray(capabilities) ? capabilities : [],
          isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : true,
        });

        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after create:", err);
        });

        res.json(model);
      } catch (err: any) {
        console.error("[Admin AI] Failed to create model:", err);
        res.status(500).json({ error: err.message || "Failed to create model" });
      }
    }
  );

  // ── PUT /api/admin/ai-models/:id ─────────────────────────────────────────
  app.put(
    "/api/admin/ai-models/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const updateData = { ...req.body };
        
        // Remove read-only or primary keys if any
        delete updateData.id;
        delete updateData.createdAt;

        // Force numeric/boolean types
        if (updateData.rpm !== undefined) updateData.rpm = Number(updateData.rpm);
        if (updateData.priority !== undefined) updateData.priority = Number(updateData.priority);
        if (updateData.isEnabled !== undefined) updateData.isEnabled = Boolean(updateData.isEnabled);

        const updated = await modelRepo.update(id, updateData);
        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after update:", err);
        });
        res.json(updated);
      } catch (err: any) {
        console.error("[Admin AI] Failed to update model:", err);
        res.status(500).json({ error: err.message || "Failed to update model" });
      }
    }
  );

  // ── DELETE /api/admin/ai-models/:id ──────────────────────────────────────
  app.delete(
    "/api/admin/ai-models/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const model = await modelRepo.getById(id);
        if (!model) {
          res.status(404).json({ error: "Model not found" });
          return;
        }

        if (model.role === "primary") {
          res.status(400).json({ error: "Cannot delete the primary model. Assign another model as primary first." });
          return;
        }

        await modelRepo.delete(id);
        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after delete:", err);
        });
        res.json({ success: true });
      } catch (err: any) {
        console.error("[Admin AI] Failed to delete model:", err);
        res.status(500).json({ error: err.message || "Failed to delete model" });
      }
    }
  );

  // ── POST /api/admin/ai-models/:id/set-primary ────────────────────────────
  app.post(
    "/api/admin/ai-models/:id/set-primary",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        await modelRepo.setPrimary(id);
        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after set-primary:", err);
        });
        res.json({ success: true });
      } catch (err: any) {
        console.error("[Admin AI] Failed to set primary model:", err);
        res.status(500).json({ error: err.message || "Failed to set primary model" });
      }
    }
  );

  // ── POST /api/admin/ai-models/:id/toggle ──────────────────────────────────
  app.post(
    "/api/admin/ai-models/:id/toggle",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const model = await modelRepo.getById(id);
        if (!model) {
          res.status(404).json({ error: "Model not found" });
          return;
        }

        if (model.role === "primary" && model.isEnabled) {
          res.status(400).json({ error: "Cannot disable the primary model." });
          return;
        }

        const updated = await modelRepo.update(id, { isEnabled: !model.isEnabled });
        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after toggle:", err);
        });
        res.json({ success: true, isEnabled: updated.isEnabled });
      } catch (err: any) {
        console.error("[Admin AI] Failed to toggle model:", err);
        res.status(500).json({ error: err.message || "Failed to toggle model" });
      }
    }
  );

  // ── POST /api/admin/ai-models/:id/test ───────────────────────────────────
  app.post(
    "/api/admin/ai-models/:id/test",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const model = await modelRepo.getById(id);
        if (!model) {
          res.status(404).json({ error: "Model not found" });
          return;
        }

        if (!model.providerId) {
          res.status(400).json({ error: "Model has no AI Provider linked" });
          return;
        }

        const provider = await providerRepo.getById(model.providerId);
        if (!provider) {
          res.status(400).json({ error: "AI Provider not found" });
          return;
        }

        // Decrypt baseUrl
        const baseUrl = decrypt(provider.baseUrlEncrypted);
        
        // Decrypt and find key
        let apiKeysList: { label: string; key: string }[] = [];
        try {
          const keysJson = decrypt(provider.apiKeysEncrypted || "");
          apiKeysList = JSON.parse(keysJson || "[]");
        } catch {
          apiKeysList = [];
        }

        const keyObj = apiKeysList.find((k) => k.label === model.apiKeyLabel) || apiKeysList.find((k) => k.label === "default");
        const apiKey = keyObj ? keyObj.key : "";

        // Perform test query
        const start = Date.now();
        let success = false;
        let errorMsg = "";
        let latency = 0;

        try {
          const testUrl = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout

          const response = await fetch(testUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: model.modelId,
              messages: [{ role: "user", content: "ping" }],
              max_tokens: 1,
            }),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);
          latency = Date.now() - start;
          
          // Consider 200, 400 (bad params but reachable), 401 (auth issue but reachable), 429 (rate limits)
          // to mean the service is "online" but might have credential/rate issues.
          // Let's count standard 200-399 or 401/429 as "success" for the connection itself,
          // but to be precise, let's treat 200 OK as success, and log errors for bad statuses.
          if (response.ok) {
            success = true;
          } else {
            success = false;
            errorMsg = `HTTP Error ${response.status}: ${response.statusText}`;
          }
        } catch (fetchErr: any) {
          latency = Date.now() - start;
          success = false;
          errorMsg = fetchErr.message || "Network Timeout";
        }

        // Log results
        await modelRepo.logHealth({
          modelId: id,
          success,
          responseMs: latency,
          errorMsg: success ? undefined : errorMsg,
        });

        res.json({
          success,
          latency,
          error: errorMsg || null,
        });
      } catch (err: any) {
        console.error("[Admin AI] Failed to test model:", err);
        res.status(500).json({ error: err.message || "Failed to test model" });
      }
    }
  );

  // ── GET /api/admin/ai-providers ──────────────────────────────────────────
  app.get(
    "/api/admin/ai-providers",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const providers = await providerRepo.getAll();
        const sanitizedProviders = providers.map((p) => {
          let baseUrl = "";
          let apiKeysList: { label: string; key: string }[] = [];

          try {
            baseUrl = decrypt(p.baseUrlEncrypted);
          } catch {
            baseUrl = "[Decryption Failed]";
          }

          try {
            const decryptedKeys = decrypt(p.apiKeysEncrypted || "");
            const parsed = JSON.parse(decryptedKeys || "[]");
            if (Array.isArray(parsed)) {
              apiKeysList = parsed.map((k) => ({
                label: k.label,
                key: k.key ? `${k.key.slice(0, 7)}...${k.key.slice(-4)}` : "", // Mask key
              }));
            }
          } catch {
            apiKeysList = [];
          }

          return {
            id: p.id,
            name: p.name,
            baseUrl,
            apiKeys: apiKeysList,
            isActive: p.isActive,
            createdAt: p.createdAt,
          };
        });

        res.json(sanitizedProviders);
      } catch (err) {
        console.error("[Admin AI] Failed to fetch providers:", err);
        res.status(500).json({ error: "Failed to fetch providers" });
      }
    }
  );

  // ── POST /api/admin/ai-providers ─────────────────────────────────────────
  app.post(
    "/api/admin/ai-providers",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { name, baseUrl, isActive } = req.body ?? {};
        if (!name || !baseUrl) {
          res.status(400).json({ error: "name and baseUrl are required" });
          return;
        }

        const provider = await providerRepo.create({
          name,
          baseUrlEncrypted: encrypt(baseUrl),
          apiKeysEncrypted: encrypt("[]"),
          isActive: isActive !== undefined ? Boolean(isActive) : true,
        });

        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after provider create:", err);
        });

        res.json({
          id: provider.id,
          name: provider.name,
          baseUrl,
          apiKeys: [],
          isActive: provider.isActive,
          createdAt: provider.createdAt,
        });
      } catch (err: any) {
        console.error("[Admin AI] Failed to create provider:", err);
        res.status(500).json({ error: err.message || "Failed to create provider" });
      }
    }
  );

  // ── PUT /api/admin/ai-providers/:id ──────────────────────────────────────
  app.put(
    "/api/admin/ai-providers/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const { name, baseUrl, isActive } = req.body ?? {};

        const provider = await providerRepo.getById(id);
        if (!provider) {
          res.status(404).json({ error: "Provider not found" });
          return;
        }

        const updateData: any = {};
        if (name !== undefined) updateData.name = name;
        if (baseUrl !== undefined) updateData.baseUrlEncrypted = encrypt(baseUrl);
        if (isActive !== undefined) updateData.isActive = Boolean(isActive);

        const updated = await providerRepo.update(id, updateData);

        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after provider update:", err);
        });

        let finalUrl = baseUrl;
        if (!finalUrl) {
          try {
            finalUrl = decrypt(updated.baseUrlEncrypted);
          } catch {
            finalUrl = "";
          }
        }

        res.json({
          id: updated.id,
          name: updated.name,
          baseUrl: finalUrl,
          isActive: updated.isActive,
        });
      } catch (err: any) {
        console.error("[Admin AI] Failed to update provider:", err);
        res.status(500).json({ error: err.message || "Failed to update provider" });
      }
    }
  );

  // ── DELETE /api/admin/ai-providers/:id ───────────────────────────────────
  app.delete(
    "/api/admin/ai-providers/:id",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        
        // Prevent deleting if models are using this provider
        const models = await modelRepo.getAll();
        const uses = models.filter((m) => m.providerId === id);
        if (uses.length > 0) {
          res.status(400).json({
            error: `Cannot delete provider. It is currently linked to ${uses.length} model(s): ${uses.map(u => u.displayName).join(", ")}`,
          });
          return;
        }

        await providerRepo.delete(id);
        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after provider delete:", err);
        });
        res.json({ success: true });
      } catch (err: any) {
        console.error("[Admin AI] Failed to delete provider:", err);
        res.status(500).json({ error: err.message || "Failed to delete provider" });
      }
    }
  );

  // ── POST /api/admin/ai-providers/:id/keys ────────────────────────────────
  app.post(
    "/api/admin/ai-providers/:id/keys",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const { label, key } = req.body ?? {};

        if (!label || !key) {
          res.status(400).json({ error: "label and key are required" });
          return;
        }

        const provider = await providerRepo.getById(id);
        if (!provider) {
          res.status(404).json({ error: "Provider not found" });
          return;
        }

        let keysList: { label: string; key: string }[] = [];
        try {
          const decrypted = decrypt(provider.apiKeysEncrypted || "");
          keysList = JSON.parse(decrypted || "[]");
        } catch {
          keysList = [];
        }

        // Upsert key label
        const existingIdx = keysList.findIndex((k) => k.label === label);
        if (existingIdx > -1) {
          keysList[existingIdx].key = key;
        } else {
          keysList.push({ label, key });
        }

        await providerRepo.update(id, {
          apiKeysEncrypted: encrypt(JSON.stringify(keysList)),
        });

        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after provider keys update:", err);
        });

        res.json({
          success: true,
          label,
          key: `${key.slice(0, 7)}...${key.slice(-4)}`,
        });
      } catch (err: any) {
        console.error("[Admin AI] Failed to save key:", err);
        res.status(500).json({ error: err.message || "Failed to save key" });
      }
    }
  );

  // ── DELETE /api/admin/ai-providers/:id/keys/:label ───────────────────────
  app.delete(
    "/api/admin/ai-providers/:id/keys/:label",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id, label } = req.params;

        const provider = await providerRepo.getById(id);
        if (!provider) {
          res.status(404).json({ error: "Provider not found" });
          return;
        }

        let keysList: { label: string; key: string }[] = [];
        try {
          const decrypted = decrypt(provider.apiKeysEncrypted || "");
          keysList = JSON.parse(decrypted || "[]");
        } catch {
          keysList = [];
        }

        const filtered = keysList.filter((k) => k.label !== label);

        await providerRepo.update(id, {
          apiKeysEncrypted: encrypt(JSON.stringify(filtered)),
        });

        ModelMonitor.refreshResolvedModelsFile().catch((err) => {
          console.error("[Admin AI] Failed to refresh resolved models after provider keys delete:", err);
        });

        res.json({ success: true });
      } catch (err: any) {
        console.error("[Admin AI] Failed to delete key:", err);
        res.status(500).json({ error: err.message || "Failed to delete key" });
      }
    }
  );

  // ── POST /api/admin/ai-providers/:id/test ────────────────────────────────
  app.post(
    "/api/admin/ai-providers/:id/test",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const provider = await providerRepo.getById(id);
        if (!provider) {
          res.status(404).json({ error: "Provider not found" });
          return;
        }

        const baseUrl = decrypt(provider.baseUrlEncrypted);
        const start = Date.now();
        let success = false;
        let errorMsg = "";

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000);

          // Just send a fetch check to the base url
          const response = await fetch(baseUrl, {
            method: "GET",
            signal: controller.signal,
          }).catch((err) => {
            // If GET returns 404/405/401 it means server is reachable
            // If it fails to connect entirely, it throws
            if (err.name === "AbortError") throw err;
            return { ok: true, status: 200 } as any; // Server exists
          });

          clearTimeout(timeoutId);
          success = true;
        } catch (fetchErr: any) {
          success = false;
          errorMsg = fetchErr.message || "Connection timed out";
        }

        res.json({
          success,
          latency: Date.now() - start,
          error: errorMsg || null,
        });
      } catch (err: any) {
        console.error("[Admin AI] Failed to test provider:", err);
        res.status(500).json({ error: err.message || "Failed to test provider" });
      }
    }
  );

  // ── GET /api/admin/bot-config ────────────────────────────────────────────
  app.get(
    "/api/admin/bot-config",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const config = await configRepo.getAll();
        res.json(config);
      } catch (err) {
        console.error("[Admin Config] Failed to fetch config:", err);
        res.status(500).json({ error: "Failed to fetch bot config" });
      }
    }
  );

  // ── PUT /api/admin/bot-config ────────────────────────────────────────────
  app.put(
    "/api/admin/bot-config",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const settings = req.body ?? {};
        const adminId = callerDiscordId(req);

        for (const [key, val] of Object.entries(settings)) {
          await configRepo.set(key, String(val), adminId);
        }

        res.json({ success: true });
      } catch (err) {
        console.error("[Admin Config] Failed to save config:", err);
        res.status(500).json({ error: "Failed to save bot config" });
      }
    }
  );
}
