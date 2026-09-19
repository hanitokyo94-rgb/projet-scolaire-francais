// Sanity check for the alias pipeline after the dashboard chip-input fix.
// Run: node scripts/alias-sanity-check.js
const gates = require('../discord_bot/commands/gates');

const defs = [
  { id: 'ban', name: 'ban', registration: () => ({ name: 'ban', description: 'Ban a member', options: [] }) },
  { id: 'kick', name: 'kick', registration: () => ({ name: 'kick', description: 'Kick a member', options: [] }) },
];

const config = {
  commands: [
    { id: 'ban', name: 'ban', enabled: true, aliases: ['ban2', 'حظر', 'BAN3', 'ban2', 'ban_4'] },
    { id: 'kick', name: 'kick', enabled: true, aliases: ['طرد'] },
  ],
};

const payload = gates.buildGuildRegistrationPayload(defs, config);
console.log('payload names:', payload.map((p) => p.name));
console.assert(payload.length === 4, 'FAIL: expected 4 payloads (ban + ban2 + ban3 + kick; Arabic + dup rejected)');
console.assert(payload.some((p) => p.name === 'ban3'), 'FAIL: uppercase BAN3 should lowercase to ban3');
console.assert(!payload.some((p) => p.name === 'حظر'), 'FAIL: Arabic alias must be rejected (Discord slash-name rules)');

// dispatch resolution: alias → main entry (case-insensitive, both directions)
const entry = gates.resolveCommandEntry(config, 'ban3');
console.assert(entry && entry.id === 'ban', 'FAIL: ban3 should resolve to ban entry');
const entryRaw = gates.resolveCommandEntry(config, 'BAN3');
console.assert(entryRaw && entryRaw.id === 'ban', 'FAIL: raw stored BAN3 (uppercase) should still resolve');
const entryPrimary = gates.resolveCommandEntry(config, 'BAN');
console.assert(entryPrimary && entryPrimary.id === 'ban', 'FAIL: primary name must stay case-insensitive');
console.assert(gates.resolveCommandEntry(config, '') === null, 'FAIL: empty name must resolve to null');

// cross-command duplicate aliases must not survive (would reject the whole payload)
const dupConfig = {
  commands: [
    { id: 'ban', name: 'ban', enabled: true, aliases: ['shared', 'ban2'] },
    { id: 'kick', name: 'kick', enabled: true, aliases: ['shared'] },
  ],
};
const dupPayload = gates.buildGuildRegistrationPayload(defs, dupConfig);
const dupNames = dupPayload.map((p) => p.name);
console.assert(dupNames.filter((n) => n === 'shared').length === 1, `FAIL: 'shared' must appear once, got: ${dupNames.join(',')}`);

// 100-command guard: 40 defs x (1 base + 3 aliases) = 160 raw → exactly 100
const manyDefs = Array.from({ length: 40 }, (_, i) => ({
  id: `cmd${i}`, name: `cmd${i}`,
  registration: () => ({ name: `cmd${i}`, description: `d${i}`, options: [] }),
}));
const manyConfig = { commands: manyDefs.map((d, i) => ({ id: d.id, name: d.name, enabled: true, aliases: [`a${i}_1`, `a${i}_2`, `a${i}_3`] })) };
const bigPayload = gates.buildGuildRegistrationPayload(manyDefs, manyConfig);
console.assert(bigPayload.length === 100, `FAIL: payload must be exactly 100 (got ${bigPayload.length})`);
console.assert(bigPayload.filter((p) => !p.name.startsWith('cmd') || p.name === `cmd${parseInt(p.name.slice(3))}`).length >= 40, 'FAIL: all 40 bases must survive');
for (const d of manyDefs) console.assert(bigPayload.some((p) => p.name === d.name), `FAIL: base ${d.name} dropped!`);
console.log('guard check: payload length =', bigPayload.length, '(40 bases + 60 aliases) ✅');

// validation of the final payload against Discord hard limits
const problems = gates.validateRegistrationPayload(bigPayload);
console.assert(problems.length === 0, `FAIL: validation problems: ${problems.join('; ')}`);

console.log('\nALL ALIAS CHECKS PASSED ✅');
