// Diagnostic: dump welcome settings via the project's own repo registry
import { repos } from '../shared/repos/registry.js';

try {
  const all = await repos.welcomeRepo.getAll();
  const entries = Object.entries(all || {});
  console.log('welcome rows:', entries.length);
  for (const [gid, row] of entries) {
    const c = row?.config || row || {};
    console.log('--- guild:', gid, '| row.enabled:', row?.enabled);
    console.log('    cfg.enabled:', c.enabled);
    console.log('    welcomeMsg.enabled:', c.welcomeMsg?.enabled, '| channelId:', c.welcomeMsg?.channelId || c.channelId);
    console.log('    mode:', c.welcomeMsg?.mode, '| type:', c.welcomeMsg?.type, '| isV2:', c.welcomeMsg?.isComponentsV2, '| hasCV2:', !!c.welcomeMsg?.componentsV2);
    console.log('    image.enabled:', c.image?.enabled, '| manual imageUrl:', c.welcomeMsg?.imageUrl || '(none)');
    console.log('    greet.enabled:', c.greet?.enabled, '| goodbye.enabled:', c.goodbyeMsg?.enabled);
  }
} catch (e) {
  console.error('DIAG FAIL:', e.message);
  process.exit(1);
}
process.exit(0);
