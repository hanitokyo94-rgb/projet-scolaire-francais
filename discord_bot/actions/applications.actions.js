'use strict';

const { getRepos } = require('../services/db');
const { mergeApplicationsConfig } = require('../../shared/config/applications-defaults');
const { resolveChannel, mem } = require('../utils/helpers');

async function loadAppsConfig(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault('applications', guildId, {});
    return mergeApplicationsConfig(stored);
  } catch {
    return mergeApplicationsConfig({});
  }
}

async function loadSubmissions(guildId) {
  try {
    const repos = getRepos();
    return (await repos.jsonDocumentRepo.getOrDefault('application_submissions', guildId, {})) || {};
  } catch {
    return {};
  }
}

module.exports = {
  // ── إرسال لوحة التقديم ──
  send_application_panel: async (msg, p) => {
    const target = resolveChannel(msg, p?.channelId || p?.channel);
    const { sendApplicationPanel } = require('../ActionTools/applications-handler');
    const panelId = p?.panelId || p?.id;
    await sendApplicationPanel(msg.client, msg.guild.id, target.id, panelId);
    return `📝 تم إرسال لوحة التقديمات بنجاح إلى <#${target.id}>!`;
  },

  // ── عرض طلبات التقديم ──
  list_applications: async (msg) => {
    const submissions = await loadSubmissions(msg.guild.id);
    const list = Object.values(submissions);
    if (list.length === 0) {
      return '📝 لا توجد طلبات تقديم مسجلة في هذا السيرفر حتى الآن.';
    }

    const pending = list.filter(s => s.status === 'pending');
    const lines = (pending.length > 0 ? pending : list).slice(0, 10).map((s, idx) => {
      const statusEmoji = s.status === 'approved' ? '✅' : (s.status === 'denied' ? '❌' : '⏳');
      return `${idx + 1}. ${statusEmoji} مقدم الطلب: <@${s.applicantId}> • اللوحة: **${s.panelId || 'افتراضية'}** • الحالة: **${s.status}**`;
    });

    return `📋 **طلبات التقديم (${pending.length} قيد الانتظار / ${list.length} إجمالي):**\n\n${lines.join('\n')}`;
  },

  // ── قبول طلب تقديم ──
  accept_application: async (msg, p) => {
    const target = p?.userId || p?.applicantId || p?.user;
    if (!target) throw new Error('يرجى تحديد معرف مقدم الطلب');
    const member = await mem(msg.guild, target);
    const applicantId = member ? member.id : String(target).replace(/[<@!>\s]/g, '');

    const { applyDecision } = require('../ActionTools/applications-handler');
    const config = await loadAppsConfig(msg.guild.id);
    const panel = config.panels?.[0];
    const button = panel?.buttons?.[0];

    if (applyDecision && panel && button) {
      const res = await applyDecision({
        client: msg.client,
        guild: msg.guild,
        panel,
        button,
        applicantId,
        accepted: true,
        reason: p?.reason || 'تم القبول بواسطة الإدارة',
        deciderId: msg.author?.id,
      });
      if (res && res.roleError) {
        return `⚠️ تم قبول طلب التقديم الخاص بـ <@${applicantId}>، ولكن تعذر تطبيق بعض الرتب: ${res.roleError}`;
      }
      return `✅ تم قبول طلب التقديم الخاص بـ <@${applicantId}> بنجاح وتطبيق إجراءات القبول!`;
    }

    // Direct DB update fallback
    const repos = getRepos();
    const subs = await loadSubmissions(msg.guild.id);
    const key = Object.keys(subs).find(k => k.includes(applicantId));
    if (key && subs[key]) {
      subs[key].status = 'accepted';
      await repos.jsonDocumentRepo.save('applications_submissions', msg.guild.id, subs);
      return `✅ تم تغيير حالة طلب التقديم لـ <@${applicantId}> إلى **مقبول**!`;
    }

    return `✅ تم قبول طلب التقديم لـ <@${applicantId}>.`;
  },

  // ── رفض طلب تقديم ──
  reject_application: async (msg, p) => {
    const target = p?.userId || p?.applicantId || p?.user;
    if (!target) throw new Error('يرجى تحديد معرف مقدم الطلب');
    const member = await mem(msg.guild, target);
    const applicantId = member ? member.id : String(target).replace(/[<@!>\s]/g, '');

    const { applyDecision } = require('../ActionTools/applications-handler');
    const config = await loadAppsConfig(msg.guild.id);
    const panel = config.panels?.[0];
    const button = panel?.buttons?.[0];

    if (applyDecision && panel && button) {
      await applyDecision({
        client: msg.client,
        guild: msg.guild,
        panel,
        button,
        applicantId,
        accepted: false,
        reason: p?.reason || 'لم يتم استيفاء الشروط المطلوبة',
        deciderId: msg.author?.id,
      });
      return `❌ تم رفض طلب التقديم الخاص بـ <@${applicantId}> بنجاح${p?.reason ? ` مع إرسال السبب: "${p.reason}"` : ''}.`;
    }

    const repos = getRepos();
    const subs = await loadSubmissions(msg.guild.id);
    const key = Object.keys(subs).find(k => k.includes(applicantId));
    if (key && subs[key]) {
      subs[key].status = 'rejected';
      await repos.jsonDocumentRepo.save('applications_submissions', msg.guild.id, subs);
    }
    return `❌ تم رفض طلب التقديم لـ <@${applicantId}>.`;
  },

  // ── قراءة وحفظ إعدادات التقديمات ──
  get_applications_config: async (msg) => {
    const cfg = await loadAppsConfig(msg.guild.id);
    return `📝 **إعدادات نظام التقديمات:**\n• الحالة: ${cfg.enabled ? 'مفعّل ✅' : 'معطّل ❌'}\n• عدد اللوحات: ${cfg.panels?.length || 0} لوحة\n• القناة المستهدفة: ${cfg.panels?.[0]?.targetChannel ? `<#${cfg.panels[0].targetChannel}>` : 'غير محددة'}`;
  },

  save_applications_config: async (msg, p) => {
    const current = await loadAppsConfig(msg.guild.id);
    const updated = mergeApplicationsConfig({ ...current, ...(p?.data || p || {}) });
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('applications', msg.guild.id, updated);
    return `✅ تم تحديث إعدادات نظام التقديمات بنجاح!`;
  },
};
