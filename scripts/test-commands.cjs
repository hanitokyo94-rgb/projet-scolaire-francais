'use strict';
// ─── scripts/test-commands.cjs ───────────────────────────────────────────────
// Full offline test suite for the dashboard-driven slash-command system:
//   1. Shared catalog integrity (JS ⇄ TS sync, unique ids, renames applied)
//   2. Bot definitions ⇄ catalog parity + registration payload validation
//   3. Pure gate logic (channels / roles / cooldown / aliases)
//   4. End-to-end dispatcher flow with a fake interaction + fake repos
//      (disabled / channel-block / role-gate / permission / cooldown / usage)
// Run: node scripts/test-commands.cjs

const assert = require('node:assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { passed++; console.log(`  ✅ ${name}`); })
    .catch((e) => { failed++; failures.push(name); console.error(`  ❌ ${name}\n     ${e.message}`); });
}

// ─── Stub services/db BEFORE any bot module is required (require-cache magic) ─
const dbPath = require.resolve(path.join(ROOT, 'discord_bot/services/db.js'));
const mockRepos = {
  jsonDocumentRepo: {
    getOrDefault: async (_ns, _guildId, fallback) => mockRepos.__currentDoc ?? fallback,
    save: async (_ns, _guildId, doc) => { mockRepos.__saved = doc; mockRepos.__saveCalls++; },
  },
  guildSettingsRepo: { getByGuildId: async () => ({ language: 'ar' }) },
  subscriptionRepo: { getByGuildId: async () => null },
  levelRepo: { getByGuildId: async () => ({}), getByUserId: async () => null },
  warnRepo: { add: async () => {}, getByGuildId: async () => [] },
};
mockRepos.__saveCalls = 0;
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true, exports: {
    initDb: async () => mockRepos,
    getRepos: () => mockRepos,
  },
};

const gates = require(path.join(ROOT, 'discord_bot/commands/gates.js'));
const { PermissionFlagsBits } = require('discord.js');
const commands = require(path.join(ROOT, 'discord_bot/commands/index.js'));

// ─── Fake interaction factory ────────────────────────────────────────────────
function fakeInteraction({ name = 'botinfo', userId = 'u1', guildId = 'g1', channelId = 'ch1', roles = [], permissions = new Set([PermissionFlagsBits.SendMessages, PermissionFlagsBits.ViewChannel]) } = {}) {
  const calls = { reply: [], editReply: [], followUp: [] };
  const member = {
    user: { id: userId, tag: 'tester', username: 'tester', displayAvatarURL: () => 'http://x/y.png', createdTimestamp: 0, bot: false },
    displayName: 'tester',
    permissions: { has: (flag) => permissions.has(flag) },
    permissionsIn: () => ({ has: (flag) => permissions.has(flag) }),
    roles: { cache: new Map(roles.map((r) => [r, {}])), highest: { comparePositionTo: () => 1 } },
  };
  const interaction = {
    commandName: name,
    guild: { id: guildId, name: 'Test Guild', members: { me: { permissions: { has: () => true }, permissionsIn: () => ({ has: () => true }), roles: { highest: { comparePositionTo: () => 1 } } } } },
    channelId,
    channel: { id: channelId },
    member,
    user: { id: userId, tag: 'tester', username: 'tester' },
    client: { user: { id: 'bot', displayAvatarURL: () => 'http://x/y.png' }, guilds: { cache: new Map() }, ws: { ping: 42 } },
    options: { getMember: async () => null, getString: () => null, getInteger: () => null },
    inGuild: () => true,
    deferred: false,
    replied: false,
    reply: async (p) => { calls.reply.push(p); interaction.replied = true; return { react: async () => {} }; },
    editReply: async (p) => { calls.editReply.push(p); return { react: async () => {} }; },
    followUp: async (p) => { calls.followUp.push(p); return { react: async () => {} }; },
    deleteReply: async () => {},
  };
  return { interaction, calls };
}

function replyContent(calls) {
  const first = calls.reply[0] || calls.editReply[0] || calls.followUp[0];
  return first ? (first.content || (first.embeds && first.embeds.length ? '(embed)' : '')) : '';
}

async function main() {
  console.log('\n════ 1) Shared catalog integrity ════');
  // import() (not require) — same ESM instance the engine loads, avoids the
  // Node require-ESM race when both fire concurrently.
  const shared = await import(path.join(ROOT, 'shared/config/commands-defaults.js'));
  const defaults = shared.defaultCommandsSettings();

  await test('catalog has 27 commands (simple, administrative and general only)', () => {
    assert.strictEqual(defaults.commands.length, 27);
  });
  await test('unique ids and names', () => {
    const ids = new Set(defaults.commands.map((c) => c.id));
    const names = new Set(defaults.commands.map((c) => c.name));
    assert.strictEqual(ids.size, 27);
    assert.strictEqual(names.size, 27);
  });
  await test('novelty/trivial commands removed (ask, fun, economy)', () => {
    const names = defaults.commands.map((c) => c.name);
    for (const gone of ['ask', 'meme', '8ball', 'coinflip', 'rps', 'daily', 'balance']) {
      assert.ok(!names.includes(gone), `should be removed: ${gone}`);
    }
  });
  await test('renames applied: /server + /user exist, old names gone', () => {
    const names = defaults.commands.map((c) => c.name);
    assert.ok(names.includes('server') && names.includes('user'));
    assert.ok(!names.includes('serverinfo') && !names.includes('userinfo'));
  });
  await test('new commands registered in catalog', () => {
    const names = defaults.commands.map((c) => c.name);
    for (const n of ['unban', 'untimeout', 'lock', 'unlock', 'addrole', 'removerole', 'nick', 'say', 'botinfo', 'help']) {
      assert.ok(names.includes(n), `missing: ${n}`);
    }
  });
  await test('TS and JS catalogs are in sync (ids + order)', async () => {
    const fs = require('node:fs');
    const ts = fs.readFileSync(path.join(ROOT, 'shared/config/commands-defaults.ts'), 'utf8');
    const tsIds = [...ts.matchAll(/\{ id: "([a-z0-9]+)"/g)].map((m) => m[1]);
    const jsIds = defaults.commands.map((c) => c.id);
    assert.deepStrictEqual(tsIds, jsIds);
  });
  await test('mergeCommandsSettings applies stored overrides (merge layer keeps ≤20 aliases)', () => {
    const merged = shared.mergeCommandsSettings({
      commands: [{ id: 'ban', enabled: false, aliases: ['حظر', 'BAN 2', 'x'.repeat(40), 'y', 'z', 'w'], cooldownSeconds: 99999 }],
    });
    const ban = merged.commands.find((c) => c.id === 'ban');
    assert.strictEqual(ban.enabled, false);
    assert.strictEqual(ban.cooldownSeconds, 3600);
    assert.ok(ban.aliases.length <= 20);
    assert.ok(!merged.commands.some((c) => c.id === 'userinfo'));
  });

  console.log('\n════ 2) Definitions ⇄ catalog parity + payload validation ════');
  await test('shared catalog loaded by engine', async () => {
    // Retry until the engine's ESM dynamic import resolved.
    for (let i = 0; i < 40; i++) {
      const cfg = await commands.loadCommandConfig('warmup');
      if (cfg.commands.length === 27) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error('engine did not pick up the shared catalog');
  });
  await test('every catalog id has a definition and vice versa', () => {
    const defIds = new Set(commands.DEFINITIONS.map((d) => d.id));
    const catIds = new Set(defaults.commands.map((c) => c.id));
    assert.strictEqual(defIds.size, catIds.size);
    for (const id of catIds) assert.ok(defIds.has(id), `catalog id without definition: ${id}`);
  });
  await test('all registration payloads pass Discord limits', () => {
    for (const def of commands.DEFINITIONS) {
      const problems = gates.validateRegistrationPayload([def.registration()]);
      assert.deepStrictEqual(problems, [], `${def.id}: ${problems.join('; ')}`);
    }
  });
  await test('every definition has execute + valid category', () => {
    const cats = new Set(['moderation', 'utility', 'leveling', 'music']);
    for (const d of commands.DEFINITIONS) {
      assert.strictEqual(typeof d.execute, 'function', `${d.id}.execute missing`);
      assert.ok(cats.has(d.category), `${d.id}: bad category ${d.category}`);
      assert.strictEqual(d.name, d.id);
    }
  });

  console.log('\n════ 3) Pure gate logic ════');
  await test('resolveCommandEntry: primary name and alias', () => {
    const config = { commands: [{ id: 'ban', name: 'ban', aliases: ['حظر'] }] };
    assert.strictEqual(gates.resolveCommandEntry(config, 'ban').id, 'ban');
    assert.strictEqual(gates.resolveCommandEntry(config, 'حظر').id, 'ban');
    assert.strictEqual(gates.resolveCommandEntry(config, 'nope'), null);
  });
  await test('channel gate: allowlist > blocklist > default-open', () => {
    const e = { enabledChannels: ['a'], disabledChannels: [] };
    assert.ok(gates.checkChannelGate(e, 'a'));
    assert.ok(!gates.checkChannelGate(e, 'b'));
    const e2 = { enabledChannels: [], disabledChannels: ['x'] };
    assert.ok(!gates.checkChannelGate(e2, 'x'));
    assert.ok(gates.checkChannelGate(e2, 'y'));
  });
  await test('role gate: allowlist wins, blocklist blocks, default-open', () => {
    assert.ok(gates.checkRoleGate({ enabledRoles: ['r1'], disabledRoles: [] }, ['r1']));
    assert.ok(!gates.checkRoleGate({ enabledRoles: ['r1'], disabledRoles: [] }, ['r2']));
    assert.ok(!gates.checkRoleGate({ enabledRoles: [], disabledRoles: ['r9'] }, ['r1', 'r9']));
    assert.ok(gates.checkRoleGate({ enabledRoles: [], disabledRoles: [] }, []));
  });
  await test('cooldown blocks then expires', () => {
    const map = new Map();
    const t0 = 1_000_000;
    assert.deepStrictEqual(gates.checkCooldown(map, 'k', 30, t0), { allowed: true, remainingMs: 0 });
    const blocked = gates.checkCooldown(map, 'k', 30, t0 + 10_000);
    assert.strictEqual(blocked.allowed, false);
    assert.strictEqual(blocked.remainingMs, 20_000);
    assert.deepStrictEqual(gates.checkCooldown(map, 'k', 30, t0 + 30_000), { allowed: true, remainingMs: 0 });
    assert.deepStrictEqual(gates.checkCooldown(map, 'k', 0, t0), { allowed: true, remainingMs: 0 });
  });
  await test('sanitizeAlias: legal names only, no collisions, arabic rejected', () => {
    const taken = new Set(['ban']);
    assert.strictEqual(gates.sanitizeAlias('Ban2', taken, new Set()), 'ban2');
    assert.strictEqual(gates.sanitizeAlias('BAN 2', taken, new Set()), 'ban_2');
    assert.strictEqual(gates.sanitizeAlias('حظر', taken, new Set()), null);
    assert.strictEqual(gates.sanitizeAlias('ban', taken, new Set()), null); // collision
    assert.strictEqual(gates.sanitizeAlias('a'.repeat(33), taken, new Set()), null);
    assert.strictEqual(gates.sanitizeAlias('has space!', taken, new Set()), null);
  });
  await test('guild payload includes sanitized aliases (max 3)', () => {
    const defs = [{ id: 'ban', name: 'ban', registration: () => ({ name: 'ban', description: 'd', options: [] }) }];
    const config = { commands: [{ id: 'ban', aliases: ['BAN 2', 'bn', 'حظر', 'fourth', 'fifth'] }] };
    const payload = gates.buildGuildRegistrationPayload(defs, config);
    const names = payload.map((p) => p.name);
    assert.deepStrictEqual(names.sort(), ['ban', 'ban_2', 'bn'].sort());
  });

  console.log('\n════ 4) End-to-end dispatcher (fake interaction + fake repos) ════');
  const doc = { commands: defaults.commands.map((c) => ({ ...c })) };
  mockRepos.__currentDoc = doc;
  const setCmd = (id, patch) => { Object.assign(doc.commands.find((c) => c.id === id), patch); commands.invalidateCommandConfig('g1'); };

  await test('happy path: /botinfo executes and replies with embed', async () => {
    const { interaction, calls } = fakeInteraction({ name: 'botinfo' });
    await commands.handleCommandInteraction(interaction);
    assert.strictEqual(calls.reply.length, 1);
    assert.ok(calls.reply[0].embeds?.length, 'expected embed reply');
  });
  await test('disabled command is blocked with dashboard message', async () => {
    setCmd('kick', { enabled: false });
    const { interaction, calls } = fakeInteraction({ name: 'kick' });
    await commands.handleCommandInteraction(interaction);
    assert.ok(calls.reply.length === 1 && calls.reply[0].flags === 64, 'expected ephemeral block');
    assert.ok(/معطّل|disabled/i.test(replyContent(calls)));
  });
  await test('channel blocklist blocks the command', async () => {
    setCmd('botinfo', { enabled: true, disabledChannels: ['ch1'] });
    const { interaction, calls } = fakeInteraction({ name: 'botinfo' });
    await commands.handleCommandInteraction(interaction);
    assert.ok(/القناة|channel/i.test(replyContent(calls)));
  });
  await test('role allowlist blocks non-members and passes members', async () => {
    setCmd('avatar', { enabledRoles: ['r2'], disabledChannels: [] });
    const blocked = fakeInteraction({ name: 'avatar', roles: ['r1'] });
    await commands.handleCommandInteraction(blocked.interaction);
    assert.ok(/رتبة|role/i.test(replyContent(blocked.calls)));
    const allowed = fakeInteraction({ name: 'avatar', roles: ['r2'] });
    await commands.handleCommandInteraction(allowed.interaction);
    assert.ok(allowed.calls.reply[0].embeds?.length, 'expected embed for allowed member');
  });
  await test('requiredPermission from dashboard is enforced', async () => {
    setCmd('purge', { requiredPermission: 'Administrator' });
    const denied = fakeInteraction({ name: 'purge', permissions: new Set([PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewChannel]) });
    await commands.handleCommandInteraction(denied.interaction);
    assert.ok(/Administrator/.test(replyContent(denied.calls)));
    const allowed = fakeInteraction({ name: 'purge', permissions: new Set([PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewChannel]) });
    await commands.handleCommandInteraction(allowed.interaction);
    // Gates passed → reached the definition itself (no "need permission" message).
    assert.ok(!/Administrator/.test(replyContent(allowed.calls)));
  });
  await test('cooldown blocks rapid repeat invocations', async () => {
    setCmd('botinfo', { disabledChannels: [], cooldownSeconds: 60 });
    const a = fakeInteraction({ name: 'botinfo', userId: 'cool_user' });
    await commands.handleCommandInteraction(a.interaction);
    assert.strictEqual(a.calls.reply.length, 1);
    const b = fakeInteraction({ name: 'botinfo', userId: 'cool_user' });
    await commands.handleCommandInteraction(b.interaction);
    assert.ok(/استنى|Slow down/i.test(replyContent(b.calls)));
    const other = fakeInteraction({ name: 'botinfo', userId: 'another_user' });
    await commands.handleCommandInteraction(other.interaction);
    assert.strictEqual(other.calls.reply.length, 1);
    setCmd('botinfo', { cooldownSeconds: 3 });
  });
  await test('usage counters flushed to the dashboard document', async () => {
    // Fresh guild + fresh doc → deterministic counters.
    mockRepos.__currentDoc = { commands: defaults.commands.map((c) => ({ ...c, usage7d: 5, usage30d: 50 })) };
    commands.invalidateCommandConfig('g_usage');
    const { interaction } = fakeInteraction({ name: 'botinfo', userId: 'usage_user', guildId: 'g_usage' });
    await commands.handleCommandInteraction(interaction);
    mockRepos.__saveCalls = 0;
    mockRepos.__saved = null;
    await commands.flushUsage();
    assert.ok(mockRepos.__saveCalls >= 1, 'expected a save');
    const saved = mockRepos.__saved.commands.find((c) => c.id === 'botinfo');
    assert.strictEqual(saved.usage7d, 6);
    assert.strictEqual(saved.usage30d, 51);
    mockRepos.__currentDoc = doc;
  });
  await test('unknown command name is rejected safely', async () => {
    const { interaction, calls } = fakeInteraction({ name: 'hax' });
    await commands.handleCommandInteraction(interaction);
    assert.strictEqual(calls.reply.length, 1);
  });
  await test('IPC handleCommandsUpdate invalidates cache and re-syncs', async () => {
    setCmd('kick', { enabled: true });
    await commands.handleCommandsUpdate({ guilds: { cache: new Map() } }, 'g1');
    const { interaction, calls } = fakeInteraction({ name: 'kick', permissions: new Set([PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ViewChannel]) });
    await commands.handleCommandInteraction(interaction);
    // The disabled-block message is gone — we reached the definition itself.
    assert.ok(calls.reply.length === 1 && !/معطّل|disabled/i.test(replyContent(calls)));
  });

  console.log(`\n════ Results: ${passed} passed · ${failed} failed ════`);
  if (failed) { console.error('Failures:', failures); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
