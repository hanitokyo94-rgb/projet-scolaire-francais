const { resolveChannel } = require('../utils/helpers');
const { getQueue } = require('../managers/music-queue.manager');

module.exports = {
  play: async (msg, p) => {
    const query = p.query || p.song || p.url;
    if (!query) throw new Error('يرجى تقديم رابط أو اسم أغنية');
    const voice = msg.member.voice.channel;
    if (!voice) throw new Error('يجب أن تكون في روم صوتي');
    const queue = getQueue(msg.guild.id);
    queue.textChannel = msg.channel;
    queue.connection = queue.connection || null;
    const { searchYouTube } = require('../utils/helpers');
    const result = await searchYouTube(query);
    queue.songs.push({ title: result.title, url: result.url, requestedBy: msg.author.id });
    if (!queue.connection) {
      try {
        queue.connection = await voice.join();
      } catch (e) {
        throw new Error('لا يمكن الاتصال بالروم الصوتي');
      }
    }
    return `🎵 تمت إضافة **${result.title}** إلى قائمة الانتظار`;
  },

  skip: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    if (!queue.songs.length) throw new Error('لا توجد أغاني في القائمة');
    queue.songs.shift();
    if (queue.songs.length > 0) {
      const { searchYouTube } = require('../utils/helpers');
      const next = queue.songs[0];
      const result = await searchYouTube(next.url || next.title);
      // Dispatch next song
      return `⏭️ تم تخطي الأغنية. الآن: **${result.title}**`;
    }
    return `⏭️ تم تخطي الأغنية. القائمة فارغة`;
  },

  stop: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    queue.songs = [];
    if (queue.connection) {
      queue.connection.destroy();
      queue.connection = null;
    }
    return `⏹️ تم إيقاف الموسيقى وتنظيف القائمة`;
  },

  queue_list: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    if (!queue.songs.length) return 'قائمة الانتظار فارغة';
    return queue.songs.map((s, i) => `${i + 1}. **${s.title}** — <@${s.requestedBy}>`).join('\n');
  },

  now_playing: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    if (!queue.songs.length) return 'لا شيء يُشغل حالياً';
    return `🎶 الآن: **${queue.songs[0].title}**`;
  },

  volume: async (msg, p) => {
    const vol = parseInt(p.volume || p.level) || 50;
    const queue = getQueue(msg.guild.id);
    if (queue.player) {
      queue.player.state.volume = vol / 100;
    }
    return `🔊 تم ضبط الصوت: ${vol}%`;
  },

  pause: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    if (queue.player) {
      queue.player.pause();
      return `⏸️ تم الإيقاف المؤقت`;
    }
    return 'لا يوجد مشغل نشط';
  },

  resume: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    if (queue.player) {
      queue.player.unpause();
      return `▶️ تم الاستئناف`;
    }
    return 'لا يوجد مشغل نشط';
  },

  shuffle: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    if (queue.songs.length < 2) throw new Error('تحتاج إلى أغنيتين على الأقل');
    const current = queue.songs.shift();
    for (let i = queue.songs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue.songs[i], queue.songs[j]] = [queue.songs[j], queue.songs[i]];
    }
    queue.songs.unshift(current);
    return `🔀 تم خلط ${queue.songs.length - 1} أغنية`;
  },

  loop: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    queue.loop = !queue.loop;
    return `🔁 التكرار: ${queue.loop ? 'مفعّل' : 'موقوف'}`;
  },

  remove_song: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    const idx = parseInt(p.index || p.position) - 1;
    if (idx < 0 || idx >= queue.songs.length) throw new Error('رقم الأغنية غير صحيح');
    const removed = queue.songs.splice(idx, 1)[0];
    return `🗑️ تم إزالة **${removed.title}** من القائمة`;
  },

  clear_queue: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    const count = queue.songs.length;
    queue.songs = [];
    return `🧹 تم مسح ${count} أغنية من القائمة`;
  },

  move_song: async (msg, p) => {
    const queue = getQueue(msg.guild.id);
    const from = parseInt(p.from) - 1;
    const to = parseInt(p.to) - 1;
    if (from < 0 || from >= queue.songs.length || to < 0 || to >= queue.songs.length) throw new Error('رقم غير صحيح');
    const [song] = queue.songs.splice(from, 1);
    queue.songs.splice(to, 0, song);
    return `🔀 تم نقل **${song.title}** إلى الموقع ${to + 1}`;
  },

  join_vc: async (msg, p) => {
    const voice = msg.member.voice.channel;
    if (!voice) throw new Error('يجب أن تكون في روم صوتي');
    await voice.join();
    return `🔊 انضممت إلى **${voice.name}**`;
  },

  leave_vc: async (msg, p) => {
    const voice = msg.guild.members.me.voice.channel;
    if (voice) {
      const queue = getQueue(msg.guild.id);
      if (queue.connection) { queue.connection.destroy(); queue.connection = null; }
      queue.songs = [];
    }
    return `👋 غادرت الروم الصوتي`;
  },
};
