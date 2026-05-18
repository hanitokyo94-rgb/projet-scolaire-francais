const { ChannelType, PermissionFlagsBits } = require('discord.js');
const { ch, resolveChannel, resolveRole, buildPermObj } = require('../utils/helpers');

module.exports = {
  create_text_channel: async (msg, p) => {
    const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
    const permOverwrites = [];
    if (p.allow || p.deny) {
      const roleTarget = p.roleId ? resolveRole(msg, p.roleId) : msg.guild.roles.everyone;
      const allow = buildPermObj(p.allow || '', true);
      const deny  = buildPermObj(p.deny  || '', false);
      permOverwrites.push({ id: roleTarget.id, ...allow, ...deny });
    }
    const c = await msg.guild.channels.create({
      name: p.name || p.channelName || 'قناة-جديدة',
      type: ChannelType.GuildText,
      parent: parent?.id,
      topic: p.topic,
      nsfw: p.nsfw === 'true',
      rateLimitPerUser: parseInt(p.slowmode) || 0,
      position: p.position ? parseInt(p.position) : undefined,
      permissionOverwrites: permOverwrites.length ? permOverwrites : undefined,
    });
    return `✅ تم إنشاء القناة النصية **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
  },

  create_voice_channel: async (msg, p) => {
    const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
    const permOverwrites = [];
    if (p.allow || p.deny) {
      const roleTarget = p.roleId ? resolveRole(msg, p.roleId) : msg.guild.roles.everyone;
      const allow = buildPermObj(p.allow || '', true);
      const deny  = buildPermObj(p.deny  || '', false);
      permOverwrites.push({ id: roleTarget.id, ...allow, ...deny });
    }
    const c = await msg.guild.channels.create({
      name: p.name || p.channelName || 'صوت-جديد',
      type: ChannelType.GuildVoice,
      parent: parent?.id,
      userLimit: parseInt(p.limit) || 0,
      bitrate: parseInt(p.bitrate) || 64000,
      position: p.position ? parseInt(p.position) : undefined,
      permissionOverwrites: permOverwrites.length ? permOverwrites : undefined,
    });
    return `✅ تم إنشاء القناة الصوتية **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
  },

  create_category: async (msg, p) => {
    const permOverwrites = [];
    if (p.allow || p.deny) {
      const roleTarget = p.roleId ? resolveRole(msg, p.roleId) : msg.guild.roles.everyone;
      const allow = buildPermObj(p.allow || '', true);
      const deny  = buildPermObj(p.deny  || '', false);
      permOverwrites.push({ id: roleTarget.id, ...allow, ...deny });
    }
    const c = await msg.guild.channels.create({
      name: p.name || p.channelName || 'فئة-جديدة',
      type: ChannelType.GuildCategory,
      position: p.position ? parseInt(p.position) : undefined,
      permissionOverwrites: permOverwrites.length ? permOverwrites : undefined,
    });
    return `✅ تم إنشاء الفئة **${c.name}** (ID: ${c.id})`;
  },

  set_category_position: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    await cat.setPosition(parseInt(p.position));
    return `📍 تم تغيير ترتيب الفئة **${cat.name}**`;
  },

  create_stage_channel: async (msg, p) => {
    const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
    const c = await msg.guild.channels.create({
      name: p.name || p.channelName || 'ستيج-جديد',
      type: ChannelType.GuildStageVoice,
      parent: parent?.id,
    });
    return `✅ تم إنشاء قناة الستيج **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
  },

  create_forum_channel: async (msg, p) => {
    const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
    const c = await msg.guild.channels.create({
      name: p.name || p.channelName || 'منتدى-جديد',
      type: ChannelType.GuildForum,
      parent: parent?.id,
      topic: p.topic,
    });
    return `✅ تم إنشاء القناة المنتدى **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
  },

  delete_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const name = c.name;
    await c.delete(p.reason || 'حذف بواسطة Flyt');
    return `🗑️ تم حذف القناة **${name}**`;
  },

  rename_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.setName(p.name || p.newName);
    return `✏️ تم تغيير اسم القناة إلى **${p.name || p.newName}**`;
  },

  set_channel_topic: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.setTopic(p.topic || '');
    return `📝 تم تحديث موضوع **${c.name}**`;
  },

  set_channel_nsfw: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const val = p.nsfw !== 'false';
    await c.setNSFW(val);
    return `🔞 NSFW في **${c.name}**: ${val ? 'مفعّل' : 'موقوف'}`;
  },

  set_channel_slowmode: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const secs = parseInt(p.seconds) || 0;
    await c.setRateLimitPerUser(secs);
    return secs ? `⏱️ تأخير **${c.name}**: ${secs}ث` : `⏱️ تم إلغاء التأخير في **${c.name}**`;
  },

  set_channel_position: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.setPosition(parseInt(p.position));
    return `📍 تم تغيير ترتيب **${c.name}**`;
  },

  move_channel_to_category: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const cat = p.categoryId ? ch(msg.guild, p.categoryId) : null;
    await c.setParent(cat?.id || null, { lockPermissions: p.lockPerms !== 'false' });
    return `📁 تم نقل **${c.name}** إلى ${cat?.name || 'خارج الفئات'}`;
  },

  clone_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const cloned = await c.clone({ name: p.newName || `${c.name}-نسخة` });
    return `📋 تم نسخ **${c.name}** ← **${cloned.name}**`;
  },

  lock_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
    return `🔒 تم قفل **${c.name}**`;
  },

  unlock_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null });
    return `🔓 تم فتح **${c.name}**`;
  },

  hide_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const role = resolveRole(msg, p.roleId);
    await c.permissionOverwrites.edit(role, { ViewChannel: false });
    return `🙈 تم إخفاء **${c.name}** عن **${role.name}**`;
  },

  show_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const role = resolveRole(msg, p.roleId);
    await c.permissionOverwrites.edit(role, { ViewChannel: true });
    return `👁️ تم إظهار **${c.name}** لـ **${role.name}**`;
  },

  hide_channel_for_user: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.permissionOverwrites.edit(p.userId, { ViewChannel: false });
    return `🙈 تم إخفاء **${c.name}** عن المستخدم`;
  },

  show_channel_for_user: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.permissionOverwrites.edit(p.userId, { ViewChannel: true });
    return `👁️ تم إظهار **${c.name}** للمستخدم`;
  },

  reset_channel_permissions: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    await c.permissionOverwrites.set([]);
    return `🔄 تم إعادة ضبط صلاحيات **${c.name}**`;
  },

  set_channel_permissions: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const role = resolveRole(msg, p.roleId);
    const allow = buildPermObj(p.allow, true);
    const deny  = buildPermObj(p.deny,  false);
    await c.permissionOverwrites.edit(role, { ...allow, ...deny });
    return `⚙️ تم ضبط صلاحيات **${role.name}** في **${c.name}**`;
  },

  allow_role_in_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const role = resolveRole(msg, p.roleId);
    const perms = buildPermObj(p.perms || 'ViewChannel|SendMessages|ReadMessageHistory', true);
    await c.permissionOverwrites.edit(role, perms);
    return `✅ تم السماح لـ **${role.name}** في **${c.name}**`;
  },

  deny_role_in_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId);
    const role = resolveRole(msg, p.roleId);
    const perms = buildPermObj(p.perms || 'ViewChannel|SendMessages', false);
    await c.permissionOverwrites.edit(role, perms);
    return `🚫 تم منع **${role.name}** في **${c.name}**`;
  },

  hide_category: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: false });
    const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id);
    for (const [, child] of children) {
      await child.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: false }).catch(() => {});
    }
    return `🙈 تم إخفاء الفئة **${cat.name}** وجميع قنواتها`;
  },

  show_category: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: null });
    const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id);
    for (const [, child] of children) {
      await child.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: null }).catch(() => {});
    }
    return `👁️ تم إظهار الفئة **${cat.name}** وجميع قنواتها`;
  },

  lock_category: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
    const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id && c.type === ChannelType.GuildText);
    for (const [, child] of children) {
      await child.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false }).catch(() => {});
    }
    return `🔒 تم قفل الفئة **${cat.name}** وجميع قنواتها`;
  },

  unlock_category: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null });
    const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id && c.type === ChannelType.GuildText);
    for (const [, child] of children) {
      await child.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null }).catch(() => {});
    }
    return `🔓 تم فتح الفئة **${cat.name}** وجميع قنواتها`;
  },

  delete_category: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    const name = cat.name;
    if (p.deleteChildren === 'true') {
      const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id);
      for (const [, child] of children) await child.delete().catch(() => {});
    }
    await cat.delete();
    return `🗑️ تم حذف الفئة **${name}**`;
  },

  rename_category: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    await cat.setName(p.newName);
    return `✏️ تم تغيير اسم الفئة إلى **${p.newName}**`;
  },

  set_category_permissions: async (msg, p) => {
    const cat = ch(msg.guild, p.categoryId || p.name);
    if (!cat) throw new Error('الفئة غير موجودة');
    const role = resolveRole(msg, p.roleId);
    const allow = buildPermObj(p.allow, true);
    const deny  = buildPermObj(p.deny,  false);
    await cat.permissionOverwrites.edit(role, { ...allow, ...deny });
    return `⚙️ تم ضبط صلاحيات الفئة **${cat.name}**`;
  },
};
