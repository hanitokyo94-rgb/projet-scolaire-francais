'use strict';

const { getRepos } = require('../services/db');
const { mergeTempVoiceConfig } = require('../../shared/config/temp-voice-defaults');
const { resolveChannel } = require('../utils/helpers');

async function loadTempVoiceConfig(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.tempVoiceConfigRepo.getByGuildId(guildId);
    return mergeTempVoiceConfig(stored);
  } catch {
    return mergeTempVoiceConfig({});
  }
}

module.exports = {
  // ── إعداد الرومات المؤقتة ──
  setup_temp_voice: async (msg, p) => {
    const current = await loadTempVoiceConfig(msg.guild.id);
    current.enabled = true;
    if (p?.categoryId) current.categoryId = p.categoryId;
    if (p?.channelId) current.joinToCreateChannelId = p.channelId;
    if (p?.limit) current.userLimit = parseInt(p.limit) || 0;

    const repos = getRepos();
    await repos.tempVoiceConfigRepo.save(msg.guild.id, current);

    return `🔊 تم تفعيل وتحديث نظام الرومات الصوتية المؤقتة (Temp Voice / Join to Create) بنجاح!`;
  },

  // ── قفل الروم المؤقت الحالي ──
  lock_temp_voice: async (msg) => {
    const channel = msg.member?.voice?.channel;
    if (!channel) throw new Error('يجب أن تكون داخل رومك الصوتي لتتمكن من قفله');
    await channel.permissionOverwrites.edit(msg.guild.roles.everyone, {
      Connect: false,
    });
    return `🔒 تم قفل الروم الصوتي **${channel.name}** أمام الأعضاء.`;
  },

  // ── فتح الروم المؤقت ──
  unlock_temp_voice: async (msg) => {
    const channel = msg.member?.voice?.channel;
    if (!channel) throw new Error('يجب أن تكون داخل رومك الصوتي لتتمكن من فتحه');
    await channel.permissionOverwrites.edit(msg.guild.roles.everyone, {
      Connect: null,
    });
    return `🔓 تم فتح الروم الصوتي **${channel.name}** للجميع.`;
  },

  // ── تحديد الحد الأقصى للأعضاء ──
  set_temp_voice_limit: async (msg, p) => {
    const channel = msg.member?.voice?.channel;
    if (!channel) throw new Error('يجب أن تكون داخل رومك الصوتي لتعديل الحد');
    const limit = parseInt(p?.limit || p?.count) || 0;
    await channel.setUserLimit(limit);
    return `👥 تم تحديد سعة الروم الصوتي **${channel.name}** بـ ${limit > 0 ? `${limit} أعضاء` : 'غير محدود'}.`;
  },

  // ── قراءة وحفظ إعدادات الرومات المؤقتة ──
  get_temp_voice_config: async (msg) => {
    const cfg = await loadTempVoiceConfig(msg.guild.id);
    return `🔊 **إعدادات الرومات الصوتية المؤقتة:**\n• الحالة: ${cfg.enabled ? 'مفعّل ✅' : 'معطّل ❌'}\n• قناة البداية: ${cfg.joinToCreateChannelId ? `<#${cfg.joinToCreateChannelId}>` : 'غير محددة'}\n• التصنيف: ${cfg.categoryId ? `<#${cfg.categoryId}>` : 'غير محدد'}\n• سعة الروم الافتراضية: ${cfg.userLimit || 'غير محدود'}`;
  },

  save_temp_voice_config: async (msg, p) => {
    const current = await loadTempVoiceConfig(msg.guild.id);
    const updated = mergeTempVoiceConfig({ ...current, ...(p?.data || p || {}) });
    const repos = getRepos();
    await repos.tempVoiceConfigRepo.save(msg.guild.id, updated);
    return `✅ تم تحديث إعدادات الرومات الصوتية المؤقتة بنجاح!`;
  },
};
