import fs from "fs";
import path from "path";

export const getSettings = () => {
  const SETTINGS_PATH = path.join(process.cwd(), 'discord_bot', 'settings.json');
  if (fs.existsSync(SETTINGS_PATH)) {
    try {
      const content = fs.readFileSync(SETTINGS_PATH, 'utf8');
      const data = JSON.parse(content);
      return typeof data === 'object' ? data : {};
    } catch (e) {
      console.error("Error parsing settings.json:", e);
      return {};
    }
  }
  return {};
};

export const saveSettings = (settings: any) => {
  const SETTINGS_PATH = path.join(process.cwd(), 'discord_bot', 'settings.json');
  try {
    console.log(`[saveSettings] Attempting to save to ${SETTINGS_PATH}`);
    const dir = path.dirname(SETTINGS_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const content = JSON.stringify(settings, null, 2);
    fs.writeFileSync(SETTINGS_PATH, content, 'utf8');
    console.log(`[saveSettings] Successfully saved ${Object.keys(settings).length} guilds`);
    return true;
  } catch (e) {
    console.error("Error saving settings.json:", e);
    return false;
  }
};

export const getUsageData = (guildId: string) => {
  console.log(`[getUsageData] Request for guildId: ${guildId}`);
  const filePath = path.join(process.cwd(), 'discord_bot', 'core', 'memory', guildId, 'flyt.json');

  // Check if directory exists first
  const dirPath = path.dirname(filePath);
  if (!fs.existsSync(dirPath)) {
    console.warn(`[getUsageData] Directory does not exist: ${dirPath}`);
    return {
      actionsCount: 0,
      lastReset: Date.now(),
      isPro: false,
      stats: { daily: {}, weekly: {}, monthly: {}, totalActions: 0 }
    };
  }

  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(content);
      console.log(`[getUsageData] Found and parsed data from: ${filePath}`);
      
      const mapped = {
        ...data,
        actionsCount: data.actionsCount ?? data.stats?.totalActions ?? data.count ?? 0,
        isPro: data.isPro ?? (data.plan === "pro") ?? false,
        stats: {
          totalActions: data.stats?.totalActions ?? data.actionsCount ?? data.count ?? 0,
          daily: data.stats?.daily ?? data.dailyUsage ?? {},
          weekly: data.stats?.weekly ?? {},
          monthly: data.stats?.monthly ?? {}
        }
      };
      return mapped;
    } catch (e) {
      console.error(`[getUsageData] Error parsing file at ${filePath}:`, e);
    }
  }

  return {
    actionsCount: 0,
    lastReset: Date.now(),
    isPro: false,
    stats: { daily: {}, weekly: {}, monthly: {}, totalActions: 0 }
  };
};
