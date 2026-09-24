'use strict';

const { getRepos } = require('../services/db');
const { mergeStreakSettings } = require('../../shared/config/streak-defaults');
const { mem } = require('../utils/helpers');
const streakEngine = require('../ActionTools/streak');

const SETTINGS_NS = 'streak_settings';
const DATA_NS = 'streak_data';

async function loadStreakSettings(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
    return mergeStreakSettings(stored);
  } catch {
    return mergeStreakSettings({});
  }
}

async function loadStreakData(guildId) {
  try {
    const repos = getRepos();
    return (await repos.jsonDocumentRepo.getOrDefault(DATA_NS, guildId, {})) || {};
  } catch {
    return {};
  }
}

/** Same record shape the engine uses (ActionTools/streak.js ensureUser). */
function emptyStats(settings) {
  return {
    current: 0,
    best: 0,
    lastDay: null,
    freezes: settings?.freezes?.starting || 0,
    points: 0,
    milestonesHit: [],
    msgCount: 0,
    countedEvents: 0,
  };
}

module.exports = {
  // ── ليدربورد الستريك ──
  show_streak_leaderboard: async (msg) => {
    const data = await loadStreakData(msg.guild.id);
    const members = Object.entries(data)
      .filter(([id, u]) => !id.startsWith('__') && u && typeof u === 'object')
      .map(([userId, u]) => ({
        userId,
        currentStreak: u.current || 0,
        longestStreak: u.best || 0,
        points: u.points || 0,
      }));

    if (members.length === 0) {
      return '🔥 لا توجد سجلات ستريك مسجلة للأعضاء حتى الآن في هذا السيرفر.';
    }

    members.sort((a, b) => b.currentStreak - a.currentStreak || b.points - a.points);
    const top = members.slice(0, 10);
    const medals = ['🥇', '🥈', '🥉'];
    const lines = top.map((m, idx) => {
      const badge = medals[idx] || `**#${idx + 1}**`;
      return `${badge} <@${m.userId}> — 🔥 **${m.currentStreak}** يوم (أطول: ${m.longestStreak}) • 💎 **${m.points}** نقطة`;
    });

    return `🏆 **لوحة صدارة الستريك (Top Streak Members):**\n\n${lines.join('\n')}`;
  },

  // ── عرض ستريك العضو ──
  get_user_streak: async (msg, p) => {
    const target = p?.userId || p?.user || p?.member || msg.author.id;
    const member = await mem(msg.guild, target);
    const targetId = member ? member.id : String(target).replace(/[<@!>\s]/g, '');

    const data = await loadStreakData(msg.guild.id);
    const s = data[targetId] || emptyStats(await loadStreakSettings(msg.guild.id));

    return [
      `🔥 **سجل ستريك <@${targetId}>:**`,
      `• السلسلة الحالية: **${s.current || 0}** يوم متواصل`,
      `• أطول سلسلة سابقة: **${s.best || 0}** يوم`,
      `• رصيد النقاط: 💎 **${s.points || 0}** نقطة`,
      `• دروع التجميد: 🧊 **${s.freezes || 0}** تجميد متاح`,
    ].join('\n');
  },

  // ── منح نقاط ستريك ──
  give_streak_points: async (msg, p) => {
    const target = p?.userId || p?.user || p?.member;
    if (!target) throw new Error('يرجى تحديد العضو لمنحه النقاط');
    const member = await mem(msg.guild, target);
    const targetId = member ? member.id : String(target).replace(/[<@!>\s]/g, '');
    const amount = parseInt(p?.points || p?.amount || p?.pts) || 10;

    const settings = await loadStreakSettings(msg.guild.id);
    const data = await loadStreakData(msg.guild.id);
    if (!data[targetId] || typeof data[targetId] !== 'object') {
      data[targetId] = emptyStats(settings);
    }
    data[targetId].points = (data[targetId].points || 0) + amount;

    const repos = getRepos();
    await repos.jsonDocumentRepo.save(DATA_NS, msg.guild.id, data);

    return `💎 تم منح **${amount}** نقطة ستريك لـ <@${targetId}> (الرصيد الجديد: **${data[targetId].points}** نقطة).`;
  },

  // ── تصفير ستريك العضو ──
  reset_user_streak: async (msg, p) => {
    const target = p?.userId || p?.user || p?.member;
    if (!target) throw new Error('يرجى تحديد العضو لتصفير الستريك');
    const member = await mem(msg.guild, target);
    const targetId = member ? member.id : String(target).replace(/[<@!>\s]/g, '');

    const data = await loadStreakData(msg.guild.id);
    if (data[targetId] && typeof data[targetId] === 'object') {
      data[targetId].current = 0;
      data[targetId].milestonesHit = [];
      const repos = getRepos();
      await repos.jsonDocumentRepo.save(DATA_NS, msg.guild.id, data);
    }

    return `🔄 تم تصفير السلسلة اليومية لـ <@${targetId}> بنجاح.`;
  },

  // ── قراءة وحفظ إعدادات الستريك ──
  get_streak_config: async (msg) => {
    const cfg = await loadStreakSettings(msg.guild.id);
    return `🔥 **إعدادات نظام الستريك:**\n• الحالة: ${cfg.enabled ? 'مفعّل ✅' : 'معطّل ❌'}\n• احتساب الشات: ${cfg.activeDay?.message ? 'نعم' : 'لا'}\n• احتساب الفويس: ${cfg.activeDay?.voice ? 'نعم' : 'لا'}\n• قناة الليدربورد: ${cfg.leaderboard?.channelId ? `<#${cfg.leaderboard.channelId}>` : 'غير محددة'}`;
  },

  save_streak_config: async (msg, p) => {
    const current = await loadStreakSettings(msg.guild.id);
    const updated = mergeStreakSettings({ ...current, ...(p?.data || p || {}) });
    updated.updatedAt = new Date().toISOString();
    const repos = getRepos();
    await repos.jsonDocumentRepo.save(SETTINGS_NS, msg.guild.id, updated);
    try { streakEngine.invalidate(msg.guild.id); } catch { /* optional */ }
    return `✅ تم تحديث إعدادات نظام الستريك بنجاح!`;
  },
};
