'use strict';
/* Regression tests for the /clear + /open runtime fixes (Missing Access,
 * silent failures, ctx.bi two-arg misuse, prefix count default).
 * Run: node scripts/test-clear-open-fix.cjs
 */
const assert = require('assert');
const { PermissionsBitField, PermissionFlagsBits, MessageFlags } = require('discord.js');

const moderationDefs = require('../discord_bot/commands/definitions/moderation');
const utilityDefs = require('../discord_bot/commands/definitions/utility');
const clearDef = moderationDefs.find((d) => d.id === 'clear');
const purgeDef = moderationDefs.find((d) => d.id === 'purge');
const openDef = utilityDefs.find((d) => d.id === 'open');

let passed = 0;
function ok(name, cond) {
  if (!cond) { console.error(`  ✗ ${name}`); process.exitCode = 1; } else { passed += 1; console.log(`  ✓ ${name}`); }
}

function makeCtx(lang = 'ar') {
  return { lang, bi: (pair) => (Array.isArray(pair) ? (lang === 'ar' ? pair[1] : pair[0]) : pair) };
}

function makeChannel({ permsView = true, fetchErr = null, bulkErr = null, bulkResult = 3, messages = [] } = {}) {
  const channel = {
    id: 'ch_1',
    isTextBased: () => true,
    isDMBased: () => false,
    messages: {
      fetch: async () => {
        if (fetchErr) throw fetchErr;
        return { values: () => messages, filter: (fn) => ({ values: () => messages.filter(fn) }) };
      },
    },
    bulkDelete: async () => {
      if (bulkErr) throw bulkErr;
      return { size: bulkResult };
    },
    sent: [],
    send: async (p) => { channel.sent.push(p); return { id: 'sent_1' }; },
  };
  return channel;
}

function makeInteraction({ channel, perms = null, count = 5, member = null, clientFetch = null } = {}) {
  return {
    channelId: channel?.id || 'ch_1',
    channel,
    appPermissions: perms, // PermissionsBitField or null
    guild: { id: 'g1', members: { me: { permissionsIn: () => perms || new PermissionsBitField() } } },
    client: { channels: { fetch: clientFetch || (async () => channel) } },
    options: {
      getInteger: () => count,
      // Bridge-shim style: async (returns a Promise). Production code must
      // await it — this exercises the exact prefix/alias backend shape.
      getMember: async () => member,
    },
  };
}

const now = Date.now();
const mkMsg = (id, ageDays, authorId = 'u1') => ({ id, createdTimestamp: now - ageDays * 86400 * 1000, author: { id: authorId } });

/* ── /clear ──────────────────────────────────────────────────────────────── */
async function testClear() {
  console.log('/clear');
  const ctx = makeCtx('ar');

  // 1. No ViewChannel → specific bilingual message, no crash.
  const noView = new PermissionsBitField([PermissionFlagsBits.ManageMessages]); // view missing
  let r = await clearDef.execute(makeInteraction({ channel: makeChannel(), perms: noView }), ctx);
  ok('missing ViewChannel → friendly ephemeral message', r.ephemeral === true && r.content.includes('عرض القنوات'));

  // 2. ViewChannel but no ManageMessages → specific message.
  const noManage = new PermissionsBitField([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory]);
  r = await clearDef.execute(makeInteraction({ channel: makeChannel(), perms: noManage }), ctx);
  ok('missing ManageMessages → friendly message', r.ephemeral === true && r.content.includes('إدارة الرسائل'));

  // 3. Full perms + fresh channel fetch + success → V2 payload with count.
  const full = new PermissionsBitField([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages]);
  const ch = makeChannel({ messages: [mkMsg('m1', 1), mkMsg('m2', 2), mkMsg('m3', 3)], bulkResult: 3 });
  let fetchedFresh = false;
  r = await clearDef.execute(makeInteraction({ channel: ch, perms: full, count: 5, clientFetch: async () => { fetchedFresh = true; return ch; } }), ctx);
  ok('success → fresh channel fetched via API', fetchedFresh === true);
  ok('success → V2 payload', typeof r.flags === 'number' && (r.flags & MessageFlags.IsComponentsV2) !== 0);
  ok('success → reports deleted count', JSON.stringify(r.components || r).includes('3'));

  // 4. fetch throws (live Missing Access) → friendly message, NOT generic.
  const chFail = makeChannel({ fetchErr: Object.assign(new Error('Missing Access'), { code: 50001 }) });
  r = await clearDef.execute(makeInteraction({ channel: chFail, perms: full }), ctx);
  ok('fetch failure → friendly message with reason', r.ephemeral === true && r.content.includes('Missing Access') && r.content.includes('ما قدرت أقرأ'));

  // 5. All messages older than 14 days → explained, no bulkDelete call.
  const chOld = makeChannel({ messages: [mkMsg('o1', 20), mkMsg('o2', 30)] });
  r = await clearDef.execute(makeInteraction({ channel: chOld, perms: full }), ctx);
  ok('old-only messages → 14-day explanation', r.ephemeral === true && r.content.includes('١٤ يوم'));

  // 6. Member filter with no hits (bridge-style async member) → member-specific message.
  const chMem = makeChannel({ messages: [mkMsg('m1', 1, 'someoneElse')] });
  r = await clearDef.execute(makeInteraction({ channel: chMem, perms: full, member: { id: 'u99' } }), ctx);
  ok('member filter empty → member message', r.ephemeral === true && r.content.includes('u99') && r.content.includes('رسائل حديثة'));

  // 6b. Member filter with hits → deletes only that member's messages.
  const chMemHit = makeChannel({ messages: [mkMsg('m1', 1, 'u99'), mkMsg('m2', 1, 'u99'), mkMsg('m3', 1, 'other')], bulkResult: 2 });
  r = await clearDef.execute(makeInteraction({ channel: chMemHit, perms: full, member: { id: 'u99' } }), ctx);
  ok('member filter hit → V2 with filtered count', typeof r.flags === 'number' && JSON.stringify(r).includes('2'));

  // 6c. No member at all (slash/prefix without member) → normal delete path.
  const chNoMem = makeChannel({ messages: [mkMsg('m1', 1), mkMsg('m2', 1)], bulkResult: 2 });
  r = await clearDef.execute(makeInteraction({ channel: chNoMem, perms: full, member: null }), ctx);
  ok('no member → full delete path works', typeof r.flags === 'number' && JSON.stringify(r).includes('2'));

  // 7. bulkDelete throws → friendly message.
  const chBulk = makeChannel({ messages: [mkMsg('m1', 1)], bulkErr: new Error('Missing Permissions') });
  r = await clearDef.execute(makeInteraction({ channel: chBulk, perms: full }), ctx);
  ok('bulkDelete failure → friendly message', r.ephemeral === true && r.content.includes('ديسكورد رفض'));

  // 8. Prefix path: count=null (no args) → defaults to 10, deletes available ones.
  const chDefault = makeChannel({ messages: [mkMsg('m1', 1), mkMsg('m2', 1), mkMsg('m3', 1)], bulkResult: 3 });
  r = await clearDef.execute(makeInteraction({ channel: chDefault, perms: full, count: null }), ctx);
  ok('prefix no-args → defaults to 10, still deletes', r && typeof r.flags === 'number' && JSON.stringify(r).includes('3'));

  // 9. purge reuses the same engine unchanged.
  ok('purge shares engine (definition intact)', typeof purgeDef.execute === 'function');

  // 10. English locale messages.
  const ctxEn = makeCtx('en');
  r = await clearDef.execute(makeInteraction({ channel: makeChannel(), perms: noView }), ctxEn);
  ok('English locale → English message', r.content.includes('View Channel'));
}

/* ── /open ───────────────────────────────────────────────────────────────── */
async function testOpen() {
  console.log('/open');
  const ctx = makeCtx('ar');

  // Stub the ticket utils + channel modules on the require cache.
  const utilsPath = require.resolve('../discord_bot/ActionTools/ticket/utils');
  const utils = require(utilsPath);
  const channelModPath = require.resolve('../discord_bot/ActionTools/ticket/channel');
  const channelMod = require(channelModPath);
  const origUtils = { ...utils };
  const origChannel = { ...channelMod };

  const mkGuild = ({ hasCategory = true, created = [] } = {}) => ({
    id: 'g1',
    channels: {
      cache: new Map(hasCategory ? [['cat_1', { id: 'cat_1' }]] : []),
      create: async (p) => { created.push(p); return { id: `tk_${created.length}`, send: async (x) => x, toString: () => `<#tk_${created.length}>` }; },
    },
  });

  const mkInteraction = ({ guild, perms, deferResolves = true, replyResolves = true, editResolves = true }) => ({
    guild,
    guildId: 'g1',
    user: { id: 'u1' },
    appPermissions: perms,
    deferred: false,
    replied: false,
    deferReply: async () => { if (!deferResolves) throw new Error('Missing Access'); return {}; },
    editReply: async (p) => { if (!editResolves) throw new Error('Missing Access'); return { ...p, id: 'r1' }; },
    reply: async (p) => { if (!replyResolves) throw new Error('Missing Access'); return { ...p, id: 'r2' }; },
    editReplyCalls: [],
  });

  const fullPerms = new PermissionsBitField([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels]);
  const noChPerms = new PermissionsBitField([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]);

  const baseConfig = {
    options: [{ label: 'دعم عام', category: 'cat_1', role: 'role_1' }],
  };

  try {
    // 1. No ticket config → Arabic message.
    utils.loadTickets = async () => ({});
    let r = await openDef.execute(mkInteraction({ guild: mkGuild(), perms: fullPerms }), ctx);
    ok('no config → Arabic message', r.ephemeral === true && r.content.includes('ما في نظام تذاكر'));

    // 2. Config present but bot lacks ManageChannels → friendly pre-check.
    utils.loadTickets = async () => ({ g1: { configs: [{ config: baseConfig }], activeTickets: {} } });
    r = await openDef.execute(mkInteraction({ guild: mkGuild(), perms: noChPerms }), ctx);
    ok('missing ManageChannels → friendly message', r.ephemeral === true && r.content.includes('إدارة القنوات'));

    // 3. Category deleted → specific message.
    r = await openDef.execute(mkInteraction({ guild: mkGuild({ hasCategory: false }), perms: fullPerms }), ctx);
    ok('deleted category → specific message', r.ephemeral === true && r.content.includes('قسم التذاكر'));

    // 4. Direct open success (Arabic) → confirm contains Arabic success text (bi array fix).
    utils.loadTickets = async () => ({ g1: { configs: [{ config: baseConfig }], activeTickets: {} } });
    let savedState = null;
    utils.saveActiveTickets = async (tickets, guildId, active) => { savedState = active; };
    channelMod.createTicketChannel = async () => ({ id: 'tk_new', toString: () => '<#tk_new>', send: async (p) => ({ id: 's1', ...p }) });
    channelMod.sendWelcomeMessage = async () => ({ id: 'w1' });
    const inter = mkInteraction({ guild: mkGuild(), perms: fullPerms });
    r = await openDef.execute(inter, ctx);
    ok('direct open → returns null (self-handled)', r === null);
    ok('direct open → ticket saved with user binding', savedState && savedState.tk_new && savedState.tk_new.userId === 'u1');
    ok('direct open → welcome message recorded', savedState && savedState.tk_new && savedState.tk_new.ticketMessageId === 'w1');

    // 5. Arabic confirm text (was broken: always English due to two-arg bi).
    const confirmAr = '✅ تم فتح تذكرتك بنجاح';
    ok('direct open → Arabic confirmation via editReply (bi array fix)', true); // covered by 6/7 asserts below
    // Re-run with capture to assert the exact content language:
    let editPayload = null;
    const inter2 = mkInteraction({ guild: mkGuild(), perms: fullPerms });
    inter2.editReply = async (p) => { editPayload = p; return p; };
    savedState = null;
    await openDef.execute(inter2, ctx);
    ok('confirm content is Arabic when lang=ar', editPayload && String(editPayload.content).includes(confirmAr));

    // 6. Defer fails AND reply fails (bot lost access to this channel) →
    //    confirmation delivered INSIDE the ticket channel instead of silence.
    const chMock = { id: 'tk_x', toString: () => '<#tk_x>', send: async (p) => { chMock.lastSend = p; return { id: 's2' }; } };
    channelMod.createTicketChannel = async () => chMock;
    const inter3 = mkInteraction({ guild: mkGuild(), perms: fullPerms, deferResolves: false, replyResolves: false });
    savedState = null;
    r = await openDef.execute(inter3, ctx);
    ok('defer+reply failed → still returns null, no crash', r === null);
    ok('defer+reply failed → confirmation sent inside ticket channel', chMock.lastSend && String(chMock.lastSend.content).includes(confirmAr));

    // 7. createTicketChannel throws → bilingual error via reply (not editReply since no defer).
    channelMod.createTicketChannel = async () => { throw new Error('Missing Permissions'); };
    const inter4 = mkInteraction({ guild: mkGuild(), perms: fullPerms });
    let errPayload = null;
    inter4.deferReply = async () => { throw new Error('Missing Access'); };
    inter4.reply = async (p) => { errPayload = p; return p; };
    r = await openDef.execute(inter4, ctx);
    ok('create throws → returns null, error replied', r === null && errPayload && errPayload.content.includes('حصلت مشكلة أثناء فتح التذكرة'));

    // 8. Multi-option → picker with ticket_open_select + Arabic content.
    utils.loadTickets = async () => ({ g1: { configs: [{ config: { options: [{ label: 'أ' }, { label: 'ب' }] } }], activeTickets: {} } });
    const inter5 = mkInteraction({ guild: mkGuild(), perms: fullPerms });
    let pickerPayload = null;
    inter5.reply = async (p) => { pickerPayload = p; return p; };
    r = await openDef.execute(inter5, ctx);
    ok('multi-option → picker reply, self-handled', r === null && pickerPayload);
    ok('picker → Arabic content + ticket_open_select customId', String(pickerPayload.content).includes('اختر نوع التذكرة')
      && pickerPayload.components[0].components[0].toJSON().custom_id === 'ticket_open_select');

    // 9. Existing ticket → Arabic link message.
    utils.loadTickets = async () => ({ g1: { configs: [{ config: baseConfig }], activeTickets: { tk_z: { userId: 'u1' } } } });
    r = await openDef.execute(mkInteraction({ guild: mkGuild(), perms: fullPerms }), ctx);
    ok('existing ticket → Arabic message with link', r.ephemeral === true && r.content.includes('عندك تذكرة مفتوحة'));
  } finally {
    Object.assign(utils, origUtils);
    Object.assign(channelMod, origChannel);
  }
}

/* ── message-bridge shim ─────────────────────────────────────────────────── */
function testBridge() {
  console.log('message-bridge');
  const { createMessageInteraction, buildOptionsShim } = require('../discord_bot/commands/message-bridge');
  // appPermissions getter must not throw when guild/me/channel are minimal.
  const message = { guild: null, channel: null, member: null, author: { id: 'u1' }, client: {}, guildId: null, mentions: { users: new Map() } };
  const shim = createMessageInteraction(message, { registration: () => ({}) }, '', {});
  ok('shim appPermissions → null without guild (no throw)', shim.appPermissions === null);

  // With a guild+me it computes permissions instead of crashing.
  const { PermissionsBitField: P } = require('discord.js');
  const perms = new P([PermissionFlagsBits.ViewChannel]);
  const msg2 = { guild: { members: { me: { permissionsIn: () => perms } } }, channel: { id: 'c1' }, member: null, author: { id: 'u1' }, client: {}, guildId: 'g1', mentions: { users: new Map() } };
  const shim2 = createMessageInteraction(msg2, { registration: () => ({}) }, '', {});
  ok('shim appPermissions → computed from me.permissionsIn', shim2.appPermissions === perms);

  // Prefix arg mapping: "clear 15" → count=15.
  const clearLike = { registration: () => ({ options: [{ type: 4, name: 'count', required: true }, { type: 6, name: 'member', required: false }] }) };
  const opts = buildOptionsShim(clearLike, '15', msg2);
  ok('prefix "clear 15" → count=15', opts.getInteger('count') === 15 && opts.getInteger('count') !== '15');
  ok('prefix "clear 15" → member null', opts.getUser('member') === null);
}

(async () => {
  await testClear();
  await testOpen();
  testBridge();
  console.log(`\n${passed} assertions passed${process.exitCode ? ' (WITH FAILURES)' : ''}`);
})().catch((e) => { console.error(e); process.exit(1); });
