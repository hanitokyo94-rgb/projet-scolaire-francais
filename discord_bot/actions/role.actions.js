const { PermissionFlagsBits } = require('discord.js');
const { resolveRole, resolveChannel } = require('../utils/helpers');

module.exports = {
  create_role: async (msg, p) => {
    const r = await msg.guild.roles.create({
      name: p.name || 'دور جديد',
      color: p.color || '#5865F2',
      hoist: p.hoist === 'true',
      mentionable: p.mentionable === 'true',
      position: p.position ? parseInt(p.position) : undefined,
      permissions: p.permissions || [],
      reason: p.reason || 'تم الإنشاء بواسطة Flyt',
    });
    return `✅ تم إنشاء الرتبة **${r.name}**`;
  },

  delete_role: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    const name = r.name;
    await r.delete(p.reason || 'حذف بواسطة Flyt');
    return `🗑️ تم حذف الرتبة **${name}**`;
  },

  rename_role: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    await r.setName(p.name || p.newName);
    return `✏️ تم تغيير اسم الرتبة إلى **${p.name || p.newName}**`;
  },

  set_role_color: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    await r.setColor(p.color || '#5865F2');
    return `🎨 تم تغيير لون الرتبة **${r.name}**`;
  },

  set_role_hoist: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    await r.setHoist(p.hoist !== 'false');
    return `📌 تم ${p.hoist !== 'false' ? 'تفعيل' : 'إيقاف'} العرض المنفصل لـ **${r.name}**`;
  },

  set_role_mentionable: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    await r.setMentionable(p.mentionable === 'true');
    return `🔔 تم ${p.mentionable === 'true' ? 'تفعيل' : 'إيقاف'} الإشارة لـ **${r.name}**`;
  },

  set_role_permissions: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    const perms = p.permissions || p.perms || '';
    const permArr = perms.split('|').filter(Boolean);
    await r.setPermissions(permArr);
    return `⚙️ تم تحديث صلاحيات **${r.name}**`;
  },

  add_role_to_user: async (msg, p) => {
    const member = await msg.guild.members.fetch(p.userId).catch(() => null);
    if (!member) throw new Error('العضو غير موجود');
    const r = resolveRole(msg, p.roleId);
    await member.roles.add(r);
    return `✅ تم إضافة رتبة **${r.name}** لـ **${member.user.username}**`;
  },

  remove_role_from_user: async (msg, p) => {
    const member = await msg.guild.members.fetch(p.userId).catch(() => null);
    if (!member) throw new Error('العضو غير موجود');
    const r = resolveRole(msg, p.roleId);
    await member.roles.remove(r);
    return `✅ تم إزالة رتبة **${r.name}** من **${member.user.username}**`;
  },

  toggle_role: async (msg, p) => {
    const member = await msg.guild.members.fetch(p.userId).catch(() => null);
    if (!member) throw new Error('العضو غير موجود');
    const r = resolveRole(msg, p.roleId);
    if (member.roles.cache.has(r.id)) {
      await member.roles.remove(r);
      return `✅ تم إزالة رتبة **${r.name}** من **${member.user.username}**`;
    } else {
      await member.roles.add(r);
      return `✅ تم إضافة رتبة **${r.name}** لـ **${member.user.username}**`;
    }
  },

  add_role_to_all: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    const members = await msg.guild.members.fetch();
    let count = 0;
    for (const [, m] of members) {
      if (!m.user.bot && !m.roles.cache.has(r.id)) {
        await m.roles.add(r).catch(() => {});
        count++;
      }
    }
    return `✅ تم إضافة رتبة **${r.name}** لـ **${count}** عضو`;
  },

  remove_role_from_all: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    const members = await msg.guild.members.fetch();
    let count = 0;
    for (const [, m] of members) {
      if (m.roles.cache.has(r.id)) {
        await m.roles.remove(r).catch(() => {});
        count++;
      }
    }
    return `✅ تم إزالة رتبة **${r.name}** من **${count}** عضو`;
  },

  give_role_all: async (msg, p) => {
    // alias for add_role_to_all
    return module.exports.add_role_to_all(msg, p);
  },

  remove_role_all: async (msg, p) => {
    // alias for remove_role_from_all
    return module.exports.remove_role_from_all(msg, p);
  },

  set_role_position: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    await r.setPosition(parseInt(p.position));
    return `📍 تم تغيير ترتيب **${r.name}**`;
  },

  role_info: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    const members = msg.guild.members.cache.filter(m => m.roles.cache.has(r.id));
    return [
      `📋 معلومات الرتبة **${r.name}**`,
      `ID: \`${r.id}\``,
      `اللون: ${r.hexColor}`,
      `الأعضاء: ${members.size}`,
      `مذكورة: ${r.mentionable ? 'نعم' : 'لا'}`,
      `عرض منفصل: ${r.hoist ? 'نعم' : 'لا'}`,
      `الترتيب: ${r.position}`,
      `الصلاحيات: ${r.permissions.toArray().length} صلاحية`,
    ].join('\n');
  },

  list_roles: async (msg, p) => {
    const roles = msg.guild.roles.cache
      .filter(r => r.name !== '@everyone')
      .sort((a, b) => b.position - a.position)
      .map(r => `${r} → **${r.members.size}** عضو`);
    const chunks = [];
    for (let i = 0; i < roles.length; i += 30) chunks.push(roles.slice(i, i + 30).join('\n'));
    return chunks;
  },

  create_role_with_permissions: async (msg, p) => {
    const permArr = (p.permissions || p.perms || 'SendMessages,ReadMessageHistory,ViewChannel').split(',').filter(Boolean);
    const r = await msg.guild.roles.create({
      name: p.name || 'دور مخصص',
      color: p.color || '#5865F2',
      hoist: p.hoist === 'true',
      mentionable: p.mentionable === 'true',
      permissions: permArr,
      reason: p.reason || 'تم الإنشاء بواسطة Flyt',
    });
    return `✅ تم إنشاء الرتبة **${r.name}** مع صلاحيات مخصصة`;
  },

  add_role_bots: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    const members = await msg.guild.members.fetch();
    let count = 0;
    for (const [, m] of members) {
      if (m.user.bot && !m.roles.cache.has(r.id)) {
        await m.roles.add(r).catch(() => {});
        count++;
      }
    }
    return `✅ تم إضافة رتبة **${r.name}** لـ **${count}** بوت`;
  },

  remove_role_bots: async (msg, p) => {
    const r = resolveRole(msg, p.roleId);
    const members = await msg.guild.members.fetch();
    let count = 0;
    for (const [, m] of members) {
      if (m.user.bot && m.roles.cache.has(r.id)) {
        await m.roles.remove(r).catch(() => {});
        count++;
      }
    }
    return `✅ تم إزالة رتبة **${r.name}** من **${count}** بوت`;
  },
};
