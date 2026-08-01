const { getRepos } = require('./db');
const { SUPPORT_GUILD_ID, PRO_ROLE_ID, MAX_ROLE_ID } = require('../config');

async function removeSupportRoleViaApi(userId, plan) {
  try {
    const isMax = plan === 'max_monthly' || plan === 'max_yearly' || plan === 'MAX';
    const roleId = isMax ? MAX_ROLE_ID : PRO_ROLE_ID;
    const discordToken = process.env.DISCORD_BOT_TOKEN || '';
    const headers = { Authorization: `Bot ${discordToken}` };
    const base = `https://discord.com/api/v10/guilds/${SUPPORT_GUILD_ID}/members/${userId}/roles`;
    await fetch(`${base}/${PRO_ROLE_ID}`, { method: 'DELETE', headers }).catch(() => {});
    await fetch(`${base}/${MAX_ROLE_ID}`, { method: 'DELETE', headers }).catch(() => {});
    console.log(`[SubsGuard] 🎭 Removed support roles from ${userId}`);
  } catch (e) {
    console.error(`[SubsGuard] Role removal error for ${userId}:`, e.message);
  }
}

async function checkAndExpireSubscriptions() {
  try {
    const repos = getRepos();
    const res = await repos.subscriptionRepo.getAll();
    const subscriptions = Array.isArray(res) ? res : (res?.subscriptions || []);
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    for (const sub of subscriptions) {
      const expiresAt = new Date(sub.expiresAt);

      // Check for near-expiry (3 days warning)
      if (sub.status === 'active' && expiresAt > now && expiresAt <= threeDaysFromNow) {
        try {
          const notificationService = require('./notification.service.js').default;
          const client = global.discordClient;
          if (client) {
            const alreadySent = await notificationService.wasRecentlySent(sub.guildId, 'sub_expiring', 72);
            if (!alreadySent) {
              const daysLeft = Math.ceil((expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
              await notificationService.sendBillingNotification(client, sub.guildId, 'sub_expiring', {
                daysLeft,
                expiresAt: expiresAt.toISOString(),
                activationMethod: sub.activationMethod ?? (sub.paypalSubscriptionId ? 'paypal' : 'code'),
              });
            }
          }
        } catch (e) {
          console.error(`[SubsGuard] Near-expiry notification failed for ${sub.guildId}:`, e.message);
        }
      }

      // Expire subscriptions
      if (sub.status === 'active' && expiresAt <= now) {
        sub.status = 'expired';
        await repos.subscriptionRepo.save(sub);
        try {
          const settings = await repos.guildSettingsRepo.getByGuildId(sub.guildId) || {};
          settings.plan = 'free';
          await repos.guildSettingsRepo.save(sub.guildId, settings);
          console.log(`[SubsGuard] 🔻 Guild ${sub.guildId} → free | expired: ${sub.expiresAt}`);
        } catch (e) {
          console.error(`[SubsGuard] Failed to downgrade guild ${sub.guildId}:`, e.message);
        }
        if (sub.userId) await removeSupportRoleViaApi(sub.userId, sub.plan);
      }
    }
  } catch (e) {
    console.error('[SubsGuard] Check error:', e.message);
  }
}

module.exports = { checkAndExpireSubscriptions, removeSupportRoleViaApi };
