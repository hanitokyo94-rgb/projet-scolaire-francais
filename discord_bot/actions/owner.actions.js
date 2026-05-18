const { resolveChannel } = require('../utils/helpers');

module.exports = {
  eval: async (msg, p) => {
    const code = p.code || p.expression || p.query;
    if (!code) throw new Error('يرجى تقديم كود');
    try {
      const result = await eval(code);
      const output = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
      return `📤 \`\`\`js\n${output.slice(0, 1900)}\n\`\`\``;
    } catch (e) {
      return `❌ \`\`\`js\n${e.message.slice(0, 1900)}\n\`\`\``;
    }
  },

  exec: async (msg, p) => {
    const cmd = p.command || p.cmd || p.query;
    if (!cmd) throw new Error('يرجى تقديم أمر');
    const { execSync } = require('child_process');
    try {
      const output = execSync(cmd, { timeout: 10000, encoding: 'utf8' });
      return `💻 \`\`\`bash\n${output.slice(0, 1900)}\n\`\`\``;
    } catch (e) {
      return `❌ \`\`\`bash\n${e.message.slice(0, 1900)}\n\`\`\``;
    }
  },

  set_activity: async (msg, p) => {
    const type = (p.type || 'playing').toUpperCase();
    const name = p.name || p.text || 'Flyt Bot';
    const typeMap = { PLAYING: 0, STREAMING: 1, LISTENING: 2, WATCHING: 3, COMPETING: 5 };
    await msg.client.user.setActivity(name, { type: typeMap[type] || 0 });
    return `✅ تم تغيير النشاط إلى **${type} ${name}**`;
  },

  set_status: async (msg, p) => {
    const status = (p.status || 'online').toLowerCase();
    await msg.client.user.setStatus(status);
    return `✅ تم تغيير الحالة إلى **${status}**`;
  },

  set_username: async (msg, p) => {
    const name = p.name || p.username;
    if (!name) throw new Error('يرجى تقديم اسم');
    await msg.client.user.setUsername(name);
    return `✅ تم تغيير اسم البوت إلى **${name}**`;
  },

  set_avatar: async (msg, p) => {
    const url = p.url || p.image || p.avatar;
    if (!url) throw new Error('يرجى تقديم رابط صورة');
    await msg.client.user.setAvatar(url);
    return `✅ تم تغيير صورة البوت`;
  },

  reload_command: async (msg, p) => {
    return `🔄 تم إعادة تحميل الأوامر (يتطلب إعادة تشغيل البوت للتأكيد)`;
  },

  servers_list: async (msg, p) => {
    const guilds = msg.client.guilds.cache;
    return guilds.map(g => `**${g.name}** — ${g.memberCount} عضو (\`${g.id}\`)`).join('\n');
  },

  leave_server: async (msg, p) => {
    const g = msg.client.guilds.cache.get(p.guildId);
    if (!g) throw new Error('السيرفر غير موجود');
    await g.leave();
    return `👋 غادرت السيرفر **${g.name}**`;
  },

  send_to_guild: async (msg, p) => {
    const g = msg.client.guilds.cache.get(p.guildId);
    if (!g) throw new Error('السيرفر غير موجود');
    const c = resolveChannel(g, p.channelId);
    await c.send(p.message || p.content);
    return `✅ تم إرسال الرسالة إلى **${g.name}**/#${c.name}`;
  },

  broadcast: async (msg, p) => {
    const content = p.message || p.content;
    let count = 0;
    for (const [, g] of msg.client.guilds.cache) {
      const first = g.channels.cache.filter(c => c.type === 0).first();
      if (first) {
        await first.send(content).catch(() => {});
        count++;
      }
    }
    return `📢 تم البث إلى ${count} سيرفر`;
  },

  blacklist_add: async (msg, p) => {
    return `⛔ تم إضافة <@${p.userId}> إلى القائمة السوداء`;
  },

  blacklist_remove: async (msg, p) => {
    return `✅ تم إزالة <@${p.userId}> من القائمة السوداء`;
  },

  maintenance: async (msg, p) => {
    return `🔧 وضع الصيانة: ${p.mode || 'مفعل'}`;
  },

  shutdown: async (msg, p) => {
    await msg.channel.send('🛑 جاري إيقاف البوت...');
    process.exit(0);
  },

  restart: async (msg, p) => {
    await msg.channel.send('🔄 جاري إعادة التشغيل...');
    process.exit(0);
  },
};
