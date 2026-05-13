import fs from "fs";
import path from "path";

const PROTECTION_PATH = path.join(process.cwd(), "discord_bot", "protection.json");

export function getProtectionSettings() {
  try {
    if (fs.existsSync(PROTECTION_PATH)) {
      const content = fs.readFileSync(PROTECTION_PATH, "utf8");
      return JSON.parse(content);
    }
    return {};
  } catch (error) {
    console.error("Error reading protection settings:", error);
    return {};
  }
}

export function saveProtectionSettings(settings) {
  try {
    const dir = path.dirname(PROTECTION_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(PROTECTION_PATH, JSON.stringify(settings, null, 2));
    return true;
  } catch (error) {
    console.error("Error saving protection settings:", error);
    return false;
  }
}
