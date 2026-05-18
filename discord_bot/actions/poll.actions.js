const { resolveChannel } = require('../utils/helpers');

module.exports = {
  create_poll: async (msg, p) => {
    const question = p.question || p.title || 'استطلاع رأي';
    const options = (p.options || '').split('|').filter(Boolean);
    if (options.length < 2) throw new Error('يرجى تقديم خيارين على الأقل مفصولين بـ |');
    const emojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
    const lines = options.map((o, i) => `${emojis[i] || '⬜'} ${o.trim()}`).join('\n');
    const pollMsg = await msg.channel.send(`📊 **${question}**\n\n${lines}\n\n_صوّت بإضافة تفاعل_`);
    for (let i = 0; i < Math.min(options.length, emojis.length); i++) {
      await pollMsg.react(emojis[i]).catch(() => {});
    }
    return null;
  },

  quick_poll: async (msg, p) => {
    const question = p.question || p.title || 'استطلاع سريع';
    const pollMsg = await msg.channel.send(`📊 **${question}**\n\n✅ موافق\n❌ غير موافق`);
    await pollMsg.react('✅');
    await pollMsg.react('❌');
    return null;
  },

  end_poll: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    const results = [];
    for (const [, reaction] of m.reactions.cache) {
      if (reaction.emoji.name !== '⭐') {
        results.push(`${reaction.emoji}: ${reaction.count - 1} صوت`);
      }
    }
    return `📊 **نتائج الاستطلاع**\n${results.join('\n')}`;
  },
};
