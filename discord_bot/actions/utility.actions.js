const { resolveChannel } = require('../utils/helpers');

module.exports = {
  ping: async (msg, p) => {
    const latency = Date.now() - msg.createdTimestamp;
    return `🏓 بونغ! ${latency}ms\n🌐 WebSocket: ${msg.client.ws.ping}ms`;
  },

  calculate: async (msg, p) => {
    const expr = p.expression || p.expr || p.query;
    if (!expr) throw new Error('يرجى تقديم تعبير رياضي');
    try {
      const result = Function('"use strict"; return (' + expr + ')')();
      return `🧮 **${expr}** = ${result}`;
    } catch {
      throw new Error('تعبير رياضي غير صحيح');
    }
  },

  random_number: async (msg, p) => {
    const min = parseInt(p.min) || 1;
    const max = parseInt(p.max) || 100;
    const num = Math.floor(Math.random() * (max - min + 1)) + min;
    return `🎲 رقم عشوائي: **${num}** (بين ${min} و ${max})`;
  },

  choose: async (msg, p) => {
    const options = (p.options || p.choices || '').split('|').filter(Boolean);
    if (options.length < 2) throw new Error('اختر خيارين على الأقل مفصولين بـ |');
    const chosen = options[Math.floor(Math.random() * options.length)];
    return `🤔 أختار: **${chosen}**`;
  },

  poll_create: async (msg, p) => {
    const question = p.question || p.title || 'استطلاع';
    const options = (p.options || '').split('|').filter(Boolean);
    const emojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
    const lines = options.map((o, i) => `${emojis[i] || '⬜'} ${o.trim()}`).join('\n');
    const pollMsg = await msg.channel.send(`📊 **${question}**\n\n${lines}\n\n_صوّت بالتفاعلات أدناه_`);
    for (let i = 0; i < Math.min(options.length, emojis.length); i++) {
      await pollMsg.react(emojis[i]);
    }
    return null;
  },

  say: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    await c.send(p.message || p.content || p.text);
    return `✅ تم إرسال الرسالة`;
  },

  echo: async (msg, p) => {
    return p.message || p.content || p.text || '';
  },

  color_info: async (msg, p) => {
    const hex = (p.color || p.hex || '#5865F2').replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `🎨 اللون **#${hex}**\nRGB: ${r}, ${g}, ${b}\nhttps://www.color-hex.com/color/${hex}`;
  },

  encode: async (msg, p) => {
    const text = p.text || p.content;
    const type = (p.type || 'base64').toLowerCase();
    if (type === 'base64') return Buffer.from(text).toString('base64');
    if (type === 'binary') return text.split('').map(c => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');
    if (type === 'hex') return Buffer.from(text).toString('hex');
    if (type === 'uri') return encodeURIComponent(text);
    throw new Error('نوع ترميز غير معروف (base64, binary, hex, uri)');
  },

  decode: async (msg, p) => {
    const text = p.text || p.content;
    const type = (p.type || 'base64').toLowerCase();
    if (type === 'base64') return Buffer.from(text, 'base64').toString('utf8');
    if (type === 'hex') return Buffer.from(text, 'hex').toString('utf8');
    if (type === 'uri') return decodeURIComponent(text);
    throw new Error('نوع فك غير معروف (base64, hex, uri)');
  },

  qr_code: async (msg, p) => {
    const data = p.data || p.text || p.content;
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(data)}`;
  },

  translate: async (msg, p) => {
    const text = p.text || p.content;
    const target = p.target || p.to || 'ar';
    return `🌐 ترجمة: [${text}] → (${target}) — يتطلب API ترجمة`;
  },

  shorten_url: async (msg, p) => {
    const url = p.url || p.link;
    return `🔗 رابط مختصر: يتخدم API تقصير (مثل is.gd أو tinyurl)`;
  },

  weather: async (msg, p) => {
    const city = p.city || p.location;
    return `🌤️ طقس **${city || 'غير محدد'}**: يتطلب API طقس`;
  },

  reminder: async (msg, p) => {
    const time = parseInt(p.time || p.minutes) || 5;
    const text = p.text || p.message || 'تذكير';
    setTimeout(() => {
      msg.channel.send(`⏰ <@${msg.author.id}> تذكير: ${text}`);
    }, time * 60 * 1000);
    return `⏰ تم ضبط تذكير بعد ${time} دقيقة`;
  },

  timer: async (msg, p) => {
    const seconds = parseInt(p.seconds || p.time || p.duration) || 10;
    setTimeout(() => {
      msg.channel.send(`⏱️ <@${msg.author.id}> انتهى المؤقت!`);
    }, seconds * 1000);
    return `⏱️ تم ضبط مؤقت لـ ${seconds} ثانية`;
  },

  urban_dictionary: async (msg, p) => {
    const term = p.term || p.query || p.word;
    return `📖 **${term}**: يتطلب API Urban Dictionary`;
  },

  crypto_price: async (msg, p) => {
    const coin = (p.coin || p.currency || 'bitcoin').toLowerCase();
    return `💰 **${coin}**: يتطلب API أسعار العملات الرقمية`;
  },

  math: async (msg, p) => {
    return module.exports.calculate(msg, p);
  },
};
