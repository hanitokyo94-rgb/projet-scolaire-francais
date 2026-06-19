import { repos } from "../shared/repos/registry.js";
import { closePgPool } from "../server/db/postgres/client.js";

async function run() {
  const guildId = "1515105321226600539";
  try {
    const settings = await repos.guildSettingsRepo.getByGuildId(guildId);
    console.log("--- GUILD SETTINGS ---");
    console.log(JSON.stringify(settings, null, 2));

    const welcome = await repos.welcomeRepo.getByGuildId(guildId);
    console.log("--- WELCOME ---");
    console.log(JSON.stringify(welcome, null, 2));

  } catch (err) {
    console.error("Error:", err);
  } finally {
    try {
      await closePgPool();
    } catch {}
  }
}

run();
