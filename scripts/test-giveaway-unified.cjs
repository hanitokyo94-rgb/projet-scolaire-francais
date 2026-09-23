'use strict';
/* Giveaway unification tests — agent vs dashboard single-engine checks.
 * Run: node scripts/test-giveaway-unified.cjs
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

let passed = 0;
function ok(name, cond) {
  if (!cond) { console.error(`  ✗ ${name}`); process.exitCode = 1; } else { passed += 1; console.log(`  ✓ ${name}`); }
}

/* ── Stub services/db BEFORE requiring anything that destructures it ─────── */
const dbMod = require('../discord_bot/services/db');
const store = new Map();
const fakeJsonRepo = {
  getOrDefault: async (ns, id, dflt) => (store.has(`${ns}:${id}`) ? store.get(`${ns}:${id}`) : dflt),
  save: async (ns, id, data) => { store.set(`${ns}:${id}`, data); },
};
const realGetRepos = dbMod.getRepos;
dbMod.getRepos = () => ({ jsonDocumentRepo: fakeJsonRepo });

const gm = require('../discord_bot/managers/giveaway.manager');
const { defaultGiveawaySettings } = require('../shared/config/giveaways-defaults');

const G = 'g1';
const endsAt = new Date(Date.now() + 3600_000).toISOString();

(async () => {
  console.log('settings merge');
  // 1. Empty store → shared defaults (same file the dashboard uses).
  const s1 = await gm.getMergedGiveawaySettings(G);
  ok('merged settings → shared defaults', s1.defaults.entryMode === 'reaction' && s1.defaults.emoji === '🎉' && s1.messageTemplate.mode === 'classic');
  ok('template defaults present (footer/color)', !!s1.messageTemplate.footerText && !!s1.colors.active);

  console.log('renderer (classic default template)');
  // 2. Classic default template → embed mirroring the dashboard's buildGiveawayMessage.
  const g1 = { guildId: G, channelId: 'c1', messageId: 'm1', prize: 'Nitro', winnersCount: 2, participants: [], endsAt, endTime: new Date(endsAt).getTime(), hostedBy: 'u1', entryMode: 'reaction' };
  const p1 = await gm.buildActiveGiveawayPayload(g1, null);
  ok('classic mode → embed payload (not V2)', p1.isComponentsV2 === false && !!p1.embed);
  ok('embed title rendered with prize', String(p1.embed.title).includes('Nitro'));
  ok('embed description rendered with winners count', String(p1.embed.description).includes('2'));
  ok('embed footer = shared template footer', String(p1.embed.footer?.text || '').includes('دوركس بوت'));
  ok('embed timestamp = endsAt (dashboard mirror)', p1.embed.timestamp === endsAt);
  ok('embed color from shared settings', p1.embed.color === parseInt('5865F2', 16));
  ok('reaction mode → NO button rendered', (p1.components || []).length === 0);

  console.log('renderer (button mode + requirements)');
  // 3. Button mode → single giveaway_entry button, requirements appended.
  const g2 = { ...g1, entryMode: 'button', requirements: { minInvites: 5 } };
  const p2 = await gm.buildActiveGiveawayPayload(g2, null);
  const row = (p2.components || [])[0];
  const btnJson = row?.components?.[0] ? row.components[0].toJSON() : row?.toJSON?.() || null;
  ok('button mode → one ActionRow with giveaway_entry', btnJson && btnJson.custom_id === 'giveaway_entry');
  ok('button label shows participants count', String(btnJson.label).includes('(0)'));
  ok('button emoji from shared settings', btnJson.emoji?.name === '🎉');
  ok('requirements appended to description', String(p2.embed?.description || '').includes('الدعوات المطلوبة') && String(p2.embed?.description || '').includes('5'));

  console.log('renderer (v2 tree template + ping)');
  // 4. V2 tree template → container payload, ping goes INSIDE the container.
  store.set(`giveaways_settings:${G}`, {
    messageTemplate: {
      mode: 'v2',
      componentsV2: { components: [{ type: 17, accent_color: 16744448, components: [{ type: 10, content: 'Prize: {prize}' }] }] },
    },
    features: { ...(defaultGiveawaySettings().features), pingEveryone: true },
  });
  const p3 = await gm.buildActiveGiveawayPayload({ ...g1, entryMode: 'reaction' }, null);
  ok('v2 mode → container payload', p3.isComponentsV2 === true && p3.container?.type === 17);
  ok('ping everyone injected inside container', JSON.stringify(p3.container).includes('@everyone'));

  // 5. Classic + pingEveryone → content "@everyone" (outside embed).
  store.set(`giveaways_settings:${G}`, { ...defaultGiveawaySettings(), features: { ...(defaultGiveawaySettings().features), pingEveryone: true } });
  const p4 = await gm.buildActiveGiveawayPayload({ ...g1, entryMode: 'reaction' }, null);
  ok('classic + ping → content @everyone', p4.content === '@everyone');

  // Cleanup settings for the rest
  store.delete(`giveaways_settings:${G}`);

  console.log('reaction join unification');
  // 6. acceptedReactionEmojis includes the dashboard emoji + classic 🎉.
  store.set(`giveaways_settings:${G}`, { defaults: { ...(defaultGiveawaySettings().defaults), emoji: '🎁' } });
  const accepted = await gm.acceptedReactionEmojis(G);
  ok('accepted emojis → 🎉 + dashboard emoji 🎁', accepted.has('🎉') && accepted.has('🎁'));

  // 7. Reaction join with the DASHBOARD emoji counts (was broken before).
  store.set('giveaways:active', { [`${G}_msgX`]: { guildId: G, messageId: 'msgX', prize: 'P', participants: [], entryMode: 'reaction', ended: false, endTime: Date.now() + 3600_000 } });
  await gm.handleGiveawayReaction({ message: { guild: { id: G }, id: 'msgX' }, emoji: { name: '🎁' } }, { bot: false, id: 'u9' }, true);
  const afterJoin = store.get('giveaways:active')[`${G}_msgX`];
  ok('reaction join with dashboard emoji → participant added', afterJoin.participants.includes('u9'));

  // 8. Button-mode giveaways ignore reaction entries (no double entry).
  store.set('giveaways:active', { [`${G}_msgY`]: { guildId: G, messageId: 'msgY', prize: 'P', participants: [], entryMode: 'button', ended: false, endTime: Date.now() + 3600_000 } });
  await gm.handleGiveawayReaction({ message: { guild: { id: G }, id: 'msgY' }, emoji: { name: '🎁' } }, { bot: false, id: 'u10' }, true);
  const afterBtn = store.get('giveaways:active')[`${G}_msgY`];
  ok('button mode → reaction entries ignored', afterBtn.participants.length === 0);

  // 9. endGiveaway collects reaction users with the unified emoji set.
  const reactionUsers = [
    { bot: false, id: 'u9' },
    { bot: true, id: 'bot' },
  ];
  const reactionEntry = {
    emoji: { name: '🎁' },
    users: {
      fetch: async () => ({
        filter: (fn) => {
          const filtered = reactionUsers.filter(fn);
          return { map: (fn2) => filtered.map(fn2) };
        },
      }),
    },
  };
  const mockMessage = {
    reactions: {
      cache: {
        find: (fn) => ([reactionEntry].find(fn)),
      },
    },
    edit: async () => ({}),
  };
  const mockGuild = {
    id: G,
    name: 'G',
    members: {
      fetch: async (id) => ({
        id,
        user: { username: `User${id}`, displayAvatarURL: () => 'x' },
        roles: { cache: new Map() },
        joinedTimestamp: Date.now() - 86400_000,
      }),
    },
    channels: { cache: { get: () => ({ id: 'c1', send: async () => ({}), messages: { fetch: async () => mockMessage } }) } },
  };
  const mockClient = { user: { id: 'bot' }, guilds: { cache: { get: () => mockGuild } } };
  store.set('giveaways:active', { [`${G}_msgX`]: { ...afterJoin, ended: false } });
  const endRes = await gm.endGiveaway(mockClient, `${G}_msgX`);
  ok('endGiveaway → collects reaction participants (unified emoji)', endRes.winners.length === 1 && endRes.winners[0].id === 'u9');
  ok('endGiveaway → archived with dashboard fields', (() => { const ended = store.get('giveaways:ended'); return ended[`${G}_msgX`] && ended[`${G}_msgX`].status === 'ended' && ended[`${G}_msgX`].endedAt; })());

  console.log('boot healing');
  // 10. initGiveaways moves drifted ended records into the ended archive.
  store.set('giveaways:active', {
    [`${G}_drift`]: { guildId: G, messageId: 'drift', prize: 'old', ended: true, endTime: Date.now() - 1000 },
    [`${G}_live`]: { guildId: G, messageId: 'live', prize: 'live', ended: false, endTime: Date.now() + 1000 },
  });
  const healingClient = { user: { id: 'bot' }, guilds: { cache: { get: () => undefined } } };
  await gm.initGiveaways(healingClient);
  const activeAfter = store.get('giveaways:active');
  const endedAfter = store.get('giveaways:ended');
  ok('drifted ended record moved out of active doc', !activeAfter[`${G}_drift`] && !!activeAfter[`${G}_live`]);
  ok('drifted record archived with status ended + endedAt', endedAfter[`${G}_drift`] && endedAfter[`${G}_drift`].status === 'ended' && !!endedAfter[`${G}_drift`].endedAt);

  console.log('agent wiring (static)');
  // 11. Executor alias now resolves to the REAL action.
  const execSrc = fs.readFileSync(path.join(__dirname, '..', 'discord_bot', 'core', 'executor.js'), 'utf8');
  ok("executor alias creategiveaway → create_giveaway", /creategiveaway:\s*'create_giveaway'/.test(execSrc) && !/creategiveaway:\s*'start_giveaway'/.test(execSrc));

  // 12. Legacy actions: dashboard-shaped record + missing actions added.
  const caSrc = fs.readFileSync(path.join(__dirname, '..', 'discord_bot', 'actions', 'complete-actions.js'), 'utf8');
  ok("end_giveaway + list_giveaways actions exist", /end_giveaway: async/.test(caSrc) && /list_giveaways: async/.test(caSrc));
  ok("agent record carries id/status/hostId/hostTag", /status: 'active'/.test(caSrc) && /hostTag: msg\.author/.test(caSrc) && /g\.id = gMsg\.id/.test(caSrc));

  // 13. buildActions exposes the giveaway actions end-to-end.
  const { buildActions } = require('../discord_bot/actions/complete-actions');
  const tools = buildActions();
  ok('ActionTools exposes create_giveaway/end_giveaway/list_giveaways/reroll_giveaway', !!tools.create_giveaway && !!tools.end_giveaway && !!tools.list_giveaways && !!tools.reroll_giveaway);

  // 14. end_giveaway action ends an active giveaway by messageId.
  store.set('giveaways:active', { [`${G}_msgZ`]: { guildId: G, guildId2: undefined, messageId: 'msgZ', prize: 'Prize Z', participants: [], entryMode: 'reaction', ended: false, endTime: Date.now() + 3600_000 } });
  const resp = await tools.end_giveaway({ guildId: G, client: mockClient, author: { id: 'u1' } }, { messageId: 'msgZ' });
  ok('end_giveaway action → ends and reports winners line', typeof resp === 'string' && resp.includes('تم إنهاء السحب'));

  // 15. list_giveaways action lists the active giveaway.
  store.set('giveaways:active', { [`${G}_msgZ2`]: { guildId: G, messageId: 'msgZ2', prize: 'Prize L', participants: ['a', 'b'], entryMode: 'reaction', ended: false, endTime: Date.now() + 3600_000 } });
  const listResp = await tools.list_giveaways({ guildId: G });
  ok('list_giveaways action → lists active with prize', typeof listResp === 'string' && listResp.includes('Prize L'));

  // 16. scheduleGiveawayEnd validates inputs.
  ok('scheduleGiveawayEnd → false on missing ids', await gm.scheduleGiveawayEnd(mockClient, null, 'x', Date.now()) === false);

  console.log(`\n${passed} assertions passed${process.exitCode ? ' (WITH FAILURES)' : ''}`);
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e); process.exit(1); });
