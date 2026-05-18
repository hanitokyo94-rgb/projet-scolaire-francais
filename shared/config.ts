import fs from "fs";
import path from "path";

interface AIProvider {
  key: string;
  baseUrl: string;
}

interface CodexConfig {
  AI: AIProvider;
  imageModel: string;
  customDomain: string;
}

const CONFIG_PATH = path.join(process.cwd(), "codexagent.json");

let cachedConfig: CodexConfig | null = null;

export function loadConfig(): CodexConfig {
  if (cachedConfig) return cachedConfig;
  try {
    const data = fs.readFileSync(CONFIG_PATH, "utf-8");
    cachedConfig = JSON.parse(data) as CodexConfig;
    return cachedConfig;
  } catch (e) {
    console.error("Failed to load codexagent.json:", e);
    return { AI: { key: "", baseUrl: "" }, imageModel: "", customDomain: "" };
  }
}

export function getAIKey(): string {
  return process.env.AI_API_KEY || loadConfig().AI.key || "";
}

export function getAIBaseUrl(): string {
  return loadConfig().AI.baseUrl || "https://ktai.koyeb.app/v1";
}

export function getImageModel(): string {
  return loadConfig().imageModel || "black-forest-labs/flux-2-pro";
}

export function getCustomDomain(): string {
  return loadConfig().customDomain || "";
}

export function getDiscordToken(): string {
  return process.env.DISCORD_BOT_TOKEN || "";
}

export function getModelForTier(tier: string): string {
  const models: Record<string, string> = {
    pro: "xai/grok-code-fast-1",
    max: "xai/grok-code-fast-1",
    free: "xai/grok-code-fast-1",
    default: "xai/grok-code-fast-1",
  };
  return models[tier] || models.default;
}

export function invalidateConfigCache(): void {
  cachedConfig = null;
}
