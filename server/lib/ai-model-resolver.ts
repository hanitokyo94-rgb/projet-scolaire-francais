import { getRedis } from "../db/redis/client.js";
import { getEnv } from "../../shared/config/env.js";
import { ModelMonitor } from "./model-monitor.js";

export interface ResolvedModel {
  id?: string;
  modelId: string;
  displayName: string;
  apiUrl: string;
  apiKey: string;
  emoji?: string;
  rpm?: number;
  role?: "primary" | "fallback" | "disabled";
  priority?: number;
  accessLevel?: "public" | "vip";
  capabilities?: string[];
  costTier?: string;
  allowedPlans?: string[];
  isEnabled?: boolean;
  status: "Online" | "Degraded" | "Offline";
  avgResponseMs: number;
  uptimePercent: number;
}

const MODELS_RESOLVED_KEY = "ai:models:resolved";
const MODELS_STATUS_KEY = "ai:models:status";

export async function getActiveModelsList(): Promise<ResolvedModel[]> {
  try {
    const redis = getRedis();
    let rawResolved = await redis.get(MODELS_RESOLVED_KEY);

    if (!rawResolved) {
      // If Redis cache is not populated yet, trigger a refresh from DB
      try {
        await ModelMonitor.refreshResolvedModelsFile();
        rawResolved = await redis.get(MODELS_RESOLVED_KEY);
      } catch (err: any) {
        console.warn("[AiModelResolver] Failed to refresh models via ModelMonitor:", err.message);
      }
    }

    let resolved: any[] = [];
    if (rawResolved) {
      try {
        resolved = JSON.parse(rawResolved);
      } catch (e: any) {
        console.error("[AiModelResolver] Failed to parse resolved models from Redis:", e.message);
      }
    }

    let statusMap: Record<string, any> = {};
    try {
      const rawStatus = await redis.get(MODELS_STATUS_KEY);
      if (rawStatus) {
        const parsed = JSON.parse(rawStatus);
        statusMap = parsed.models || {};
      }
    } catch (e: any) {
      console.warn("[AiModelResolver] Failed to parse model status from Redis:", e.message);
    }

    if (Array.isArray(resolved) && resolved.length > 0) {
      return resolved
        .filter((m: any) => m.isEnabled !== false)
        .map((m: any) => {
          const stats = statusMap[m.modelId];
          return {
            ...m,
            status: (stats?.currentStatus || "Online") as "Online" | "Degraded" | "Offline",
            avgResponseMs: stats?.avgResponseMs || 0,
            uptimePercent: stats?.uptimePercent ?? 100,
          };
        });
    }
  } catch (err: any) {
    console.warn("[AiModelResolver] Redis lookup error:", err.message);
  }

  // Fallback to emergency candidate models if no models in Redis/DB
  return getEmergencyFallbackCandidates();
}

export function sortModelsByHealthAndSpeed(
  models: ResolvedModel[],
  preferredModelId?: string | null
): ResolvedModel[] {
  const sorted = [...models].sort((a, b) => {
    // 1. Primary role first
    if (a.role === "primary" && b.role !== "primary") return -1;
    if (b.role === "primary" && a.role !== "primary") return 1;

    // 2. Health status order: Online (0) -> Degraded (1) -> Offline (2)
    const statusOrder: Record<string, number> = { Online: 0, Degraded: 1, Offline: 2 };
    const sA = statusOrder[a.status] ?? 1;
    const sB = statusOrder[b.status] ?? 1;
    if (sA !== sB) return sA - sB;

    // 3. Fastest latency first
    const latA = a.avgResponseMs || 999999;
    const latB = b.avgResponseMs || 999999;
    if (latA !== latB) return latA - latB;

    // 4. Priority ascending (lower number = higher priority)
    return (a.priority ?? 99) - (b.priority ?? 99);
  });

  // Filter out Offline models if we have Online/Degraded alternatives
  const hasOnlineAlternative = sorted.some((m) => m.status === "Online" || m.status === "Degraded");
  const filtered = hasOnlineAlternative ? sorted.filter((m) => m.status !== "Offline") : sorted;

  if (preferredModelId) {
    const idx = filtered.findIndex((m) => m.modelId === preferredModelId || m.id === preferredModelId);
    if (idx > -1) {
      const preferred = filtered[idx];
      return [preferred, ...filtered.slice(0, idx), ...filtered.slice(idx + 1)];
    }
  }

  return filtered;
}

export function getEmergencyFallbackCandidates(): ResolvedModel[] {
  const env = getEnv();
  const apiKey = env.AI_API_KEY || env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY || "";
  const baseUrl = env.AI_BASE_URL || "https://ktai.koyeb.app/v1";

  // No key configured → no emergency candidates. The caller reports
  // "لا توجد نماذج AI متاحة حالياً" instead of hanging on an unauthenticated
  // fetch to the provider for minutes. Set AI_API_KEY / KTAI_API_KEY in .env.
  if (!apiKey.trim()) return [];

  // Candidates verified live against the configured provider (GET /models +
  // sample chat completions): glm-4.5-flash and minimax flash answer reliably
  // and fast; claude-sonnet-4-5 / gpt-oss are on the provider's list too and
  // act as higher-quality fallbacks when its upstream recovers.
  const candidates: ResolvedModel[] = [
    {
      modelId: env.AI_MODEL || "z-ai/glm-4.5-flash",
      displayName: "Default Model",
      apiUrl: baseUrl,
      apiKey: apiKey,
      role: "primary",
      status: "Online",
      avgResponseMs: 150,
      uptimePercent: 100,
      capabilities: ["tools", "streaming"],
    },
    {
      modelId: "minimaxai/minimax-m3.1-flash",
      displayName: "MiniMax M3.1 Flash (Backup)",
      apiUrl: baseUrl,
      apiKey: apiKey,
      role: "fallback",
      status: "Online",
      avgResponseMs: 180,
      uptimePercent: 99,
      capabilities: ["tools", "streaming"],
    },
    {
      modelId: "anthropic/claude-sonnet-4-5",
      displayName: "Claude Sonnet 4.5 (Backup)",
      apiUrl: baseUrl,
      apiKey: apiKey,
      role: "fallback",
      status: "Online",
      avgResponseMs: 220,
      uptimePercent: 99,
      capabilities: ["tools", "streaming"],
    },
    {
      modelId: "openai/gpt-oss-20b",
      displayName: "GPT-OSS 20B (Backup)",
      apiUrl: baseUrl,
      apiKey: apiKey,
      role: "fallback",
      status: "Online",
      avgResponseMs: 250,
      uptimePercent: 98,
      capabilities: ["tools", "streaming"],
    },
  ];

  return candidates;
}
