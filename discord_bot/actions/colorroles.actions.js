'use strict';

const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { getRepos } = require('../services/db');
const { mergeColorRolesSettings } = require('../../shared/config/color-roles-defaults');
const { resolveChannel, mem } = require('../utils/helpers');

const SETTINGS_NS = 'color_roles_settings';

async function loadColorRolesSettings(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
    return mergeColorRolesSettings(stored);
  } catch {
    return mergeColorRolesSettings({});
  }
}

function hexToInt(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return Number.isFinite(n) ? n : 0x99aab5;
}

module.exports = {
  // ── إرسال لوحة اختيار الألوان ──
  send_color_palette: async (msg, p) => {
    const target = resolveChannel(msg, p?.channelId || p?.channel);
    const settings = await loadColorRolesSettings(msg.guild.id);
    const colors = settings.customColors && settings.customColors.length > 0
      ? settings.customColors
      : ['#FF5555', '#FFAA00', '#55FF55', '#55FFFF', '#5555FF', '#FF55FF', '#FFFFFF', '#AAAAAA'];

    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setTitle('🎨 لوحة اختيار لون الرتبة')
      .setDescription('اختر لونك المفضل من الأزرار التفاعلية أدناه ليتم تعيينه لك فوراً:')
      .setFooter({ text: 'DORX Color Roles • نظام ألوان الرتب' });

    // Buttons (up to 5 per row, max 25)
    const rows = [];
    let currentRow = new ActionRowBuilder();

    colors.slice(0, 25).forEach((colorHex, idx) => {
      if (currentRow.components.length === 5) {
        rows.push(currentRow);
        currentRow = new ActionRowBuilder();
      }
      currentRow.addComponents(
        new ButtonBuilder()
          .setCustomId(`cr:pick:${idx}`)
          .setLabel(`لون ${idx + 1}`)
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('🎨')
      );
    });

    if (currentRow.components.length > 0) {
      rows.push(currentRow);
    }

    // Reset button
    const resetRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('cr:reset')
        .setLabel('إزالة اللون')
        .setStyle(ButtonStyle.Danger)
        .setEmoji('🗑️')
    );
    rows.push(resetRow);

    await target.send({ embeds: [embed], components: rows });
    return `🎨 تم إرسال لوحة اختيار الألوان إلى <#${target.id}> بنجاح!`;
  },

  // ── منح لون لعضو ──
  assign_color_role: async (msg, p) => {
    const target = p?.userId || p?.user || p?.member || msg.author.id;
    const member = await mem(msg.guild, target);
    if (!member) throw new Error('العضو غير موجود');

    const settings = await loadColorRolesSettings(msg.guild.id);
    const colors = settings.customColors || [];
    const index = parseInt(p?.colorIndex || p?.index || 0);
    const hex = colors[index] || p?.colorHex || '#5865F2';

    const roleName = `color・${index + 1}`;
    let role = msg.guild.roles.cache.find(r => r.name === roleName);
    if (!role) {
      role = await msg.guild.roles.create({
        name: roleName,
        color: hexToInt(hex),
        reason: 'DORX Color Roles',
      });
    }

    await member.roles.add(role);
    return `🎨 تم منح العضو **${member.user.username}** الرتبة الملونة **${roleName}** (${hex}) بنجاح.`;
  },

  // ── قراءة وحفظ إعدادات الألوان ──
  get_color_roles_config: async (msg) => {
    const cfg = await loadColorRolesSettings(msg.guild.id);
    return `🎨 **إعدادات رتب الألوان:**\n• الحالة: ${cfg.enabled ? 'مفعّل ✅' : 'معطّل ❌'}\n• إعطاء لون عند الدخول: ${cfg.colorOnJoin ? 'نعم' : 'لا'}\n• عدد الألوان المتوفرة: ${cfg.customColors?.length || 0} لون`;
  },

  save_color_roles_config: async (msg, p) => {
    const current = await loadColorRolesSettings(msg.guild.id);
    const updated = mergeColorRolesSettings({ ...current, ...(p?.data || p || {}) });
    const repos = getRepos();
    await repos.jsonDocumentRepo.save(SETTINGS_NS, msg.guild.id, updated);
    return `✅ تم حفظ إعدادات رتب الألوان بنجاح!`;
  },
};
