import fs from "fs";
import path from "path";
import { pgJsonDocuments } from "../../server/db/postgres/repos/pg-json-document.repo.js";
import { closePgPool } from "../../server/db/postgres/client.js";

async function readJson(filePath: string, fallback: unknown) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(await fs.promises.readFile(filePath, "utf8"));
  } catch (error) {
    console.warn(`[backfill-cloud-json-documents] Skipping invalid JSON ${filePath}:`, error);
    return fallback;
  }
}

async function main() {
  const root = process.cwd();
  const documents: Array<[string, string, unknown]> = [
    ["free_trials", "trials", await readJson(path.join(root, "discord_bot", "free.json"), { trials: {} })],
    ["botprofile", "profiles", await readJson(path.join(root, "discord_bot", "botprofile.json"), {})],
    ["modalai", "models", await readJson(path.join(root, "discord_bot", "modalai.json"), { chatModels: [], imageModels: [] })],
    ["invite_tracking", "all", await readJson(path.join(root, "discord_bot", "data", "invites.json"), {})],
    ["role_backup", "all", await readJson(path.join(root, "discord_bot", "data", "role_backup.json"), {})],
    ["giveaways", "active", await readJson(path.join(root, "discord_bot", "data", "giveaway.json"), {})],
    ["music_playlists", "all", await readJson(path.join(root, "discord_bot", "data", "playlists.json"), {})],
  ];

  const memoryDir = path.join(root, "discord_bot", "memory");
  if (fs.existsSync(memoryDir)) {
    for (const guildId of await fs.promises.readdir(memoryDir)) {
      const rollbackPath = path.join(memoryDir, guildId, "rollback.json");
      if (fs.existsSync(rollbackPath)) {
        documents.push(["rollback_backups", `guild:${guildId}`, await readJson(rollbackPath, [])]);
      }
    }
  }

  for (const [namespace, key, data] of documents) {
    await pgJsonDocuments.save(namespace, key, data);
    console.log(`backfilled ${namespace}/${key}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closePgPool());
