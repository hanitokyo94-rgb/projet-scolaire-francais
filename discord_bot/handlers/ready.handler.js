const path = require('path');
const fs = require('fs');
const { CORE_MEMORY, SUPPORT_GUILD_ID } = require('../config');

module.exports = function (client) {
  client.on('ready', async () => {
    console.log(`🚀 Flyt is active as ${client.user.tag}`);

    // Rotating English presence (servers/members) + custom status note.
    try {
      require('./presence').startPresence(client);
    } catch (e) { console.error('[Presence] Failed to start:', e.message); }

    try {
      const commands = require('../commands');
      await commands.registerAll(client);
    } catch (e) { console.error('[Commands] Failed to register slash commands:', e.message); }

    try {
      const security = require('../ActionTools/security');
      if (security && typeof security.init === 'function') security.init(client);
    } catch (e) { console.error('[Error] Initializing security:', e.message); }

    try {
      const timerManager = require('../managers/timer.manager');
      await timerManager.initTimers(client);
      console.log('[Timers] Restored saved timers ✅');
    } catch (e) { console.error('[Timers] Failed to restore timers:', e.message); }

    try {
      const giveawayManager = require('../managers/giveaway.manager');
      await giveawayManager.initGiveaways(client);
    } catch (e) { console.error('[Giveaway] Failed to restore giveaways:', e.message); }

    try {
      const { initGiveaways } = require('../actions/complete-actions');
      await initGiveaways(client);
      console.log('[Legacy Giveaway] Restored active giveaways ✅');
    } catch (e) { console.error('[Legacy Giveaway] Failed to restore giveaways:', e.message); }

    try {
      const ticketTool = require('../ActionTools/ticket');
      ticketTool.startIdleChecker(client);
      ticketTool.registerChannelDeleteGuard(client);
    } catch (e) { console.error('[Ticket] Failed to start idle checker:', e.message); }

    try {
      const { startAutoDenySweeper } = require('../ActionTools/applications/auto-deny');
      startAutoDenySweeper(client);
    } catch (e) { console.error('[Applications] Failed to start auto-deny sweeper:', e.message); }

    try {
      const levelSystem = require('../level');
      levelSystem.init(client);
    } catch (e) { console.error('[Level] Failed to initialize level system:', e.message); }

    try {
      const globalLevel = require('../level/global');
      globalLevel.init(client);
    } catch (e) { console.error('[GlobalLevel] Failed to initialize global level system:', e.message); }

    try {
      const state = require('../state');
      const inviteTracker = require('../ActionTools/invite-tracker');
      await inviteTracker.initAll(client, state);
    } catch (e) { console.error('[InviteTracker] Failed to init invite cache:', e.message); }
  });
};
