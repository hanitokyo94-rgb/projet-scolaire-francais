'use strict';
// Sanity checks for the message→command alias bridge (run: node scripts/message-bridge-check.cjs)
process.env.REDIRECT_URI = 'https://example.space-z.ai/api/auth/discord/callback';

const assert = require('assert');
const bridge = require('../discord_bot/commands/message-bridge');
const gates = require('../discord_bot/commands/gates');
const { aiCreditsExhaustedMessage, errorNote } = require('../discord_bot/lib/error-notes');

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('  ✓', name); } else { fail++; console.log('  ✗', name); } };

// ── extractTrigger ──────────────────────────────────────────────────────────
const mkMsg = (content) => ({ content, client: { user: { id: '1268503538523181101' } } });

const t1 = bridge.extractTrigger(mkMsg('مصحف'));
ok('plain Arabic alias', t1 && t1.token === 'مصحف' && t1.argsStr === '');

const t2 = bridge.extractTrigger(mkMsg('<@1268503538523181101> مصحف'));
ok('mention prefix stripped', t2 && t2.token === 'مصحف');

const t3 = bridge.extractTrigger(mkMsg('!مصحف'));
ok('bang prefix stripped', t3 && t3.token === 'مصحف');

const t4 = bridge.extractTrigger(mkMsg('/quran 1 5'));
ok('slash prefix + args', t4 && t4.token === 'quran' && t4.argsStr === '1 5');

const t5 = bridge.extractTrigger(mkMsg('<@!1268503538523181101>'));
ok('bare mention → no trigger', t5 === null);

const t6 = bridge.extractTrigger(mkMsg('مصحفين'));
ok('no word-boundary false positive', t6 && t6.token === 'مصحفين');

const t7 = bridge.extractTrigger(mkMsg('ban @user spamming the chat'));
ok('english cmd + multiword args', t7 && t7.token === 'ban' && t7.argsStr === '@user spamming the chat');

const t8 = bridge.extractTrigger(mkMsg('خروج كلهم'));
ok('first token only', t8 && t8.token === 'خروج' && t8.argsStr === 'كلهم');

// ── resolveCommandEntry: Arabic aliases ─────────────────────────────────────
const cfg = { commands: [
  { id: 'quran', name: 'quran', enabled: true, aliases: ['مصحف', 'قران'] },
  { id: 'ban', name: 'ban', enabled: true, aliases: ['بان'] },
]};
ok('resolve by Arabic alias', gates.resolveCommandEntry(cfg, 'مصحف')?.id === 'quran');
ok('resolve by second Arabic alias', gates.resolveCommandEntry(cfg, 'قران')?.id === 'quran');
ok('resolve case-insensitive alias', gates.resolveCommandEntry(cfg, 'BAN')?.id === 'ban');
ok('resolve by base name', gates.resolveCommandEntry(cfg, 'quran')?.id === 'quran');

// ── Arabic aliases are skipped for slash registration but don't break it ────
const defs = [{ id: 'quran', name: 'quran', registration: () => ({ name: 'quran', description: 'd', options: [] }) }];
const payload = gates.buildGuildRegistrationPayload(defs, cfg);
ok('payload valid with Arabic aliases', gates.validateRegistrationPayload(payload).length === 0);
ok('base still registered', payload.some((p) => p.name === 'quran'));

// ── options shim ────────────────────────────────────────────────────────────
const banDef = {
  registration: () => ({ name: 'ban', description: 'd', options: [
    { type: 6, name: 'member', required: true },                    // USER
    { type: 3, name: 'reason', required: false },                   // STRING
    { type: 4, name: 'delete_days', required: false },              // INTEGER
  ]}),
};
const msg = mkMsg('ban @user spamming the chat 2');
msg.mentions = { members: { get: (id) => ({ id, user: { id } }) }, users: { get: (id) => ({ id }) } };
const USER_ID = '555000000000000009';
const opts = bridge.buildOptionsShim(banDef, `<@${USER_ID}> spamming the chat 2`, msg);
ok('member mention resolved', opts.getUser('member')?.id === USER_ID);
ok('reason takes rest', opts.getString('reason') === 'spamming the chat');
ok('integer parsed', opts.getInteger('delete_days') === 2);

const quranDef = {
  registration: () => ({ name: 'quran', description: 'd', options: [
    { type: 4, name: 'surah', required: false },
    { type: 4, name: 'ayah', required: false },
  ]}),
};
const q = bridge.buildOptionsShim(quranDef, '2 255', mkMsg('x'));
ok('quran surah=2', q.getInteger('surah') === 2);
ok('quran ayah=255', q.getInteger('ayah') === 255);

const q2 = bridge.buildOptionsShim(quranDef, '', mkMsg('x'));
ok('missing options → null', q2.getInteger('surah') === null);

// quoted reason (no trailing int — reservation must not eat the string)
const o3 = bridge.buildOptionsShim(banDef, `"${USER_ID}" "سبب الحظر التجريبي"`, msg);
ok('quoted string one token', o3.getString('reason') === 'سبب الحظر التجريبي');
ok('quoted reason keeps int-less tail', o3.getString('reason').includes('التجريبي'));

// channel/role resolution
const chanDef = { registration: () => ({ name: 'x', description: 'd', options: [
  { type: 7, name: 'channel' }, { type: 8, name: 'role' },
]})};
const guild = {
  channels: { cache: { get: (id) => (id === '111000000000000001' ? { id, name: 'general' } : null), find: (fn) => (fn({ name: 'general' }) ? { name: 'general' } : null) } },
  roles: { cache: { get: (id) => (id === '222000000000000002' ? { id, name: 'mods' } : null), find: (fn) => (fn({ name: 'mods' }) ? { name: 'mods' } : null) } },
};
const m2 = mkMsg('x'); m2.guild = guild;
const o4 = bridge.buildOptionsShim(chanDef, '<#111000000000000001> <@&222000000000000002>', m2);
ok('channel mention', o4.getChannel('channel')?.id === '111000000000000001');
ok('role mention', o4.getRole('role')?.id === '222000000000000002');
ok('channel by plain name', bridge.buildOptionsShim(chanDef, 'general', m2).getChannel('channel')?.name === 'general');

// ── error notes ─────────────────────────────────────────────────────────────
const note = aiCreditsExhaustedMessage();
console.log('\n--- 505 note preview ---\n' + note + '\n------------------------');
ok('505 line', note.startsWith('505 no have credits'));
ok('docs link uses REDIRECT_URI origin', note.includes('https://example.space-z.ai/docs/errors#err-505'));
ok('-# subtext footer', note.includes('-# For more details, please visit the page [Expired balance]'));

const n2 = errorNote('403 missing perms', 'err-403', 'Missing permissions');
ok('generic note works', n2.includes('/docs/errors#err-403'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
