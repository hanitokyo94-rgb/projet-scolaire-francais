'use strict';
// ─── Presence — rotating English activity + custom status (note) ─────────────
// The bot's bio shows an English activity cycling through the live servers
// count and the total users across them, while the custom status (the "note"
// under the username) shows both numbers at once. Counts refresh every
// 10 minutes and on guild join/leave.

const { ActivityType } = require('discord.js');

const ROTATE_MS = 30_000;
const REFRESH_MS = 10 * 60_000;

const state = { servers: 0, users: 0, idx: 0, timer: null, refresher: null };

function computeCounts(client) {
  try {
    let users = 0;
    for (const g of client.guilds.cache.values()) {
      // memberCount is the cached approximate count from the gateway — cheap
      // and good enough for a presence stat.
      users += Number(g.memberCount) || 0;
    }
    state.servers = client.guilds.cache.size;
    state.users = users;
  } catch { /* keep previous numbers */ }
}

/** The custom status ("note") line, e.g. "12 servers • 45,300 members". */
function noteText() {
  return `${state.servers} servers • ${state.users.toLocaleString('en-US')} members`;
}

/** The rotating English activities shown next to the note. */
function activities() {
  return [
    { name: `${state.servers} servers`, type: ActivityType.Watching },
    { name: `${state.users.toLocaleString('en-US')} members`, type: ActivityType.Watching },
    { name: 'slash & prefix commands', type: ActivityType.Listening },
  ];
}

function applyPresence(client) {
  if (!client?.user) return;
  const act = activities()[state.idx % activities().length];
  state.idx += 1;
  try {
    // setPresence is synchronous (void) in discord.js — no promise to catch.
    client.user.setPresence({
      status: 'online',
      activities: [
        // Custom status = the note under the bot's name, always both numbers.
        { name: 'custom', type: ActivityType.Custom, state: noteText() },
        act,
      ],
    });
  } catch (e) {
    console.error('[Presence] setPresence failed:', e?.message);
  }
}

function startPresence(client) {
  if (state.timer) return; // idempotent across READY re-fires
  computeCounts(client);
  applyPresence(client);
  console.log(`[Presence] ✅ ${noteText()}`);

  state.timer = setInterval(() => applyPresence(client), ROTATE_MS);
  state.timer.unref?.();

  state.refresher = setInterval(() => computeCounts(client), REFRESH_MS);
  state.refresher.unref?.();

  client.on('guildCreate', () => { computeCounts(client); applyPresence(client); });
  client.on('guildDelete', () => { computeCounts(client); applyPresence(client); });
}

module.exports = { startPresence };
