import { getDb } from "../db/postgres/client.js";
import { getRedis } from "../db/redis/client.js";
import { aiModels, aiProviders, aiModelHealth } from "../db/postgres/schema/admin.js";
import { decrypt } from "./admin-crypto.js";
import { eq, desc } from "drizzle-orm";
import fs from "fs";
import path from "path";
// ملحوظة: ما تستوردش node-fetch هنا. Node 18+ عنده fetch مدمج (global)،
// واستيراد node-fetch بشكل صريح في بيئة CJS/ESM متعارضة كان بيرجع
// "(0 , fq.default) is not a function" بدل ما يرمي خطأ شبكة حقيقي.
// الـ admin-ai-routes.ts شغال صح لأنه أصلاً مستخدم الـ global fetch وملوش
// import خالص.

const MODELS_RESOLVED_KEY = "ai:models:resolved";
const MODELS_STATUS_KEY = "ai:models:status";

// ── Local file mirror ──────────────────────────────────────────────────
// Upstash free tier periodically dies with "max requests limit exceeded".
// The bot reads the resolved model list from Redis on every AI call —
// when Redis is blocked, the bot would otherwise be completely blind
// (empty model list → every chat fails with the generic technical-issue
// reply). Writing the same payload to a local JSON file gives the bot a
// fallback source that survives Redis quota exhaustion / outages.
function mirrorFilePaths(): string[] {
  return [
    path.join(process.cwd(), "discord_bot", "data", "ai-models-resolved.json"),
    path.join(process.cwd(), "data", "ai-models-resolved.json"),
  ];
}

function writeMirrorFile(resolvedModels: any[], statuses: any): boolean {
  for (const p of mirrorFilePaths()) {
    try {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(
        p,
        JSON.stringify({ savedAt: new Date().toISOString(), models: resolvedModels, status: statuses || {} })
      );
      return true;
    } catch {
      // try next candidate path
    }
  }
  return false;
}

function readMirrorStatuses(): any {
  for (const p of mirrorFilePaths()) {
    try {
      if (!fs.existsSync(p)) continue;
      const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
      if (parsed && parsed.status && typeof parsed.status === "object") return parsed.status;
    } catch {
      // try next candidate path
    }
  }
  return {};
}

if (typeof fetch !== "function") {
  console.error(
    "[ModelMonitor] [DEBUG] global fetch is NOT available in this runtime. " +
    "You're likely on Node < 18 — either upgrade Node or install/import a fetch polyfill explicitly."
  );
}

export class ModelMonitor {
  private static checking = false;

  public static async startPeriodicCheck(intervalMs = 5 * 60 * 1000) {
    console.log("[ModelMonitor] Running initial model health check...");
    this.checkAllModels().catch((err) => {
      console.error("[ModelMonitor] Initial health check failed:", err.message);
    });
    console.log(`[ModelMonitor] Initial check scheduled. Scheduling every ${Math.round(intervalMs / 60000)} minute(s).`);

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
          } catch (e: any) {
            console.error(`[ModelMonitor] [DEBUG] decrypt(baseUrl) failed for provider=${p.id} (${p.name}):`, e.message);
            apiUrl = "";
          }

          try {
            const keysJson = decrypt(p.apiKeysEncrypted || "");
            const keys = JSON.parse(keysJson || "[]");
            // نفس الفولباك بتاع /test endpoint بالظبط: دور على label المطلوب،
            // ولو ملقيتوش دور على "default" — ميرجعش أول مفتاح في المصفوفة (keys[0])
            // لأن ده ممكن يكون مفتاح غلط خالص لو فيه أكتر من مفتاح محفوظ.
            const entry = keys.find((k: any) => k.label === m.apiKeyLabel)
              || keys.find((k: any) => k.label === "default");
            apiKey = entry ? entry.key : "";

            if (!apiKey) {
              console.warn(
                `[ModelMonitor] [DEBUG] No matching API key for model=${m.modelId} ` +
                `(wanted label="${m.apiKeyLabel}") provider=${p.id} (${p.name}). ` +
                `Available labels: [${keys.map((k: any) => k.label).join(", ")}]`
              );
            }
          } catch (e: any) {
            console.error(`[ModelMonitor] [DEBUG] decrypt/parse(apiKeys) failed for provider=${p.id} (${p.name}):`, e.message);
            apiKey = "";
          }
        } else {
          console.warn(`[ModelMonitor] [DEBUG] Model ${m.modelId} has no linked provider (providerId=${m.providerId ?? "null"})`);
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
          costTier: m.costTier || "lite",
          allowedPlans: Array.isArray(m.allowedPlans) ? m.allowedPlans : [],
          isEnabled: m.isEnabled,
        };
      });

      // Sort: primary first, then fallback by priority, then disabled/other
      resolvedModels.sort((a, b) => {
        if (a.role === "primary" && b.role !== "primary") return -1;
        if (b.role === "primary" && a.role !== "primary") return 1;
        return (a.priority || 99) - (b.priority || 99);
      });

      // 1) Local mirror FIRST — must survive even if Redis writes throw
      //    (Upstash quota errors used to abort this whole function).
      const wroteMirror = writeMirrorFile(resolvedModels, readMirrorStatuses());
      console.log(
        `[ModelMonitor] Local mirror ${wroteMirror ? "written" : "FAILED"} (${resolvedModels.length} models).`
      );

      // 2) Save resolved models to Redis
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
        console.warn(`[ModelMonitor] [DEBUG] model=${m.modelId} has empty apiUrl -> marking offline without network check`);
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

      console.log(
        `[ModelMonitor] [DEBUG] Checking model=${m.modelId} url=${m.apiUrl}/chat/completions ` +
        `hasApiKey=${!!m.apiKey} apiKeyPreview=${m.apiKey ? m.apiKey.slice(0, 7) + "..." : "(none)"}`
      );

      try {
        const testUrl = `${m.apiUrl.replace(/\/$/, "")}/chat/completions`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout (cold starts على Render free tier ممكن تاخد وقت)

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
          console.log(`[ModelMonitor] [DEBUG] model=${m.modelId} -> HTTP ${res.status} OK in ${latency}ms`);
        } else {
          errorMsg = `HTTP ${res.status}: ${res.statusText}`;
          console.warn(`[ModelMonitor] [DEBUG] model=${m.modelId} -> ${errorMsg} in ${latency}ms`);
        }
      } catch (err: any) {
        latency = Date.now() - t0;
        errorMsg = err.name === "AbortError" ? `Timeout after ${latency}ms (server may be slow/cold-starting, not necessarily down)` : err.message;
        console.warn(`[ModelMonitor] [DEBUG] model=${m.modelId} -> fetch threw "${errorMsg}" after ${latency}ms`);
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

      console.log(
        `[ModelMonitor] [DEBUG] model=${m.modelId} FINAL status=${status} ` +
        `(thisCheckSuccess=${success}, uptimePercent=${uptimePercent}, avgResponseMs=${avgResponseMs}, lastError=${errorMsg ?? "null"})`
      );
    });

    await Promise.all(checkPromises);

    // Refresh local mirror with fresh health statuses (models list unchanged)
    writeMirrorFile(resolvedModels, statuses);

    // Save status cache in Redis
    try {
      await redis.set(MODELS_STATUS_KEY, JSON.stringify({ models: statuses, checkedAt: new Date().toISOString() }));
    } catch (redisErr: any) {
      console.error("[ModelMonitor] Failed to save status cache in Redis (likely OOM or connection issue):", redisErr.message);
    }
    console.log("[ModelMonitor] Model health check completed and cached in Redis.");
  }
}