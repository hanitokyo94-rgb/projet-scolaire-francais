const fs = require('fs');
const path = require('path');
const { config } = require('../config');
const { loadJSON, trackUsage, logActivity } = require('../services/usage.service');
const { autoRoleConfigs } = require('../action');

module.exports = function (client, state) {
  const { inviteCache } = state;

  client.on('guildMemberAdd', async (member) => {
    await trackUsage(member.guild.id, member.id, 'join').catch(() => {});
    await logActivity(member.guild.id, 'MEMBER_JOIN', null, member.user.username).catch(() => {});
    const autoRoleCfg = autoRoleConfigs.get(member.guild.id);
    if (autoRoleCfg?.enabled) {
      const role = member.guild.roles.cache.get(autoRoleCfg.roleId);
      if (role) await member.roles.add(role).catch(() => {});
    }
    try {
      const autoroleTool = require('../ActionTools/autorole');
      await autoroleTool.handleMemberAdd(member, inviteCache);
    } catch (e) { console.error('[AutoRole] handleMemberAdd failed:', e.message); }
    try {
      const welcomeTool = require('../ActionTools/welcome');
      await welcomeTool.handleMemberAdd(member);
    } catch (e) { console.error('[Welcome] handleMemberAdd failed:', e.message); }
    try {
      const colorRoles = require('../ActionTools/colorroles');
      await colorRoles.handleGuildMemberAdd(member);
    } catch (e) { console.error('[ColorRoles] handleMemberAdd failed:', e.message); }
  });

  client.on('guildMemberRemove', async (member) => {
    await trackUsage(member.guild.id, member.id, 'leave').catch(() => {});
    await logActivity(member.guild.id, 'MEMBER_LEAVE', null, member.user.username).catch(() => {});
    try {
      const invPath = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'invites.json');
      let invData = {};
      if (fs.existsSync(invPath)) invData = JSON.parse(fs.readFileSync(invPath, 'utf8'));
      const guildTracker = invData[member.guild.id] || {};
      let changed = false;
      for (const [inviterId, data] of Object.entries(guildTracker)) {
        const idx = (data.joined || []).indexOf(member.id);
        if (idx !== -1) {
          data.joined.splice(idx, 1);
          if (!data.left) data.left = [];
          if (!data.left.includes(member.id)) data.left.push(member.id);
          changed = true;
        }
      }
      if (changed) {
        invData[member.guild.id] = guildTracker;
        fs.writeFileSync(invPath, JSON.stringify(invData, null, 2), 'utf8');
      }
    } catch (e) { console.error('[InviteTracker] leave error:', e.message); }
    try {
      const autoroleTool = require('../ActionTools/autorole');
      await autoroleTool.handleMemberRemove(member);
    } catch (e) { console.error('[RoleBackup] error:', e.message); }
    try {
      const welcomeTool = require('../ActionTools/welcome');
      await welcomeTool.handleMemberRemove(member);
    } catch (e) { console.error('[Welcome] handleMemberRemove failed:', e.message); }
  });

  client.on('guildMemberUpdate', async (oldMember, newMember) => {
    try {
      const welcomeTool = require('../ActionTools/welcome');
      await welcomeTool.handleBoost(oldMember, newMember);
    } catch (e) { console.error('[Welcome] handleBoost failed:', e.message); }
  });
};
