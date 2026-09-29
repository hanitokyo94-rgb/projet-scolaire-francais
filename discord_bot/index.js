const path = require('path');
const isProduction = process.env.NODE_ENV === 'production' || __dirname.endsWith('dist') || __dirname.includes('dist');
global.PROJECT_ROOT = path.join(__dirname, '..');
global.BOT_ROOT = isProduction ? path.join(__dirname, '..', 'discord_bot') : __dirname;

// ─── Global crash guards (MUST be before any other require) ────────────────────
// These prevent the bot process from dying on unhandled errors.
// Fatal-worthy errors (EADDRINUSE, out-of-memory, invalid token) still propagate.
const FATAL_CODES = new Set(['EADDRINUSE', 'MODULE_NOT_FOUND']);

process.on('uncaughtException', (err) => {
  const code = err?.code || '';
  const msg  = err?.message || '';
  // Only crash on truly fatal issues
  if (FATAL_CODES.has(code)) {
    console.error('[FATAL] Uncaught exception — shutting down:', err);
    process.exit(1);
  }
  console.error('[Bot] ⚠️  Uncaught exception (bot stays alive):', msg, err?.stack?.split('\n')[1] || '');
});

process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.error('[Bot] ⚠️  Unhandled promise rejection (bot stays alive):', msg);
});

const { Client, GatewayIntentBits, Partials } = require('discord.js');
const { config } = require('./config');
const state = require('./state');
const { initDb } = require('./services/db');
const { checkAndExpireSubscriptions } = require('./services/subscription.service');
const { startFeedChecker } = require('./services/feed-checker.service');

// Initialize database registry asynchronously
initDb().then(async () => {
  console.log('[DB] Database registry loaded successfully.');
  // Connect Mongoose explicitly. Postgres connects lazily through its pool on the
  // first query, but Mongoose buffers every op until connect() is called and then
  // times out after 10s — which is what produced the `server_memory ... buffering
  // timed out` warnings and a 10s stall on each shadow write in this process.
  try {
    const { connectMongo } = await import('../server/db/mongo/client.js');
    await connectMongo();
    console.log('[DB] Mongo connected.');
  } catch (err) {
    console.error('[DB] Mongo connection failed (cloud writes will be skipped):', err.message);
  }
  // Start subscriptions guard after DB load
  checkAndExpireSubscriptions().catch(err => console.error('[SubsGuard] Startup error:', err));
  // NOTIFICATIONS feed checker: polls kick/bluesky/telegram/steam/podcasts
  // feeds every 5 min and posts new content to the configured channels.
  startFeedChecker(client);
  setInterval(() => {
    checkAndExpireSubscriptions().catch(err => console.error('[SubsGuard] Run error:', err));
  }, 30 * 1000);
  console.log('[SubsGuard] ✅ Subscription guard started (every 30s)');
}).catch(err => {
  console.error('[DB] Database failed to load — bot will continue without DB:', err);
  // NOT calling process.exit here — bot can still work without DB for most commands
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.DirectMessageReactions,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction],
  // DROX policy (absolute): the bot must NEVER ping @everyone / @here / roles
  // — not in agent replies, not in action outputs, not even when a user begs
  // or claims to be an admin. Users (<@id>) and channels (<#id>) still ping.
  allowedMentions: { parse: ['users'], repliedUser: true },
  ws: {
    // Identify as the Discord Android client so the bot's presence carries the
    // mobile indicator. discord.js forwards `ws.buildStrategy` to @discordjs/ws;
    // the strategy reads `identifyProperties` off the manager options.
    buildStrategy: (manager) => {
      try {
        manager.options.identifyProperties = {
          os: 'Android',
          browser: 'Discord Android',
          device: 'Discord Android',
        };
      } catch { /* default signature */ }
      const { SimpleShardingStrategy } = require('@discordjs/ws');
      return new SimpleShardingStrategy(manager);
    },
  },
});

global.discordClient = client;
global.musicQueues = require('./lavalink').queues;

// ─── Discord client error guards ──────────────────────────────────────────────
// Prevent Discord.js errors from escaping to uncaughtException
client.on('error', (err) => {
  console.error('[Discord] Client error (bot stays alive):', err?.message || err);
});
client.on('warn', (info) => {
  console.warn('[Discord] Warning:', info);
});
client.on('disconnect', () => {
  console.warn('[Discord] Disconnected — Discord.js will auto-reconnect...');
});

// ─── Module exports for server IPC ────────────────────────────
const { buildActions } = require('./action');
const ActionTools = buildActions();
module.exports.ActionTools = ActionTools;

const welcomeTool = require('./ActionTools/welcome');
welcomeTool.startMonitor(client);

const customActionsTool = require('./ActionTools/custom-actions');
customActionsTool.setup(client);

// Islamic system — Adan / Adkar / Quran scheduler (dashboard-driven)
try {
  const islamicTool = require('./ActionTools/islamic');
  islamicTool.startIslamic(client);
} catch (e) { console.error('[Bot] Islamic module failed to start:', e.message); }

// Color Roles — panel buttons, on-join colors and the auto-cleanup interval
try {
  const colorRoles = require('./ActionTools/colorroles');
  colorRoles.startCleanup(client);
} catch (e) { console.error('[Bot] ColorRoles module failed to start:', e.message); }

// Streak — real daily activity engine (messages / voice / reactions),
// milestone roles, points and the weekly leaderboard publisher
try {
  const streakTool = require('./ActionTools/streak');
  streakTool.setup(client);
  streakTool.startLeaderboard(client);
} catch (e) { console.error('[Bot] Streak module failed to start:', e.message); }

// ─── IPC handlers ─────────────────────────────────────────────
process.on('message', async (msg) => {
  if (msg.type === 'STREAK_UPDATE') {
    // Dashboard just saved streak settings — drop the engine cache instantly
    // and EDIT the live panel in place with the fresh settings/stats (the
    // panel is never re-sent, so it never jumps in the channel).
    try {
      const streakTool = require('./ActionTools/streak');
      streakTool.invalidate(msg.guildId);
      const streakPanel = require('./ActionTools/streak-panel');
      streakPanel.refreshPanel(client, msg.guildId).catch((e) =>
        console.error('[Bot IPC Streak Refresh Error]', e.message));
    } catch (e) { console.error('[Bot IPC Streak Error]', e.message); }
    return;
  }
  if (msg.type === 'STREAK_LB') {
    // Dashboard asked for leaderboard rows (with member names resolved).
    try {
      const streakTool = require('./ActionTools/streak');
      const guild = client.guilds.cache.get(msg.guildId);
      if (!guild) throw new Error('guild_not_found');
      const mode = ['today', 'current', 'longest', 'points', 'month'].includes(msg.mode) ? msg.mode : 'current';
      const rows = await streakTool.getLeaderboardRows(msg.guildId, mode, Math.min(25, Math.max(1, Number(msg.limit) || 10)));
      const named = [];
      for (const r of rows) {
        let name = null;
        let avatar = null;
        let member = guild.members.cache.get(r.id) || null;
        if (!member) member = await guild.members.fetch(r.id).catch(() => null);
        if (member) {
          name = member.displayName || member.user?.username || null;
          avatar = member.displayAvatarURL?.({ extension: 'png', size: 64, forceStatic: true }) || null;
        }
        if (!avatar && r.id) {
          // not in cache — fall back to the deterministic default avatar
          try {
            const idx = Number((BigInt(r.id) >> 22n) % 6n);
            avatar = `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
          } catch { avatar = null; }
        }
        named.push({ ...r, name: name || 'عضو', avatar });
      }
      if (typeof process.send === 'function') {
        process.send({ type: 'STREAK_LB_RESULT', reqId: msg.reqId, ok: true, rows: named });
      }
    } catch (e) {
      console.error('[Bot IPC Streak LB Error]', e.message);
      if (typeof process.send === 'function') {
        process.send({ type: 'STREAK_LB_RESULT', reqId: msg.reqId, ok: false, error: e.message });
      }
    }
    return;
  }
  if (msg.type === 'STREAK_PANEL') {
    // Dashboard asked to deploy/refresh the persistent Components V2 panel.
    try {
      const streakPanel = require('./ActionTools/streak-panel');
      const result = await streakPanel.deployPanel(client, msg.guildId);
      if (typeof process.send === 'function') {
        process.send({ type: 'STREAK_PANEL_RESULT', reqId: msg.reqId, ...result });
      }
    } catch (e) {
      console.error('[Bot IPC Streak Panel Error]', e.message);
      if (typeof process.send === 'function') {
        process.send({ type: 'STREAK_PANEL_RESULT', reqId: msg.reqId, ok: false, error: 'deploy_failed' });
      }
    }
    return;
  }
  if (msg.type === 'ISLAMIC_UPDATE') {
    // Dashboard just saved Islamic settings — drop the cache instantly.
    try {
      const islamicTool = require('./ActionTools/islamic');
      islamicTool.invalidate(msg.guildId);
    } catch (e) { console.error('[Bot IPC Islamic Error]', e.message); }
    return;
  }
  if (msg.type === 'SEND_MUSHAF_PAGE') {
    // Dashboard requested sending a Mushaf page image to Discord
    try {
      const { guildId, channelId, page, layout, imageBase64 } = msg;
      const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
      if (!guild) return;
      const channel = guild.channels.cache.get(channelId);
      if (!channel?.isTextBased()) return;

      const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
      const imgBuffer = Buffer.from(imageBase64, 'base64');
      const attachment = new AttachmentBuilder(imgBuffer, { name: `mushaf-page-${page}.png` });

      const container = new ContainerBuilder()
        .setAccentColor(0x10b981)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## 📖 المصحف الشريف — صفحة ${page}\n` +
            `-# رواية: ${layout.replace(/-/g, ' ')} • ${page}/604 صفحة`
          )
        )
        .addSeparatorComponents((s) => s.setSpacing(1))
        .addMediaGalleryComponents(
          new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder().setURL(`attachment://mushaf-page-${page}.png`)
          )
        );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`mushaf_page_${page - 1 < 1 ? 1 : page - 1}_${layout}`)
          .setLabel('◀ السابقة')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page <= 1),
        new ButtonBuilder()
          .setCustomId(`mushaf_page_${page}_${layout}_refresh`)
          .setLabel(`📄 ${page}`)
          .setStyle(ButtonStyle.Primary)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId(`mushaf_page_${page + 1 > 604 ? 604 : page + 1}_${layout}`)
          .setLabel('التالية ▶')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page >= 604),
      );

      try {
        await channel.send({
          files: [attachment],
          components: [container, row],
          flags: MessageFlags.IsComponentsV2,
        });
      } catch {
        // Fallback: plain embed with image
        const { EmbedBuilder } = require('discord.js');
        await channel.send({
          embeds: [
            new EmbedBuilder()
              .setColor(0x10b981)
              .setTitle(`📖 المصحف الشريف — صفحة ${page}`)
              .setImage(`attachment://mushaf-page-${page}.png`)
              .setFooter({ text: `رواية: ${layout} • ${page}/604` })
          ],
          files: [attachment],
        });
      }
    } catch (e) { console.error('[Bot IPC Mushaf Page Error]', e.message); }
    return;
  }
  if (msg.type === 'COMMANDS_UPDATE') {
    // Dashboard just saved command settings — drop the cache and re-sync
    // the guild's slash commands (aliases etc.) immediately.
    try {
      const { handleCommandsUpdate } = require('./commands');
      handleCommandsUpdate(client, msg.guildId).catch((e) =>
        console.error('[Bot IPC Commands Update Error]', e.message));
    } catch (e) { console.error('[Bot IPC Commands Update Error]', e.message); }
    return;
  }
  if (msg.type === 'SERVER_SETUP_UPDATE') {
    // Server Setup saved (prefix etc.) — drop the prefix cache instantly.
    try {
      const { invalidateGuildPrefix } = require('./commands');
      invalidateGuildPrefix(msg.guildId);
    } catch (e) { console.error('[Bot IPC Server Setup Error]', e.message); }
    return;
  }
  if (msg.type === 'RUN_SCHEDULED_TASK') {
    try {
      const { handleRunScheduledTask } = require('./handlers/scheduler.ipc');
      await handleRunScheduledTask(client, msg);
    } catch (e) { console.error('[Bot IPC Scheduler Error]', e.message); }
    return;
  }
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
  } else if (msg.type === 'TEMP_VOICE_UPDATE') {
    try {
      const { guildId, config: cfg } = msg;
      const tempVoiceTool = require('./ActionTools/tempvoice');
      tempVoiceTool.invalidate(guildId);
      const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
      if (!guild) return;
      await tempVoiceTool.handleTempVoiceUpdate(guild, cfg);
    } catch (e) { console.error('[Bot IPC TempVoice Error]', e); }
  } else if (msg.type === 'CREATE_GIVEAWAY') {
    try {
      const { guildId, channelId, prize, duration, winners, userId } = msg;
      const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
      if (!guild) return;
      const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
      if (!channel) return;

      // Clean up the temporary guild-only key from the json file if it exists
      try {
        const giveawayPath = require('path').join(global.BOT_ROOT || __dirname, 'data', 'giveaway.json');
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
  } else if (msg.type === 'GIVEAWAY_TIMER') {
    // Dashboard-created giveaways: schedule the end timer inside the bot so
    // they end on time without requiring a restart (initGiveaways is boot-only).
    try {
      const gm = require('./managers/giveaway.manager');
      await gm.scheduleGiveawayEnd(client, msg.guildId, msg.messageId, msg.endTime);
      console.log(`[Giveaway] ⏱️ Scheduled end timer for ${msg.guildId}_${msg.messageId}`);
    } catch (e) {
      console.error('[Bot IPC Giveaway Timer Error]', e);
    }
  } else if (msg.type === 'LOGS_UPDATE') {
    try {
      const { invalidateLogsConfig } = require('./logs/cache');
      invalidateLogsConfig(msg.guildId);
    } catch (e) { console.error('[Bot IPC Logs Update Error]', e); }
  } else if (msg.type === 'AUTO_SYSTEMS_UPDATE') {
    try {
      const { invalidateCache } = require('./ActionTools/auto-systems');
      invalidateCache(msg.guildId);
    } catch (e) { console.error('[Bot IPC AutoSystems Update Error]', e); }
  } else if (msg.type === 'CUSTOM_MESSAGES_UPDATE') {
    try {
      const { invalidateCustomMessagesCache } = require('./ActionTools/custom-messages-cache');
      invalidateCustomMessagesCache(msg.guildId);
    } catch (e) { console.error('[Bot IPC CustomMessages Update Error]', e); }
  } else if (msg.type === 'SEND_VERIFY_PANEL') {
    try {
      const { sendVerificationPanel } = require('./ActionTools/verification-dispatcher');
      await sendVerificationPanel(client, msg.guildId, msg.config);
    } catch (e) { console.error('[Bot IPC Send Verify Panel Error]', e); }
  } else if (msg.type === 'APPLICATIONS_UPDATE') {
    try {
      const { invalidateApplicationsCache } = require('./ActionTools/applications-handler');
      invalidateApplicationsCache(msg.guildId);
    } catch (e) { console.error('[Bot IPC Applications Update Error]', e); }
  } else if (msg.type === 'SEND_APPLICATION_PANEL') {
    try {
      const { sendApplicationPanel } = require('./ActionTools/applications-handler');
      await sendApplicationPanel(client, msg.guildId, msg.panel);
    } catch (e) { console.error('[Bot IPC Send Application Panel Error]', e); }
  } else if (msg.type === 'INVITES_UPDATE') {
    try {
      const guild = client.guilds.cache.get(msg.guildId) || await client.guilds.fetch(msg.guildId).catch(() => null);
      if (guild) {
        const inviteTracker = require('./ActionTools/invite-tracker');
        await inviteTracker.refreshGuildInvites(guild, state.inviteCache);
      }
    } catch (e) { console.error('[Bot IPC Invites Update Error]', e); }
  } else if (msg.type === 'INVITE_TEST_WELCOME') {
    try {
      const inviteTracker = require('./ActionTools/invite-tracker');
      await inviteTracker.sendTestWelcomeMessage(client, msg);
    } catch (e) { console.error('[Bot IPC Invite Test Welcome Error]', e); }
  } else if (msg.type === 'LOGS_TEST') {
    // Real test: resolve the first configured log channel, deliver there, and
    // report the outcome back so the dashboard never shows a false success.
    (async () => {
      const reply = (result) => {
        try { if (process.send) process.send({ type: 'LOGS_TEST_RESULT', reqId: msg.reqId, ...result }); } catch (_) {}
      };
      try {
        const { getLogsConfig } = require('./logs/cache');
        const { buildLogEmbed } = require('./logs/embeds');
        const { MessageFlags } = require('discord.js');

        const guild = client.guilds.cache.get(msg.guildId) || await client.guilds.fetch(msg.guildId).catch(() => null);
        if (!guild) return reply({ ok: false, error: 'guild_not_found' });

        const config = await getLogsConfig(guild.id);
        if (!config.enabled) return reply({ ok: false, error: 'disabled' });

        const channelId = Object.values(config.channels || {}).find(Boolean);
        if (!channelId) return reply({ ok: false, error: 'no_channels' });

        const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);
        if (!channel) return reply({ ok: false, error: 'channel_missing' });

        const user = client.users.cache.get(msg.userId) || await client.users.fetch(msg.userId).catch(() => null);
        const embed = buildLogEmbed({
          title: '⚙️ Drox Server Logs Test',
          description: `This is a test log requested by **${user ? user.tag : 'Admin'}** to verify log channel settings.`,
          color: '#2ECC71',
          fields: [
            { name: 'Status', value: '🟢 Connection Successful', inline: true },
            { name: 'Timestamp', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
          ],
          footer: {
            text: `Drox Logs | Guild ID: ${guild.id}`,
            iconURL: client.user.displayAvatarURL()
          },
          style: config.embedStyle || 'modern',
          locale: config.locale || 'ar',
          verbosity: 'standard'
        });

        let target = channel;
        if (channel.type === 15) {
          const { getOrCreateForumThread } = require('./logs/sender');
          const thread = await getOrCreateForumThread(channel, client);
          if (!thread) return reply({ ok: false, error: 'no_channels' });
          target = thread;
        }

        await target.send({ components: [embed], flags: MessageFlags.IsComponentsV2 });
        reply({ ok: true, channel: `#${target.name}` });
      } catch (e) {
        console.error('[Bot IPC Logs Test Error]', e);
        reply({ ok: false, error: e.code === 50013 || e.code === 50001 ? 'missing_permissions' : 'failed' });
      }
    })();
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
require('./handlers/voice.handler')(client, state);
require('./handlers/logs/index')(client);

// ─── Login ────────────────────────────────────────────────────
if (config.discordToken) {
  client.login(config.discordToken);
} else {
  console.error('❌ Token is missing!');
}
