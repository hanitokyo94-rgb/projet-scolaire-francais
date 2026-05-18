const fs = require('fs');
const { SUBS_PATH, SETTINGS_PATH, SUPPORT_GUILD_ID, PRO_ROLE_ID, MAX_ROLE_ID } = require('../config');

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

function checkAndExpireSubscriptions() {
  try {
    if (!fs.existsSync(SUBS_PATH)) return;
    const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
    const now = new Date();
    let changed = false;
    const kept = [];
    for (const sub of (subsData.subscriptions || [])) {
      if (sub.status === 'active' && new Date(sub.expiresAt) <= now) {
        changed = true;
        try {
          if (fs.existsSync(SETTINGS_PATH)) {
            const settings = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
            if (settings[sub.guildId]) {
              settings[sub.guildId].plan = 'free';
              fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2));
              console.log(`[SubsGuard] 🔻 Guild ${sub.guildId} → free | expired: ${sub.expiresAt}`);
            }
          }
        } catch (e) {
          console.error(`[SubsGuard] Failed to downgrade guild ${sub.guildId}:`, e.message);
        }
        if (sub.userId) removeSupportRoleViaApi(sub.userId, sub.plan);
      } else if (sub.status === 'expired' || sub.status === 'cancelled') {
        changed = true;
      } else {
        kept.push(sub);
      }
    }
    if (changed) {
      subsData.subscriptions = kept;
      fs.writeFileSync(SUBS_PATH, JSON.stringify(subsData, null, 2));
    }
  } catch (e) {
    console.error('[SubsGuard] Check error:', e.message);
  }
}

module.exports = { checkAndExpireSubscriptions, removeSupportRoleViaApi };
