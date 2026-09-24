// E2E test: run the REAL handleMemberAdd against the user's REAL saved config
// (guild 1453308255018291324 — mode v2 + welcome image) and a synthetic classic
// config, with a fake channel capturing the payloads. Nothing is sent to Discord.
process.env.NODE_ENV = process.env.NODE_ENV || 'production';
globalThis.PROJECT_ROOT = require('path').join(__dirname, '..');
globalThis.BOT_ROOT = require('path').join(__dirname, '..');

const { initDb } = require('../discord_bot/services/db.js');
const welcome = require('../discord_bot/ActionTools/welcome.js');

const sent = [];
function fakeChannel(id) {
  return [id, {
    id,
    isTextBased: () => true,
    send: async (payload) => { sent.push(payload); return { react: async () => {}, delete: async () => {} }; },
  }];
}

function fakeMember(guildId, channels) {
  return {
    guild: {
      id: guildId,
      name: 'DiagGuild',
      memberCount: 42,
      channels: { cache: new Map(channels) },
    },
    user: {
      id: '999888777666555444',
      tag: 'diag.tester',
      displayAvatarURL: (opts) => 'https://cdn.discordapp.com/embed/avatars/0.png',
    },
  };
}

(async () => {
  await initDb();

  // ── test 1: the user's real guild config (v2 + image) ──
  const cfg1 = await welcome.getGuildSettings('1453308255018291324');
  console.log('user cfg: enabled =', cfg1?.enabled, '| mode =', cfg1?.welcomeMsg?.mode, '| image =', cfg1?.image?.enabled);
  sent.length = 0;
  const chId1 = cfg1?.welcomeMsg?.channelId;
  if (chId1) {
    await welcome.handleMemberAdd(fakeMember('1453308255018291324', [fakeChannel(chId1)]));
    const p = sent[0];
    if (!p) { console.log('TEST1 FAIL: nothing sent'); }
    else {
      const hasV2 = !!p.flags || !!(p.components && p.components.length);
      const gallery = JSON.stringify(p.components || []).includes('"type":12');
      const hasFile = !!(p.files && p.files.length);
      console.log('TEST1 (v2+image): sent =', true, '| flags =', String(p.flags), '| components =', (p.components || []).length, '| mediaGallery(type12) =', gallery, '| welcome.png file =', hasFile);
      console.log('  → attachment referenced in tree:', JSON.stringify(p.components || []).includes('attachment://welcome.png'));
    }
  } else console.log('TEST1 skipped: no channelId in saved config');

  // ── test 2: synthetic classic embed + image (the exact crashed path) ──
  const real = await welcome.getGuildSettings('1453308255018291324');
  const classicCfg = JSON.parse(JSON.stringify(real));
  classicCfg.welcomeMsg.mode = 'classic';
  classicCfg.welcomeMsg.isComponentsV2 = false;
  classicCfg.welcomeMsg.imageUrl = '';
  // write a diag row, run, then remove it
  const data = {}; data['999999999999999999'] = classicCfg;
  await welcome.saveAll(data);
  sent.length = 0;
  const chId2 = classicCfg.welcomeMsg.channelId; // fake channel MUST match the saved channelId
  await welcome.handleMemberAdd(fakeMember('999999999999999999', [fakeChannel(chId2)]));
  const p2 = sent[0];
  if (!p2) console.log('TEST2 FAIL: nothing sent (classic)');
  else {
    const embed = (p2.embeds || [])[0] || {};
    console.log('TEST2 (classic+image): sent =', true, '| embed.image =', JSON.stringify(embed.image), '| file =', !!(p2.files && p2.files.length));
  }
  // cleanup diag row
  const pgm = require('../discord_bot/services/db.js');
  const { getRepos } = pgm;
  // remove via raw SQL through repo? no delete API — do it with pg directly
  const req = require('module').createRequire(__filename);
  const fs = require('fs');
  const envSrc = fs.readFileSync('/home/z/my-project/dorx-agent-discord/.env', 'utf8');
  for (const line of envSrc.split('\n')) { const m = line.match(/^([A-Z_0-9]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]; }
  let cs = process.env.DATABASE_URL;
  const requiresSsl = cs.includes('sslmode=require') || cs.includes('ssl=true') || cs.includes('neon.tech') || cs.includes('supabase.co') || cs.includes('aivencloud.com');
  try { const u = new URL(cs); if (u.searchParams.has('sslmode')) { u.searchParams.delete('sslmode'); cs = u.toString(); } } catch {}
  const { Client } = req('pg');
  const cl = new Client({ connectionString: cs, ssl: requiresSsl ? { rejectUnauthorized: false } : undefined });
  await cl.connect();
  await cl.query("DELETE FROM welcome_settings WHERE guild_id = '999999999999999999'");
  await cl.end();
  console.log('cleanup: diag row removed');

  process.exit(0);
})().catch((e) => { console.error('E2E FAIL:', e.message, '\n', (e.stack || '').split('\n').slice(0, 4).join('\n')); process.exit(1); });
