'use strict';
/* Dump giveaway documents from the cloud DB to compare agent vs dashboard records. */
process.chdir('/home/z/my-project/dorx-agent-discord');
require('/home/z/my-project/dorx-agent-discord/node_modules/dotenv').config({ path: '/home/z/my-project/dorx-agent-discord/.env' });

(async () => {
  const { initDb } = require("../discord_bot/services/db");
  const { getRepos } = require('../discord_bot/services/db');
  await initDb();
  const repos = getRepos();
  const active = await repos.jsonDocumentRepo.getOrDefault('giveaways', 'active', {});
  const ended = await repos.jsonDocumentRepo.getOrDefault('giveaways', 'ended', {});
  const settings = await repos.jsonDocumentRepo.getOrDefault('giveaways_settings', null, {}).catch(() => null);

  console.log('=== ACTIVE keys:', Object.keys(active).length);
  for (const [k, v] of Object.entries(active)) {
    console.log('---', k);
    console.log(JSON.stringify({ ...v, participants: `<${(v.participants || []).length}>` }, null, 1).slice(0, 900));
  }
  console.log('=== ENDED keys:', Object.keys(ended).length);
  for (const [k, v] of Object.entries(ended).slice(0, 5)) {
    console.log('---', k, 'prize:', v.prize, 'ended:', v.ended, 'source fields:', Object.keys(v).join(','));
  }
  const settingsAll = await repos.jsonDocumentRepo.getAll().catch(() => ({}));
  const gs = Object.entries(settingsAll).filter(([k]) => k && k.includes && false);
  console.log('=== giveaways_settings sample:');
  for (const [k, v] of Object.entries(settingsAll).slice(0, 20)) {
    if (k === 'giveaways_settings' || true) { /* jsonDocumentRepo.getAll may return namespaced map */ }
  }
  process.exit(0);
})().catch((e) => { console.error('DUMP ERROR:', e.message); process.exit(1); });
