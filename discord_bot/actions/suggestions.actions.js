'use strict';

const { getRepos } = require('../services/db');
const { mergeSuggestionSettings } = require('../../shared/config/suggestions-defaults');
const { resolveChannel } = require('../utils/helpers');

const STATUS_AR = {
  pending: 'قيد الانتظار',
  approved: 'مقبول',
  denied: 'مرفوض',
  implemented: 'منفّذ',
  considering: 'قيد الدراسة',
};

const STATUS_EMOJI = {
  pending: '⏳',
  approved: '✅',
  denied: '❌',
  implemented: '🚀',
  considering: '🤔',
};

async function loadSuggestionsSettings(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault('suggestions_settings', guildId, {});
    return mergeSuggestionSettings(stored);
  } catch {
    return mergeSuggestionSettings({});
  }
}

async function loadSuggestionsData(guildId) {
  try {
    const repos = getRepos();
    return await repos.jsonDocumentRepo.getOrDefault('suggestions', guildId, {
      counter: 0,
      suggestions: {},
      reviews: {},
      cooldowns: {},
    });
  } catch {
    return { counter: 0, suggestions: {}, reviews: {}, cooldowns: {} };
  }
}

module.exports = {
  // ── عرض الاقتراحات ──
  list_suggestions: async (msg, p) => {
    const data = await loadSuggestionsData(msg.guild.id);
    const filterStatus = p?.status ? String(p.status).toLowerCase() : null;
    let list = Object.values(data.suggestions || {});
    if (filterStatus) {
      list = list.filter(s => String(s.status).toLowerCase() === filterStatus);
    }
    if (list.length === 0) {
      return `📭 لا توجد اقتراحات مسجلة${filterStatus ? ` بحالة "${filterStatus}"` : ''} في هذا السيرفر.`;
    }

    list.sort((a, b) => (b.id || 0) - (a.id || 0));
    const recent = list.slice(0, 10);
    const lines = recent.map(s => {
      const emoji = STATUS_EMOJI[s.status] || '💡';
      const statusAr = STATUS_AR[s.status] || s.status;
      const snippet = (s.content || '').slice(0, 60);
      return `${emoji} **#${s.id}** [${statusAr}] بواسطة <@${s.authorId}>:\n> ${snippet}...`;
    });

    return `💡 **آخر الاقتراحات في السيرفر (${list.length} إجمالي):**\n\n${lines.join('\n\n')}`;
  },

  // ── قبول اقتراح ──
  accept_suggestion: async (msg, p) => {
    const targetId = parseInt(p?.id || p?.suggestionId);
    if (!targetId) throw new Error('يرجى تحديد رقم الاقتراح (مثال: id=3)');

    const data = await loadSuggestionsData(msg.guild.id);
    const record = Object.values(data.suggestions || {}).find(s => s.id === targetId);
    if (!record) throw new Error(`لم يتم العثور على اقتراح برقم #${targetId}`);

    const settings = await loadSuggestionsSettings(msg.guild.id);
    record.status = 'approved';
    if (p?.response || p?.reason) record.response = p.response || p.reason;

    const repos = getRepos();
    await repos.jsonDocumentRepo.save('suggestions', msg.guild.id, data);

    // Update Discord message card if exists
    try {
      const channel = msg.guild.channels.cache.get(settings.channels.suggestions);
      if (channel && record.messageId) {
        const cardMsg = await channel.messages.fetch(record.messageId).catch(() => null);
        if (cardMsg) {
          // Add approval reaction
          await cardMsg.react('✅').catch(() => {});
        }
      }
    } catch {}

    return `✅ تم قبول الاقتراح **#${targetId}** بنجاح${record.response ? ` مع إضافة الرد: "${record.response}"` : ''}.`;
  },

  // ── رفض اقتراح ──
  reject_suggestion: async (msg, p) => {
    const targetId = parseInt(p?.id || p?.suggestionId);
    if (!targetId) throw new Error('يرجى تحديد رقم الاقتراح (مثال: id=3)');

    const data = await loadSuggestionsData(msg.guild.id);
    const record = Object.values(data.suggestions || {}).find(s => s.id === targetId);
    if (!record) throw new Error(`لم يتم العثور على اقتراح برقم #${targetId}`);

    record.status = 'denied';
    if (p?.reason) record.response = p.reason;

    const repos = getRepos();
    await repos.jsonDocumentRepo.save('suggestions', msg.guild.id, data);

    return `❌ تم رفض الاقتراح **#${targetId}**${p?.reason ? ` بسبب: "${p.reason}"` : ''}.`;
  },

  // ── تم تنفيذ الاقتراح ──
  implement_suggestion: async (msg, p) => {
    const targetId = parseInt(p?.id || p?.suggestionId);
    if (!targetId) throw new Error('يرجى تحديد رقم الاقتراح (مثال: id=3)');

    const data = await loadSuggestionsData(msg.guild.id);
    const record = Object.values(data.suggestions || {}).find(s => s.id === targetId);
    if (!record) throw new Error(`لم يتم العثور على اقتراح برقم #${targetId}`);

    record.status = 'implemented';
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('suggestions', msg.guild.id, data);

    return `🚀 تم تعليم الاقتراح **#${targetId}** كمنفّذ بنجاح!`;
  },

  // ── قراءة وحفظ إعدادات الاقتراحات ──
  get_suggestions_config: async (msg) => {
    const cfg = await loadSuggestionsSettings(msg.guild.id);
    return `💡 **إعدادات نظام الاقتراحات:**\n• الحالة: ${cfg.enabled ? 'مفعّل ✅' : 'معطّل ❌'}\n• القناة: ${cfg.channels.suggestions ? `<#${cfg.channels.suggestions}>` : 'غير محددة'}\n• قناة المراجعة: ${cfg.channels.review ? `<#${cfg.channels.review}>` : 'معطلة'}\n• طريقة التصويت: ${cfg.voting.method}\n• نظام الثريدات: ${cfg.features.threads ? 'مفعّل ✅' : 'معطّل ❌'}`;
  },

  save_suggestions_config: async (msg, p) => {
    const current = await loadSuggestionsSettings(msg.guild.id);
    const updated = mergeSuggestionSettings({ ...current, ...(p?.data || p || {}) });
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('suggestions_settings', msg.guild.id, updated);
    return `✅ تم تحديث إعدادات نظام الاقتراحات بنجاح!`;
  },

  set_suggestion_channel: async (msg, p) => {
    const target = resolveChannel(msg, p?.channelId || p?.channel);
    if (!target) throw new Error('يرجى تحديد قناة الاقتراحات');
    const current = await loadSuggestionsSettings(msg.guild.id);
    current.enabled = true;
    current.channels.suggestions = target.id;
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('suggestions_settings', msg.guild.id, current);
    return `💡 تم تعيين قناة الاقتراحات بنجاح إلى <#${target.id}> وتفعيل النظام.`;
  },
};
