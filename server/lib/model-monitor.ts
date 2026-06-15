import { getDb } from "../db/postgres/client.js";
import { getRedis } from "../db/redis/client.js";
import { aiModels, aiProviders, aiModelHealth } from "../db/postgres/schema/admin.js";
import { decrypt } from "./admin-crypto.js";
import { eq, desc } from "drizzle-orm";
import fetch from "node-fetch";

const MODELS_RESOLVED_KEY = "ai:models:resolved";
const MODELS_STATUS_KEY = "ai:models:status";

export class ModelMonitor {
  private static checking = false;

  public static async startPeriodicCheck(intervalMs = 5 * 60 * 1000) {
    console.log("[ModelMonitor] Running initial model health check...");
    await this.checkAllModels();
    console.log(`[ModelMonitor] Initial check done. Scheduling every ${Math.round(intervalMs / 60000)} minute(s).`);

    setInterval(async () => {
      if (this.checking) {
        console.warn("[ModelMonitor] Previous check still running — skipping this tick.");
        return;
      }
      this.checking = true;
      try {
        await this.checkAllModels();
      } catch (err: any) {
        console.error("[ModelMonitor] Periodic check failed:", err.message);
      } finally {
        this.checking = false;
      }
    }, intervalMs);
  }

  public static async refreshResolvedModelsFile() {
    const db = getDb();
    const redis = getRedis();

    try {
      // Get all enabled models joined with their active providers
      const rows = await db
        .select({
          model: aiModels,
          provider: aiProviders,
        })
        .from(aiModels)
        .leftJoin(aiProviders, eq(aiModels.providerId, aiProviders.id))
        .where(eq(aiModels.isEnabled, true));

      const resolvedModels = rows.map((row) => {
        const m = row.model;
        const p = row.provider;

        let apiUrl = "";
        let apiKey = "";

        if (p) {
          try {
            apiUrl = decrypt(p.baseUrlEncrypted);
          } catch {
            apiUrl = "";
          }

          try {
            const keysJson = decrypt(p.apiKeysEncrypted || "");
            const keys = JSON.parse(keysJson || "[]");
            const entry = keys.find((k: any) => k.label === m.apiKeyLabel) || keys[0];
            apiKey = entry ? entry.key : "";
          } catch {
            apiKey = "";
          }
        }

        const capabilities = Array.isArray(m.capabilities) ? m.capabilities : [];

        return {
          id: m.id,
          modelId: m.modelId,
          displayName: m.displayName,
          apiUrl,
          apiKey,
          emoji: m.emoji || "🤖",
          rpm: m.rpm || 1000,
          role: m.role || "fallback",
          priority: m.priority || 99,
          accessLevel: m.accessLevel || "public",
          capabilities,
          isEnabled: m.isEnabled,
        };
      });

      // Sort: primary first, then fallback by priority, then disabled/other
      resolvedModels.sort((a, b) => {
        if (a.role === "primary" && b.role !== "primary") return -1;
        if (b.role === "primary" && a.role !== "primary") return 1;
        return (a.priority || 99) - (b.priority || 99);
      });

      // Save resolved models to Redis
      await redis.set(MODELS_RESOLVED_KEY, JSON.stringify(resolvedModels));
      console.log(`[ModelMonitor] Cached ${resolvedModels.length} resolved models in Redis.`);

      // Also publish an event to notify the bot
      await redis.publish("config:update", JSON.stringify({ type: "models", action: "refresh" }));

    } catch (err: any) {
      console.error("[ModelMonitor] Failed to refresh resolved models in Redis:", err.message);
    }
  }

  private static async checkAllModels() {
    const db = getDb();
    const redis = getRedis();

    // 1. Refresh resolved models list first
    await this.refreshResolvedModelsFile();

    // 2. Read resolved models from Redis
    const resolvedRaw = await redis.get(MODELS_RESOLVED_KEY);
    if (!resolvedRaw) return;

    const resolvedModels = JSON.parse(resolvedRaw);
    if (!Array.isArray(resolvedModels) || resolvedModels.length === 0) return;

    console.log(`[ModelMonitor] Starting parallel health check for ${resolvedModels.length} models...`);

    const statuses: Record<string, any> = {};

    const checkPromises = resolvedModels.map(async (m: any) => {
      if (!m.apiUrl) {
        statuses[m.modelId] = {
          status: "offline",
          avgResponseMs: null,
          lastChecked: new Date().toISOString(),
          lastError: "No provider API URL",
        };
        return;
      }

      const t0 = Date.now();
      let success = false;
      let errorMsg: string | undefined;
      let latency = 0;

      try {
        const testUrl = `${m.apiUrl.replace(/\/$/, "")}/chat/completions`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s timeout

        const res = await fetch(testUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(m.apiKey ? { Authorization: `Bearer ${m.apiKey}` } : {}),
          },
          body: JSON.stringify({
            model: m.modelId,
            messages: [{ role: "user", content: "ping" }],
            max_tokens: 1,
            stream: false,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        latency = Date.now() - t0;

        if (res.ok) {
          success = true;
        } else {
          errorMsg = `HTTP ${res.status}: ${res.statusText}`;
        }
      } catch (err: any) {
        latency = Date.now() - t0;
        errorMsg = err.name === "AbortError" ? "Timeout" : err.message;
      }

      // Write health check to DB
      try {
        await db.insert(aiModelHealth).values({
          modelId: m.id,
          success,
          responseMs: latency,
          errorMsg: success ? null : (errorMsg || "Unknown error"),
          checkedAt: new Date(),
        } as any);
      } catch (dbErr: any) {
        console.error(`[ModelMonitor] Failed to write health log to DB for ${m.modelId}:`, dbErr.message);
      }

      // Calculate stats from last 30 checks
      let status: "online" | "offline" | "degraded" = success ? "online" : "offline";
      let uptimePercent = 100;
      let avgResponseMs = success ? latency : 0;
      const history: any[] = [];

      try {
        const historyRows = await db
          .select()
          .from(aiModelHealth)
          .where(eq(aiModelHealth.modelId, m.id))
          .orderBy(desc(aiModelHealth.checkedAt))
          .limit(30);

        if (historyRows.length > 0) {
          const recentChecks = historyRows.slice(0, 20);
          const successRecent = recentChecks.filter(r => r.success && r.responseMs !== null);
          avgResponseMs = successRecent.length > 0
            ? Math.round(successRecent.reduce((sum, r) => sum + (r.responseMs ?? 0), 0) / successRecent.length)
            : 0;

          if (!historyRows[0].success) {
            status = "offline";
          } else {
            const failedCount = recentChecks.filter(r => !r.success).length;
            if (recentChecks.length > 0 && failedCount / recentChecks.length > 0.3) {
              status = "degraded";
            }
          }

          uptimePercent = Math.round((historyRows.filter(r => r.success).length / historyRows.length) * 100);

          historyRows.forEach(r => history.push({
            success: r.success,
            checkedAt: r.checkedAt.toISOString(),
          }));
        }
      } catch (histErr: any) {
        console.error(`[ModelMonitor] Failed to compute stats history for ${m.modelId}:`, histErr.message);
      }

      statuses[m.modelId] = {
        name: m.modelId,
        displayName: m.displayName,
        currentStatus: status === "online" ? "Online" : status === "offline" ? "Offline" : "Degraded",
        avgResponseMs,
        uptimePercent,
        lastChecked: new Date().toISOString(),
        lastError: success ? null : (errorMsg || "Unknown error"),
        history,
      };
    });

    await Promise.all(checkPromises);

    // Save status cache in Redis
    await redis.set(MODELS_STATUS_KEY, JSON.stringify({ models: statuses, checkedAt: new Date().toISOString() }));
    console.log("[ModelMonitor] Model health check completed and cached in Redis.");
  }
}
