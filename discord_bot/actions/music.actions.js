'use strict';

/**
 * Modular Music Actions — نظام الموسيقى عبر Lavalink
 * متوافق بالكامل مع engine الموسيقى الموحد في discord_bot/lavalink
 */

function lavalink() {
  return require('../lavalink');
}

const actions = {
  play: async (msg, p) => {
    const query = p.query || p.song || p.message || p.url;
    if (!query) throw new Error('يرجى كتابة اسم أو رابط أغنية');
    const result = await lavalink().playMusic(msg, query, p.userId || msg.author?.id);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  play_music: async (msg, p) => {
    const query = p.query || p.song || p.message || p.url;
    if (!query) throw new Error('يرجى كتابة اسم أو رابط أغنية');
    const result = await lavalink().playMusic(msg, query, p.userId || msg.author?.id);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  skip: async (msg, p) => {
    const result = await lavalink().skipTrack(msg.guildId);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  skip_music: async (msg, p) => {
    const result = await lavalink().skipTrack(msg.guildId);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  stop: async (msg, p) => {
    return await lavalink().stopMusic(msg.guildId);
  },

  stop_music: async (msg, p) => {
    return await lavalink().stopMusic(msg.guildId);
  },

  pause: async (msg, p) => {
    const result = await lavalink().pauseMusic(msg.guildId);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  pause_music: async (msg, p) => {
    const result = await lavalink().pauseMusic(msg.guildId);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  resume: async (msg, p) => {
    const result = await lavalink().resumeMusic(msg.guildId);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  resume_music: async (msg, p) => {
    const result = await lavalink().resumeMusic(msg.guildId);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  volume: async (msg, p) => {
    const raw = p.volume || p.level || '100';
    const result = await lavalink().setVolume(msg.guildId, raw);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  set_volume: async (msg, p) => {
    const raw = p.volume || p.level || '100';
    const result = await lavalink().setVolume(msg.guildId, raw);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  now_playing: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    const t = q?.current;
    if (!t) throw new Error('لا توجد موسيقى تُشغَّل حالياً');
    return `🎵 **يُشغَّل الآن:** ${t.title}\n> 👤 بواسطة: ${t.requester || 'مجهول'}\n> ⏱️ المدة: ${t.durationStr || '?'}`;
  },

  nowplaying: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    const t = q?.current;
    if (!t) throw new Error('لا توجد موسيقى تُشغَّل حالياً');
    return `🎵 **يُشغَّل الآن:** ${t.title}\n> 👤 بواسطة: ${t.requester || 'مجهول'}\n> ⏱️ المدة: ${t.durationStr || '?'}`;
  },

  queue: async (msg, p) => {
    const text = lavalink().showQueue(msg.guildId);
    if (text.startsWith('📋 القائمة فارغة')) throw new Error('قائمة التشغيل فارغة');
    return text;
  },

  queue_list: async (msg, p) => {
    const text = lavalink().showQueue(msg.guildId);
    if (text.startsWith('📋 القائمة فارغة')) throw new Error('قائمة التشغيل فارغة');
    return text;
  },

  show_queue: async (msg, p) => {
    const text = lavalink().showQueue(msg.guildId);
    if (text.startsWith('📋 القائمة فارغة')) throw new Error('قائمة التشغيل فارغة');
    return text;
  },

  shuffle: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    if (!q?.tracks?.length) throw new Error('قائمة التشغيل فارغة');
    for (let i = q.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q.tracks[i], q.tracks[j]] = [q.tracks[j], q.tracks[i]];
    }
    return `🔀 تم خلط ${q.tracks.length} أغنية في القائمة`;
  },

  shuffle_queue: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    if (!q?.tracks?.length) throw new Error('قائمة التشغيل فارغة');
    for (let i = q.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q.tracks[i], q.tracks[j]] = [q.tracks[j], q.tracks[i]];
    }
    return `🔀 تم خلط ${q.tracks.length} أغنية في القائمة`;
  },

  loop: async (msg, p) => {
    return lavalink().toggleLoop(msg.guildId);
  },

  loop_queue: async (msg, p) => {
    return lavalink().toggleLoop(msg.guildId);
  },

  toggle_loop: async (msg, p) => {
    return lavalink().toggleLoop(msg.guildId);
  },

  remove_song: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    if (!q?.tracks?.length) throw new Error('قائمة التشغيل فارغة');
    const idx = parseInt(p.index || p.position || '1', 10) - 1;
    if (!Number.isFinite(idx) || idx < 0 || idx >= q.tracks.length) throw new Error('رقم غير صحيح');
    const removed = q.tracks.splice(idx, 1)[0];
    return `🗑️ تم حذف **${removed.title}** من القائمة`;
  },

  remove_track: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    if (!q?.tracks?.length) throw new Error('قائمة التشغيل فارغة');
    const idx = parseInt(p.index || p.position || '1', 10) - 1;
    if (!Number.isFinite(idx) || idx < 0 || idx >= q.tracks.length) throw new Error('رقم غير صحيح');
    const removed = q.tracks.splice(idx, 1)[0];
    return `🗑️ تم حذف **${removed.title}** من القائمة`;
  },

  clear_queue: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    const count = q?.tracks?.length || 0;
    if (q) q.tracks = [];
    return `🧹 تم مسح ${count} أغنية من القائمة`;
  },

  move_song: async (msg, p) => {
    const q = lavalink().getQueue(msg.guildId);
    if (!q?.tracks?.length) throw new Error('قائمة التشغيل فارغة');
    const from = parseInt(p.from, 10) - 1;
    const to = parseInt(p.to, 10) - 1;
    if (from < 0 || from >= q.tracks.length || to < 0 || to >= q.tracks.length) throw new Error('رقم غير صحيح');
    const [song] = q.tracks.splice(from, 1);
    q.tracks.splice(to, 0, song);
    return `🔀 تم نقل **${song.title}** إلى الموقع ${to + 1}`;
  },

  join_vc: async (msg, p) => {
    const result = await lavalink().joinVoice(msg, null, p.userId || msg.author?.id);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  join_voice: async (msg, p) => {
    const result = await lavalink().joinVoice(msg, null, p.userId || msg.author?.id);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  come: async (msg, p) => {
    const result = await lavalink().joinVoice(msg, null, p.userId || msg.author?.id);
    if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
    return result;
  },

  leave_vc: async (msg, p) => {
    return await lavalink().leaveVoice(msg.guildId);
  },

  leave_voice: async (msg, p) => {
    return await lavalink().leaveVoice(msg.guildId);
  },
};

module.exports = actions;
