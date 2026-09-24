// Diagnostic: full welcomeMsg dump per guild
import { repos } from '../shared/repos/registry.js';

const all = await repos.welcomeRepo.getAll();
for (const [gid, row] of Object.entries(all || {})) {
  const c = row?.config || row || {};
  if (!c.enabled) { console.log(gid, '→ disabled'); continue; }
  console.log('=== guild:', gid);
  console.log(JSON.stringify(c.welcomeMsg ? { ...c.welcomeMsg, componentsV2: c.welcomeMsg.componentsV2 ? '<tree present>' : undefined } : null, null, 1));
  console.log('    image:', JSON.stringify(c.image ? { ...c.image, backgroundBuffer: undefined } : null).slice(0, 300));
  console.log('    channelId(top):', c.channelId);
}
process.exit(0);
