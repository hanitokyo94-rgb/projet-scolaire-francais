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
      const inviteTracker = require('../ActionTools/invite-tracker');
      await inviteTracker.handleMemberAdd(member, state);
    } catch (e) { console.error('[InviteTracker] handleMemberAdd failed:', e.message); }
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
      const inviteTracker = require('../ActionTools/invite-tracker');
      await inviteTracker.handleMemberRemove(member);
    } catch (e) { console.error('[InviteTracker] handleMemberRemove failed:', e.message); }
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
