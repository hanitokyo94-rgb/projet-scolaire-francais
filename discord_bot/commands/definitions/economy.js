'use strict';
// ─── Commands · definitions/economy.js ───────────────────────────────────────
// A light per-guild economy stored in the shared jsonDocumentRepo
// (namespace "drox_economy") — same DB the dashboard reads from, so it can
// be extended with dashboard management later without any migration.

const { EmbedBuilder } = require('discord.js');
const { droxEmbed } = require('../helpers');

const OPT = { USER: 6 };
const NS = 'drox_economy';
const DAILY_BASE = 100;
const DAY_MS = 86_400_000;

async function loadEconomy(repos, guildId) {
  try {
    return (await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {})) || {};
  } catch {
    return {};
  }
}

async function saveEconomy(repos, guildId, data) {
  await repos.jsonDocumentRepo.save(NS, guildId, data);
}

function getUser(data, userId) {
  data.users = data.users && typeof data.users === 'object' ? data.users : {};
  data.users[userId] = data.users[userId] || { balance: 0, lastDaily: 0, streak: 0 };
  return data.users[userId];
}

module.exports = [
  {
    id: 'daily',
    name: 'daily',
    category: 'economy',
    defaultPermission: null,
    registration: () => ({
      name: 'daily',
      description: 'Claim your daily reward',
      description_localizations: { ar: 'استلام المكافأة اليومية' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const repos = ctx.repos();
      const data = await loadEconomy(repos, interaction.guild.id);
      const user = getUser(data, interaction.user.id);
      const now = Date.now();
      const last = Number(user.lastDaily) || 0;
      if (now - last < DAY_MS) {
        const remaining = DAY_MS - (now - last);
        const hours = Math.floor(remaining / 3600000);
        const minutes = Math.floor((remaining % 3600000) / 60000);
        return {
          content: ctx.bi(`You already claimed today — come back in **${hours}h ${minutes}m**.`, `استلمت مكافأة النهاردة خلاص — ارجع بعد **${hours} ساعة و${minutes} دقيقة**.`),
          ephemeral: true,
        };
      }
      // Consecutive-day streak bonus (up to +50%).
      const continued = now - last < 2 * DAY_MS;
      user.streak = continued ? (Number(user.streak) || 0) + 1 : 1;
      const bonus = Math.min(0.5, (user.streak - 1) * 0.05);
      const amount = Math.round(DAILY_BASE * (1 + bonus));
      user.balance = (Number(user.balance) || 0) + amount;
      user.lastDaily = now;
      await saveEconomy(repos, interaction.guild.id, data);
      return {
        embeds: [droxEmbed(ctx.lang, ctx.bi('Daily reward claimed', 'تم استلام المكافأة اليومية'), `🪙 **+${amount}** ${ctx.bi('coins', 'كوينز')}\n🔥 ${ctx.bi('Streak', 'ستريك')}: **${user.streak}** ${ctx.bi(['day', 'يوم'])}\n💼 ${ctx.bi('Balance', 'الرصيد')}: **${user.balance}**`)],
      };
    },
  },

  {
    id: 'balance',
    name: 'balance',
    category: 'economy',
    defaultPermission: null,
    registration: () => ({
      name: 'balance',
      description: 'Show your wallet balance',
      description_localizations: { ar: 'عرض رصيد المحفظة' },
      dm_permission: false,
      options: [{ type: OPT.USER, name: 'member', description: 'Target member (default: you)', description_localizations: { ar: 'العضو (افتراضي: أنت)' }, required: false }],
    }),
    execute: async (interaction, ctx) => {
      const member = (await interaction.options.getMember('member')) || interaction.member;
      const repos = ctx.repos();
      const data = await loadEconomy(repos, interaction.guild.id);
      const user = getUser(data, member.id);
      return {
        embeds: [new EmbedBuilder().setColor(0xFF6B00).setTitle(`💼 ${member.displayName}`).setDescription(`🪙 **${user.balance || 0}** ${ctx.bi('coins', 'كوينز')}\n🔥 ${ctx.bi('Streak', 'ستريك')}: **${user.streak || 0}** ${ctx.bi('days', 'يوم')}`).setTimestamp()],
      };
    },
  },
];
