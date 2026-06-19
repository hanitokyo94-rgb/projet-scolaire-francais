const { Client, GatewayIntentBits, Partials } = require('discord.js');
const { config } = require('./config');
const state = require('./state');
const { initDb } = require('./services/db');
const { checkAndExpireSubscriptions } = require('./services/subscription.service');

// Initialize database registry asynchronously
initDb().then(() => {
  console.log('[DB] Database registry loaded successfully.');
  // Start subscriptions guard after DB load
  checkAndExpireSubscriptions().catch(err => console.error('[SubsGuard] Startup error:', err));
  setInterval(() => {
    checkAndExpireSubscriptions().catch(err => console.error('[SubsGuard] Run error:', err));
  }, 30 * 1000);
  console.log('[SubsGuard] ✅ Subscription guard started (every 30s)');
}).catch(err => {
  console.error('[DB] Database failed to load:', err);
  process.exit(1);
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.DirectMessageReactions,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction],
});

global.discordClient = client;

// ─── Module exports for server IPC ────────────────────────────
const { buildActions } = require('./action');
const ActionTools = buildActions();
module.exports.ActionTools = ActionTools;

const welcomeTool = require('./ActionTools/welcome');
welcomeTool.startMonitor(client);

const customActionsTool = require('./ActionTools/custom-actions');
customActionsTool.setup(client);



// ─── IPC handlers ─────────────────────────────────────────────
process.on('message', async (msg) => {
  if (msg.type === 'TICKET_UPDATE' || msg.type === 'UPDATE_TICKET') {
    try {
      const { guildId, config: cfg, panelId } = msg;
      const ticketTool = require('./ActionTools/ticket');
      const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
      if (!guild) return;

      if (msg.type === 'TICKET_UPDATE' && cfg) {
        await ticketTool.handleTicketUpdate(guild, cfg);
      } else if (panelId) {
        await ticketTool.updateTicketMessage(guild, panelId);
      }
    } catch (e) { console.error('[Bot IPC Error]', e); }
  } else if (msg.type === 'CREATE_GIVEAWAY') {
    try {
      const { guildId, channelId, prize, duration, winners, userId } = msg;
      const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
      if (!guild) return;
      const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
      if (!channel) return;

      // Clean up the temporary guild-only key from the json file if it exists
      try {
        const giveawayPath = require('path').join(__dirname, 'data', 'giveaway.json');
        const fs = require('fs');
        if (fs.existsSync(giveawayPath)) {
          const data = JSON.parse(fs.readFileSync(giveawayPath, 'utf8'));
          if (data[guildId]) {
            delete data[guildId];
            fs.writeFileSync(giveawayPath, JSON.stringify(data, null, 2), 'utf8');
          }
        }
      } catch (err) {
        console.error('[Bot IPC] Error cleaning temporary giveaway key:', err);
      }

      const mockMsg = {
        guildId: guild.id,
        guild: guild,
        channelId: channel.id,
        channel: channel,
        author: { id: userId || client.user.id },
        client: client,
      };

      const { buildActions } = require('./action');
      const ActionTools = buildActions();
      await ActionTools.create_giveaway(mockMsg, { prize, duration, winners, channelId });
    } catch (e) {
      console.error('[Bot IPC Create Giveaway Error]', e);
    }
  }
});

// ─── Lavalink ─────────────────────────────────────────────────
try {
  const { initLavalink } = require('./lavalink');
  initLavalink(client);
} catch (e) {
  console.error('[Lavalink] Failed to initialize:', e.message);
}

// ─── Register event handlers ──────────────────────────────────
require('./handlers/ready.handler')(client);
require('./handlers/member.handler')(client, state);
require('./handlers/interaction.handler')(client, state);
require('./handlers/message.handler')(client, state);

// ─── Login ────────────────────────────────────────────────────
if (config.discordToken) {
  client.login(config.discordToken);
} else {
  console.error('❌ Token is missing!');
}
