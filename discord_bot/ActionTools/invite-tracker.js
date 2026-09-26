'use strict';

/**
 * ═════════════════════════════════════════════════════════════════════════════
 *  Invite Tracker & Welcome Messages Engine
 *  - Caches guild invites & vanity codes
 *  - Accurately resolves inviter on member join (detects one-time links & vanity)
 *  - Anti-fake checks (account age threshold & self-invites)
 *  - Multi-tier / single-tier reward roles assignment
 *  - Rich Welcome/Invite Notification (Plain, Classic Embed, Components V2)
 *  - Tracks member leaves & adjusts points if configured
 * ═════════════════════════════════════════════════════════════════════════════
 */

const { getRepos } = require('../services/db');
const { buildDiscordMessagePayload } = require('./components-v2-renderer');

/**
 * Build the canonical rich invites map used by the WHOLE app
 * (invite-tracker + autorole + inviteCreate/inviteDelete handlers).
 * Shape: Map<code, { uses: number, inviterId: string|null, maxUses: number }>
 * ⚠️ Never write a different shape (e.g. Map<code, number>) into the shared
 * state.inviteCache — a number-shaped cache breaks every consumer that reads
 * `cached.uses` (this was the bug where joins were never attributed).
 */
function buildRichInvitesMap(invites) {
  const map = new Map();
  if (invites) {
    for (const inv of invites.values()) {
      map.set(inv.code, {
        uses: inv.uses ?? 0,
        inviterId: inv.inviterId || inv.inviter?.id || null,
        maxUses: inv.maxUses ?? 0,
      });
    }
  }
  return map;
}

/**
 * Defensive reader: accepts the canonical rich shape and (legacy) number shape.
 */
function readCachedUses(cached) {
  if (cached && typeof cached === 'object') return cached.uses ?? 0;
  if (typeof cached === 'number') return cached;
  return 0;
}

/**
 * Fetch and cache all current invites for a guild.
 * Maps invite code -> { uses: number, inviterId: string, maxUses: number }
 */
async function refreshGuildInvites(guild, inviteCache) {
  if (!guild) return;
  try {
    const invites = await guild.invites.fetch().catch(() => null);
    const map = buildRichInvitesMap(invites);

    // Also fetch Vanity URL code and uses if supported
    if (guild.features && guild.features.includes('VANITY_URL')) {
      try {
        const vanity = await guild.fetchVanityData().catch(() => null);
        if (vanity && vanity.code) {
          map.set(`vanity:${vanity.code}`, {
            uses: vanity.uses ?? 0,
            inviterId: 'VANITY',
            maxUses: 0,
          });
        }
      } catch (_) {}
    }

    inviteCache.set(guild.id, map);
    return map;
  } catch (err) {
    console.warn(`[InviteTracker] Could not fetch invites for guild ${guild.id}:`, err.message);
  }
}

/**
 * Initialize invite cache for all guilds the bot is currently in.
 */
async function initAll(client, state) {
  const cache = state.inviteCache || new Map();
  console.log('[InviteTracker] Caching guild invites...');
  for (const guild of client.guilds.cache.values()) {
    await refreshGuildInvites(guild, cache);
  }
  console.log(`[InviteTracker] Initialized invite cache for ${client.guilds.cache.size} guild(s) ✅`);
}

/**
 * Handle new member joining
 */
async function handleMemberAdd(member, state) {
  if (!member || !member.guild) return;
  const guild = member.guild;
  const inviteCache = state.inviteCache || new Map();

  let repos;
  try {
    repos = getRepos();
  } catch (e) {
    console.error('[InviteTracker] Repos not initialized:', e.message);
    return;
  }

  // 1. Get Guild Invite Settings
  let settings;
  try {
    settings = await repos.invitesRepo.getSettings(guild.id);
  } catch (err) {
    console.error(`[InviteTracker] Failed to load settings for guild ${guild.id}:`, err.message);
    return;
  }

  if (!settings || !settings.enabled) {
    // If tracker is disabled, still update invite cache silently to stay in sync
    await refreshGuildInvites(guild, inviteCache).catch(() => {});
    return;
  }

  // 2. Resolve Used Invite
  const cachedMap = inviteCache.get(guild.id) || new Map();
  let currentInvites = null;
  try {
    currentInvites = await guild.invites.fetch().catch(() => null);
  } catch (_) {}

  let usedCode = null;
  let inviterId = null;

  if (currentInvites) {
    // Check which existing invite increased in uses
    for (const [code, inv] of currentInvites) {
      const prevUses = readCachedUses(cachedMap.get(code));
      if (inv.uses > prevUses) {
        usedCode = code;
        inviterId = inv.inviterId || inv.inviter?.id || null;
        break;
      }
    }

    // If no uses incremented, check if an invite was deleted (maxUses: 1 expired upon use)
    if (!usedCode) {
      for (const [code, cached] of cachedMap) {
        if (!code.startsWith('vanity:') && !currentInvites.has(code)) {
          // Invite was deleted upon use
          usedCode = code;
          inviterId = (cached && typeof cached === 'object') ? cached.inviterId : null;
          break;
        }
      }
    }

    // Check Vanity URL
    if (!usedCode && guild.features && guild.features.includes('VANITY_URL')) {
      try {
        const vanity = await guild.fetchVanityData().catch(() => null);
        if (vanity && vanity.code) {
          const prevUses = readCachedUses(cachedMap.get(`vanity:${vanity.code}`));
          if (vanity.uses > prevUses) {
            usedCode = vanity.code;
            inviterId = 'VANITY';
          }
        }
      } catch (_) {}
    }
  }

  // Refresh cache for next join
  await refreshGuildInvites(guild, inviteCache).catch(() => {});

  // 3. Evaluate Fake / Validity
  // Account age in days
  const accountAgeDays = Math.floor((Date.now() - member.user.createdTimestamp) / (1000 * 60 * 60 * 24));
  const minDays = settings.minAccountAgeDays ?? 0;
  const isSelfInvite = inviterId && inviterId === member.id;
  const isFake = (accountAgeDays < minDays) || isSelfInvite || member.user.bot;

  // 4. Update Database Points & Logs
  let inviterPoints = { regular: 0, fake: 0, leaves: 0, bonus: 0, total: 0, net: 0 };

  if (inviterId && inviterId !== 'VANITY') {
    try {
      if (isFake) {
        inviterPoints = await repos.invitesRepo.adjustPoints(guild.id, inviterId, { fake: 1 });
      } else {
        inviterPoints = await repos.invitesRepo.adjustPoints(guild.id, inviterId, { regular: 1 });
      }
    } catch (err) {
      console.error(`[InviteTracker] Error adjusting points for inviter ${inviterId}:`, err.message);
    }
  }

  // Record Join Log
  try {
    await repos.invitesRepo.logInvite({
      guildId: guild.id,
      invitedId: member.id,
      inviterId: inviterId && inviterId !== 'VANITY' ? inviterId : null,
      inviteCode: usedCode,
      isFake,
    });
  } catch (err) {
    console.error(`[InviteTracker] Error logging invite for member ${member.id}:`, err.message);
  }

  // 5. Role Rewards Check
  if (inviterId && inviterId !== 'VANITY' && !isFake) {
    try {
      await assignRewardRoles(guild, inviterId, inviterPoints.net, settings);
    } catch (err) {
      console.error(`[InviteTracker] Error assigning reward roles:`, err.message);
    }
  }

  // 6. Send Welcome / Invite Notification Message
  if (settings.welcomeEnabled && settings.welcomeChannelId) {
    try {
      let inviterUser = null;
      if (inviterId && inviterId !== 'VANITY') {
        inviterUser = member.client.users.cache.get(inviterId) || await member.client.users.fetch(inviterId).catch(() => null);
      }

      await sendInviteWelcome({
        guild,
        channelId: settings.welcomeChannelId,
        messageType: settings.welcomeMessageType,
        contentJson: settings.welcomeContentJson,
        member,
        inviterUser,
        inviterId,
        inviterCount: inviterPoints.net,
        totalInvites: inviterPoints.total,
      });
    } catch (err) {
      console.error(`[InviteTracker] Error dispatching welcome message:`, err.message);
    }
  }
}

/**
 * Handle member leaving
 */
async function handleMemberRemove(member) {
  if (!member || !member.guild) return;
  const guild = member.guild;

  let repos;
  try {
    repos = getRepos();
  } catch (e) {
    return;
  }

  try {
    const settings = await repos.invitesRepo.getSettings(guild.id);
    if (!settings || !settings.enabled) return;

    // Log the leave and get the inviterId who originally brought them
    const inviterId = await repos.invitesRepo.logLeave(guild.id, member.id);

    if (inviterId && settings.countLeaves) {
      await repos.invitesRepo.adjustPoints(guild.id, inviterId, { leaves: 1 });
    }
  } catch (err) {
    console.error(`[InviteTracker] Error in handleMemberRemove:`, err.message);
  }
}

/**
 * Assign reward roles if threshold reached
 */
async function assignRewardRoles(guild, inviterId, netPoints, settings) {
  const inviterMember = await guild.members.fetch(inviterId).catch(() => null);
  if (!inviterMember) return;

  // Multi-tier roles
  const rolesToCheck = [];
  if (Array.isArray(settings.rewardRoles) && settings.rewardRoles.length > 0) {
    rolesToCheck.push(...settings.rewardRoles);
  }
  // Single-tier fallback if configured
  if (settings.rewardRoleId && (settings.rewardThreshold || 0) > 0) {
    if (!rolesToCheck.some(r => r.roleId === settings.rewardRoleId)) {
      rolesToCheck.push({ roleId: settings.rewardRoleId, threshold: settings.rewardThreshold });
    }
  }

  for (const item of rolesToCheck) {
    if (!item.roleId || typeof item.threshold !== 'number') continue;
    if (netPoints >= item.threshold) {
      const role = guild.roles.cache.get(item.roleId);
      if (role && role.editable && !inviterMember.roles.cache.has(role.id)) {
        await inviterMember.roles.add(role).catch(() => {});
        console.log(`[InviteTracker] 🎖️ Awarded role ${role.name} to ${inviterMember.user.tag} (${netPoints} invites)`);
      }
    }
  }
}

/**
 * Format variables and dispatch the welcome message
 */
async function sendInviteWelcome({
  guild,
  channelId,
  messageType,
  contentJson,
  member,
  inviterUser,
  inviterId,
  inviterCount = 0,
  totalInvites = 0,
}) {
  const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') {
    console.warn(`[InviteTracker] Welcome channel ${channelId} not found in guild ${guild.id}`);
    return;
  }

  const inviterMention = inviterId === 'VANITY'
    ? 'Vanity URL'
    : inviterId
    ? `<@${inviterId}>`
    : 'Unknown';

  const inviterName = inviterId === 'VANITY'
    ? 'Vanity URL'
    : inviterUser
    ? (inviterUser.displayName || inviterUser.username)
    : 'Unknown';

  const vars = {
    user: `<@${member.id}>`,
    'user.name': member.user?.displayName || member.user?.username || 'Member',
    'user.tag': member.user?.tag || member.user?.username || 'Member',
    'user.id': member.id,
    inviter: inviterMention,
    'inviter.name': inviterName,
    'inviter.count': String(inviterCount),
    'inviter.total': String(totalInvites),
    'guild.name': guild.name,
    'member.count': String(guild.memberCount),
  };

  const rawData = contentJson || {
    content: `مرحباً بك {user} في **{guild.name}**! تمت دعوتك بواسطة {inviter} (لديه {inviter.count} دعوة)`,
    color: '#3b82f6',
  };

  const messageData = {
    ...rawData,
    mode: messageType || rawData.mode || 'classic',
  };

  const payload = buildDiscordMessagePayload(messageData, vars, `Welcome to ${guild.name}`);
  await channel.send(payload);
}

/**
 * Test welcome message dispatch from dashboard
 */
async function sendTestWelcomeMessage(client, { guildId, channelId, messageType, contentJson, authorId }) {
  const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) throw new Error('Guild not found');

  const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
  if (!channel) throw new Error('Channel not found or bot lacks view permission');

  const botUser = client.user;
  const authorUser = client.users.cache.get(authorId) || await client.users.fetch(authorId).catch(() => null);

  const mockMember = {
    id: authorUser ? authorUser.id : client.user.id,
    user: authorUser || client.user,
    guild,
  };

  await sendInviteWelcome({
    guild,
    channelId,
    messageType,
    contentJson,
    member: mockMember,
    inviterUser: botUser,
    inviterId: botUser.id,
    inviterCount: 15,
    totalInvites: 18,
  });
}

module.exports = {
  buildRichInvitesMap,
  readCachedUses,
  refreshGuildInvites,
  initAll,
  handleMemberAdd,
  handleMemberRemove,
  assignRewardRoles,
  sendInviteWelcome,
  sendTestWelcomeMessage,
};
