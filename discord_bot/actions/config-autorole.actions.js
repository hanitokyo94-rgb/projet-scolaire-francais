const { getRepos } = require('../services/db');

module.exports = {
  get_autorole: async (msg, p) => {
    const repos = getRepos();
    const config = await repos.autoroleRepo.getByGuildId(msg.guild.id);
    if (!config) return '🔄 لا توجد إعدادات رتب تلقائية مسجلة حالياً لهذا السيرفر.';
    return `🔄 **إعدادات الرتب التلقائية الحالية:**\n\`\`\`json\n${JSON.stringify(config, null, 2)}\n\`\`\``;
  },

  save_autorole: async (msg, p) => {
    const repos = getRepos();
    const current = (await repos.autoroleRepo.getByGuildId(msg.guild.id)) || { humanRoles: [], botRoles: [], inviteRoles: [] };

    let humanRoles = current.humanRoles || [];
    if (p.humanRoleId !== undefined) {
      const cleanRoleId = p.humanRoleId.replace(/[<@&\s]/g, '');
      humanRoles = cleanRoleId ? [cleanRoleId] : [];
    }

    let botRoles = current.botRoles || [];
    if (p.botRoleId !== undefined) {
      const cleanRoleId = p.botRoleId.replace(/[<@&\s]/g, '');
      botRoles = cleanRoleId ? [cleanRoleId] : [];
    }

    let inviteRoles = current.inviteRoles || [];
    if (p.inviteCode && p.inviteRoleId) {
      const cleanRoleId = p.inviteRoleId.replace(/[<@&\s]/g, '');
      const code = p.inviteCode.trim();
      const id = Date.now().toString();
      inviteRoles = [...inviteRoles.filter(r => r.code !== code), { id, code, label: `Invite ${code}`, roles: [cleanRoleId] }];
    }

    const nextConfig = {
      humanRoles,
      botRoles,
      inviteRoles,
    };

    await repos.autoroleRepo.save(msg.guild.id, nextConfig);
    return '✅ تم تحديث إعدادات الرتب التلقائية بنجاح في قاعدة البيانات!';
  },
};
