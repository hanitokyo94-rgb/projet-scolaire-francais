import fs from "fs";
import path from "path";
const CONFIG_PATH = path.join(process.cwd(), "codexagent.json");
let cachedConfig = null;
export function loadConfig() {
    if (cachedConfig)
        return cachedConfig;
    try {
        const data = fs.readFileSync(CONFIG_PATH, "utf-8");
        cachedConfig = JSON.parse(data);
        return cachedConfig;
    }
    catch (e) {
        console.error("Failed to load codexagent.json:", e);
        return { AI: { key: "", baseUrl: "" }, imageModel: "", customDomain: "" };
    }
}
export function getAIKey() {
    return process.env.AI_API_KEY || loadConfig().AI.key || "";
}
export function getAIBaseUrl() {
    return loadConfig().AI.baseUrl || "https://ktai.koyeb.app/v1";
}
export function getImageModel() {
    return loadConfig().imageModel || "black-forest-labs/flux-2-pro";
}
export function getCustomDomain() {
    return loadConfig().customDomain || "";
}
export function getDiscordToken() {
    return process.env.DISCORD_BOT_TOKEN || "";
}
export function getModelForTier(tier) {
    const models = {
        pro: "xai/grok-code-fast-1",
        max: "xai/grok-code-fast-1",
        free: "xai/grok-code-fast-1",
        default: "xai/grok-code-fast-1",
    };
    return models[tier] || models.default;
}
export function invalidateConfigCache() {
    cachedConfig = null;
}
