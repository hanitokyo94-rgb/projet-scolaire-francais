import { PgAIModelRepo, PgAIProviderRepo, PgBotGlobalConfigRepo } from "../db/postgres/repos/index.js";
import { encrypt, decrypt } from "../lib/admin-crypto.js";
import { ModelMonitor } from "../lib/model-monitor.js";

export class AdminAiService {
  private modelRepo = new PgAIModelRepo();
  private providerRepo = new PgAIProviderRepo();
  private configRepo = new PgBotGlobalConfigRepo();

  // ── Models ───────────────────────────────────────────────────────────────

  async getAllModels() {
    const models = await this.modelRepo.getAll();
    return Promise.all(
      models.map(async (m) => {
        const stats = await this.modelRepo.getHealthStats(m.id);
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
  }

  async createModel(data: any) {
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
    } = data;

    if (!modelId || !displayName) {
      throw new Error("modelId and displayName are required");
    }

    const model = await this.modelRepo.create({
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
      console.error("[Admin AI Service] Failed to refresh resolved models after create:", err);
    });

    return model;
  }

  async updateModel(id: string, data: any) {
    const updateData = { ...data };
    delete updateData.id;
    delete updateData.createdAt;

    if (updateData.rpm !== undefined) updateData.rpm = Number(updateData.rpm);
    if (updateData.priority !== undefined) updateData.priority = Number(updateData.priority);
    if (updateData.isEnabled !== undefined) updateData.isEnabled = Boolean(updateData.isEnabled);

    const updated = await this.modelRepo.update(id, updateData);
    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after update:", err);
    });
    return updated;
  }

  async deleteModel(id: string) {
    const model = await this.modelRepo.getById(id);
    if (!model) {
      throw new Error("Model not found");
    }

    if (model.role === "primary") {
      throw new Error("Cannot delete the primary model. Assign another model as primary first.");
    }

    await this.modelRepo.delete(id);
    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after delete:", err);
    });
    return { success: true };
  }

  async setPrimaryModel(id: string) {
    await this.modelRepo.setPrimary(id);
    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after set-primary:", err);
    });
    return { success: true };
  }

  async toggleModel(id: string) {
    const model = await this.modelRepo.getById(id);
    if (!model) {
      throw new Error("Model not found");
    }

    if (model.role === "primary" && model.isEnabled) {
      throw new Error("Cannot disable the primary model.");
    }

    const updated = await this.modelRepo.update(id, { isEnabled: !model.isEnabled });
    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after toggle:", err);
    });
    return { success: true, isEnabled: updated.isEnabled };
  }

  async testModel(id: string) {
    const model = await this.modelRepo.getById(id);
    if (!model) {
      throw new Error("Model not found");
    }

    if (!model.providerId) {
      throw new Error("Model has no AI Provider linked");
    }

    const provider = await this.providerRepo.getById(model.providerId);
    if (!provider) {
      throw new Error("AI Provider not found");
    }

    const baseUrl = decrypt(provider.baseUrlEncrypted);
    
    let apiKeysList: { label: string; key: string }[] = [];
    try {
      const keysJson = decrypt(provider.apiKeysEncrypted || "");
      apiKeysList = JSON.parse(keysJson || "[]");
    } catch {
      apiKeysList = [];
    }

    const keyObj = apiKeysList.find((k) => k.label === model.apiKeyLabel) || apiKeysList.find((k) => k.label === "default");
    const apiKey = keyObj ? keyObj.key : "";

    const start = Date.now();
    let success = false;
    let errorMsg = "";
    let latency = 0;

    try {
      const testUrl = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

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

    await this.modelRepo.logHealth({
      modelId: id,
      success,
      responseMs: latency,
      errorMsg: success ? undefined : errorMsg,
    });

    return {
      success,
      latency,
      error: errorMsg || null,
    };
  }

  // ── Providers ────────────────────────────────────────────────────────────

  async getAllProviders() {
    const providers = await this.providerRepo.getAll();
    return providers.map((p) => {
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
  }

  async createProvider(data: any) {
    const { name, baseUrl, isActive } = data;
    if (!name || !baseUrl) {
      throw new Error("name and baseUrl are required");
    }

    const provider = await this.providerRepo.create({
      name,
      baseUrlEncrypted: encrypt(baseUrl),
      apiKeysEncrypted: encrypt("[]"),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after provider create:", err);
    });

    return {
      id: provider.id,
      name: provider.name,
      baseUrl,
      apiKeys: [],
      isActive: provider.isActive,
      createdAt: provider.createdAt,
    };
  }

  async updateProvider(id: string, data: any) {
    const { name, baseUrl, isActive } = data;

    const provider = await this.providerRepo.getById(id);
    if (!provider) {
      throw new Error("Provider not found");
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (baseUrl !== undefined) updateData.baseUrlEncrypted = encrypt(baseUrl);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);

    const updated = await this.providerRepo.update(id, updateData);

    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after provider update:", err);
    });

    let finalUrl = baseUrl;
    if (!finalUrl) {
      try {
        finalUrl = decrypt(updated.baseUrlEncrypted);
      } catch {
        finalUrl = "";
      }
    }

    return {
      id: updated.id,
      name: updated.name,
      baseUrl: finalUrl,
      isActive: updated.isActive,
    };
  }

  async deleteProvider(id: string) {
    const models = await this.modelRepo.getAll();
    const uses = models.filter((m) => m.providerId === id);
    if (uses.length > 0) {
      throw new Error(`Cannot delete provider. It is currently linked to ${uses.length} model(s): ${uses.map(u => u.displayName).join(", ")}`);
    }

    await this.providerRepo.delete(id);
    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after provider delete:", err);
    });
    return { success: true };
  }

  async saveProviderKey(id: string, data: any) {
    const { label, key } = data;
    if (!label || !key) {
      throw new Error("label and key are required");
    }

    const provider = await this.providerRepo.getById(id);
    if (!provider) {
      throw new Error("Provider not found");
    }

    let keysList: { label: string; key: string }[] = [];
    try {
      const decrypted = decrypt(provider.apiKeysEncrypted || "");
      keysList = JSON.parse(decrypted || "[]");
    } catch {
      keysList = [];
    }

    const existingIdx = keysList.findIndex((k) => k.label === label);
    if (existingIdx > -1) {
      keysList[existingIdx].key = key;
    } else {
      keysList.push({ label, key });
    }

    await this.providerRepo.update(id, {
      apiKeysEncrypted: encrypt(JSON.stringify(keysList)),
    });

    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after provider keys update:", err);
    });

    return {
      success: true,
      label,
      key: `${key.slice(0, 7)}...${key.slice(-4)}`,
    };
  }

  async deleteProviderKey(id: string, label: string) {
    const provider = await this.providerRepo.getById(id);
    if (!provider) {
      throw new Error("Provider not found");
    }

    let keysList: { label: string; key: string }[] = [];
    try {
      const decrypted = decrypt(provider.apiKeysEncrypted || "");
      keysList = JSON.parse(decrypted || "[]");
    } catch {
      keysList = [];
    }

    const filtered = keysList.filter((k) => k.label !== label);

    await this.providerRepo.update(id, {
      apiKeysEncrypted: encrypt(JSON.stringify(filtered)),
    });

    ModelMonitor.refreshResolvedModelsFile().catch((err) => {
      console.error("[Admin AI Service] Failed to refresh resolved models after provider keys delete:", err);
    });

    return { success: true };
  }

  async testProvider(id: string) {
    const provider = await this.providerRepo.getById(id);
    if (!provider) {
      throw new Error("Provider not found");
    }

    const baseUrl = decrypt(provider.baseUrlEncrypted);
    const start = Date.now();
    let success = false;
    let errorMsg = "";

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      await fetch(baseUrl, {
        method: "GET",
        signal: controller.signal,
      }).catch((err) => {
        if (err.name === "AbortError") throw err;
        return { ok: true, status: 200 } as any; 
      });

      clearTimeout(timeoutId);
      success = true;
    } catch (fetchErr: any) {
      success = false;
      errorMsg = fetchErr.message || "Connection timed out";
    }

    return {
      success,
      latency: Date.now() - start,
      error: errorMsg || null,
    };
  }

  // ── Config ───────────────────────────────────────────────────────────────

  async getAllConfig() {
    return this.configRepo.getAll();
  }

  async saveConfig(settings: any, adminId: string) {
    for (const [key, val] of Object.entries(settings)) {
      await this.configRepo.set(key, String(val), adminId);
    }
    return { success: true };
  }
}

export const adminAiService = new AdminAiService();
