'use strict';

const { getRepos } = require('../services/db');
const { mergeCommandsSettings } = require('../../shared/config/commands-defaults');

async function loadCommandsSettings(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault('commands_settings', guildId, {});
    return mergeCommandsSettings(stored);
  } catch {
    return mergeCommandsSettings({});
  }
}

module.exports = {
  // ── تفعيل أو تعطيل أمر ──
  toggle_command: async (msg, p) => {
    const cmdName = (p?.command || p?.name || p?.cmd || '').toLowerCase().trim();
    if (!cmdName) throw new Error('يرجى تحديد اسم الأمر (مثال: command=ban)');

    const settings = await loadCommandsSettings(msg.guild.id);
    let targetCmd = (settings.commands || []).find(c => c.name?.toLowerCase() === cmdName || c.id?.toLowerCase() === cmdName);
    if (!targetCmd) {
      targetCmd = { id: cmdName, name: cmdName, enabled: true, aliases: [] };
      settings.commands.push(targetCmd);
    }

    const state = p?.enabled !== undefined ? Boolean(p.enabled) : !targetCmd.enabled;
    targetCmd.enabled = state;

    const repos = getRepos();
    await repos.jsonDocumentRepo.save('commands_settings', msg.guild.id, settings);

    return `⌨️ تم **${state ? 'تفعيل ✅' : 'تعطيل ❌'}** الأمر \`/${cmdName}\` بنجاح.`;
  },

  // ── تعيين كولداون أمر ──
  set_command_cooldown: async (msg, p) => {
    const cmdName = (p?.command || p?.name || '').toLowerCase().trim();
    const seconds = parseInt(p?.seconds || p?.cooldown || p?.time) || 0;
    if (!cmdName) throw new Error('يرجى تحديد اسم الأمر');

    const settings = await loadCommandsSettings(msg.guild.id);
    let targetCmd = (settings.commands || []).find(c => c.name?.toLowerCase() === cmdName || c.id?.toLowerCase() === cmdName);
    if (!targetCmd) {
      targetCmd = { id: cmdName, name: cmdName, enabled: true, aliases: [] };
      settings.commands.push(targetCmd);
    }

    targetCmd.cooldown = seconds;
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('commands_settings', msg.guild.id, settings);

    return `⏱️ تم ضبط كولداون الأمر \`/${cmdName}\` على **${seconds}** ثانية.`;
  },

  // ── إضافة اختصار لأمر ──
  add_command_alias: async (msg, p) => {
    const cmdName = (p?.command || p?.name || '').toLowerCase().trim();
    const alias = (p?.alias || p?.aliasName || '').trim();
    if (!cmdName || !alias) throw new Error('يرجى تحديد اسم الأمر والاختصار');

    const settings = await loadCommandsSettings(msg.guild.id);
    let targetCmd = (settings.commands || []).find(c => c.name?.toLowerCase() === cmdName || c.id?.toLowerCase() === cmdName);
    if (!targetCmd) {
      targetCmd = { id: cmdName, name: cmdName, enabled: true, aliases: [] };
      settings.commands.push(targetCmd);
    }

    if (!targetCmd.aliases) targetCmd.aliases = [];
    if (!targetCmd.aliases.includes(alias)) {
      targetCmd.aliases.push(alias);
    }

    const repos = getRepos();
    await repos.jsonDocumentRepo.save('commands_settings', msg.guild.id, settings);

    return `🔗 تم ربط الاختصار \`${alias}\` بالأمر \`/${cmdName}\` بنجاح.`;
  },

  // ── قراءة وحفظ إعدادات الأوامر ──
  get_commands_config: async (msg) => {
    const cfg = await loadCommandsSettings(msg.guild.id);
    const total = cfg.commands?.length || 0;
    const disabled = (cfg.commands || []).filter(c => c.enabled === false).length;
    return `⌨️ **إعدادات مدير الأوامر:**\n• إجمالي الأوامر المدارة: ${total}\n• الأوامر المعطلة: ${disabled}\n• الأوامر النشطة: ${total - disabled}`;
  },

  save_commands_config: async (msg, p) => {
    const current = await loadCommandsSettings(msg.guild.id);
    const updated = mergeCommandsSettings({ ...current, ...(p?.data || p || {}) });
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('commands_settings', msg.guild.id, updated);
    return `✅ تم تحديث إعدادات الأوامر بنجاح!`;
  },
};
