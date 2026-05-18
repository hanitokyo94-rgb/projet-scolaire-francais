const { ChannelType, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { config, MODEL, MODEL_TIMEOUT, PATHS, CORE_MEMORY, SUBS_PATH, SETTINGS_PATH, CHAR_DATA_PATH, PRO_DAILY_LIMIT, FREE_DAILY_LIMIT } = require('../config');
const { loadJSON, saveJSON, getDailyLimitStatus, incrementDailyCount, trackUsage, logActivity, formatTimeRemaining, cleanAIResponse } = require('../services/usage.service');
const { askAI, askOwnerDmAI, handleCharacterAI, LANGUAGE_INSTRUCTIONS } = require('../services/ai.service');
const { checkAndExpireSubscriptions, removeSupportRoleViaApi } = require('../services/subscription.service');
const { isUserAllowed } = require('../utils/permissions');
const { buildActions, autoRoleConfigs, handleGiveawayReaction } = require('../action');

const ActionTools = buildActions();

const QURAN_KEYWORDS = [
  'قرآن', 'قران', 'قرأن', 'سورة', 'سوره', 'آية', 'اية', 'تلاوة', 'تلاوه',
  'مشاري', 'عفاسي', 'العفاسي', 'منشاوي', 'المنشاوي', 'السديس', 'الشاطري',
  'الحذيفي', 'الغامدي', 'الهذيفي', 'الطبلاوي', 'عبدالباسط', 'عبد الباسط',
  'surah', 'quran', 'recitation', 'البقرة', 'الفاتحة', 'يس', 'الكهف',
  'تبارك', 'الملك', 'الرحمن', 'الواقعة', 'الدخان', 'ياسين', 'اسلام صبحي',
  'islam sobhi', 'mishary', 'alafasy', 'dua', 'أذان', 'اذان', 'فجر', 'عشاء',
];

function isQuranQuery(query) {
  const q = (query || '').toLowerCase();
  return QURAN_KEYWORDS.some(kw => q.includes(kw.toLowerCase()));
}

const ACTION_META = {
  create_role: { icon: '🎭', label: 'أدوار تم إنشاؤها', extract: r => r.match(/\*\*(.+?)\*\*/) },
  set_role_perms: { icon: '🔐', label: 'صلاحيات رتب', extract: r => r.match(/\*\*(.+?)\*\*/) },
  add_role_perms: { icon: '➕', label: 'صلاحيات أضيفت', extract: r => r.match(/\*\*(.+?)\*\*/) },
  remove_role_perms: { icon: '➖', label: 'صلاحيات أزيلت', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_text_channel: { icon: '💬', label: 'قنوات نصية', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_voice_channel: { icon: '🔊', label: 'قنوات صوتية', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_category: { icon: '📁', label: 'فئات', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_stage_channel: { icon: '🎙️', label: 'قنوات ستيج', extract: r => r.match(/\*\*(.+?)\*\*/) },
  delete_channel: { icon: '🗑️', label: 'قنوات حُذفت', extract: r => r.match(/\*\*(.+?)\*\*/) },
  assign_role: { icon: '👤', label: 'أدوار أُسندت', extract: r => r.match(/\*\*(.+?)\*\*/) },
  remove_role: { icon: '👤', label: 'أدوار سُحبت', extract: r => r.match(/\*\*(.+?)\*\*/) },
  set_channel_perms: { icon: '🔒', label: 'صلاحيات قنوات', extract: r => r.match(/\*\*(.+?)\*\*/) },
  send_message: { icon: '📢', label: 'رسائل أُرسلت', extract: r => r.match(/\*\*(.+?)\*\*/) },
  send_embed: { icon: '📋', label: 'إيمبدات', extract: r => r.match(/\*\*(.+?)\*\*/) },
  kick_member: { icon: '🦶', label: 'أعضاء طُردوا', extract: r => r.match(/<@(\d+)>/) },
  ban_member: { icon: '🔨', label: 'أعضاء حُظروا', extract: r => r.match(/<@(\d+)>/) },
  mute_member: { icon: '🔇', label: 'أعضاء صُمِّتوا', extract: r => r.match(/<@(\d+)>/) },
  setup_server: { icon: '🏗️', label: 'هيكل السيرفر', extract: () => null },
  lock_server: { icon: '🔒', label: 'إغلاق السيرفر', extract: () => null },
  unlock_server: { icon: '🔓', label: 'فتح السيرفر', extract: () => null },
  create_community_gaming_server: { icon: '🎮', label: 'سيرفر ألعاب', extract: () => null },
  setup_gaming_roles: { icon: '🎯', label: 'رتب ألعاب', extract: () => null },
  create_voice_channel_with_perms: { icon: '🔊', label: 'قناة صوتية خاصة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  setup_verification_system: { icon: '✅', label: 'نظام تحقق', extract: () => null },
  create_welcome_channel: { icon: '🎉', label: 'قناة ترحيب', extract: r => r.match(/\*\*(.+?)\*\*/) },
  setup_boost_rewards: { icon: '🚀', label: 'مكافآت بوست', extract: () => null },
  create_stats_channels: { icon: '📊', label: 'قنوات إحصائيات', extract: () => null },
  create_announcement_channel: { icon: '📢', label: 'قناة إعلانات', extract: r => r.match(/\*\*(.+?)\*\*/) },
  set_member_count: { icon: '👥', label: 'عداد الأعضاء', extract: () => null },
  create_giveaway_channel: { icon: '🎉', label: 'قناة هدايا', extract: r => r.match(/\*\*(.+?)\*\*/) },
};

const ACTION_GROUP_LABELS = {
  role: { icon: '🎭', label: 'الأدوار' },
  channel: { icon: '📡', label: 'القنوات' },
  member: { icon: '👥', label: 'الأعضاء' },
  server: { icon: '⚙️', label: 'السيرفر' },
  message: { icon: '💬', label: 'الرسائل' },
  music: { icon: '🎵', label: 'الموسيقى' },
  quran: { icon: '🕌', label: 'قرآن' },
  gaming: { icon: '🎮', label: 'الألعاب' },
  giveaway: { icon: '🎉', label: 'الهدايا' },
  stats: { icon: '📊', label: 'الإحصائيات' },
};

function getActionGroup(action) {
  if (/role|رتبة/.test(action)) return 'role';
  if (/channel|category|stage/.test(action)) return 'channel';
  if (/kick|ban|mute|member/.test(action)) return 'member';
  if (/server|guild|community|stats|announcement|member_count|boost/.test(action)) return 'server';
  if (/message|send|embed/.test(action)) return 'message';
  if (/music|play|voice/.test(action)) return 'music';
  if (/gaming|game/.test(action)) return 'gaming';
  if (/giveaway/.test(action)) return 'giveaway';
  return 'server';
}

function buildExecutionSummary(report, actionNames, rawActions = []) {
  if (!report || !report.steps || report.steps.length === 0) return '';
  const failedCount = report.steps.filter(s => s.status === 'failed').length;
  const hasSuccess = report.steps.some(s => s.status === 'success');
  if (!hasSuccess) return '';
  const musicRaw = rawActions.find(a => a.includes('[play_music:'));
  const musicQuery = musicRaw ? (musicRaw.match(/query\s*[:=]\s*["']?([^"'\]]+)["']?/) || [])[1] || '' : '';
  const isQuranContent = isQuranQuery(musicQuery);
  const groups = {};
  for (let i = 0; i < report.steps.length; i++) {
    const step = report.steps[i];
    if (step.status !== 'success') continue;
    const action = actionNames[i] || 'action';
    const meta = ACTION_META[action];
    let group = getActionGroup(action);
    if (group === 'music' && isQuranContent) group = 'quran';
    if (!groups[group]) groups[group] = { items: [] };
    let itemName = null;
    if (meta?.extract && step.result) {
      const m = meta.extract(step.result);
      if (m) itemName = m[1];
    }
    if (!itemName && step.result) {
      const m = step.result.match(/\*\*(.+?)\*\*/);
      if (m) itemName = m[1];
    }
    if (!itemName && step.result) {
      itemName = step.result.replace(/^[✅⚠️🗑️📣💣⏱️🔒🔓]\s*تم\s*/, '').slice(0, 35);
    }
    if (itemName) groups[group].items.push(itemName);
  }
  const lines = [];
  for (const [groupKey, data] of Object.entries(groups)) {
    if (data.items.length === 0) continue;
    const grpMeta = ACTION_GROUP_LABELS[groupKey] || { icon: '🔧', label: 'إجراءات' };
    lines.push(`-# ${grpMeta.icon} ${grpMeta.label} (+${data.items.length})`);
    data.items.forEach((item, idx) => {
      lines.push(`-# ${idx === data.items.length - 1 ? '└──' : '├──'} ${item}`);
    });
  }
  if (failedCount > 0) lines.push(`-# ⚠️ فشل ${failedCount} خطوة`);
  return lines.join('\n');
}

async function handleImageGeneration(message, aiPrompt, size = '1024x1024', chatText = '') {
  const initialContent = chatText ? `${chatText}\n-# 🖼️ Generating...` : '🖼️ **Generating...**';
  const statusMsg = await message.reply(initialContent);
  try {
    const animationPrompt = "Create a dynamic animation of glowing, colorful particles appearing and fading over time. The particles should float and move randomly over a semi-transparent layer above a background image or design. Each particle should gradually grow in size, change color slightly, and fade out naturally. The animation should have a lively, energetic feel, with smooth motion and visible layering so the background remains visible beneath the particles. Include transparency and subtle blending so particles integrate with the background. Output format: SVG with animation or Canvas-ready code.";
    const genRes = await axios.post(config.imageGenApi, {
      model: config.imageModel,
      prompt: animationPrompt + '\n\nMain subject: ' + aiPrompt,
      n: 1, size: size,
    }, {
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${config.openRouterKey}` },
      timeout: 120000,
    });
    const imageUrl = genRes.data?.data?.[0]?.url || genRes.data?.url;
    if (!imageUrl) throw new Error('لم يتم استلام رابط الصورة');
    const imgRes = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 60000 });
    const attachment = new AttachmentBuilder(Buffer.from(imgRes.data), { name: 'generated.png' });
    await statusMsg.edit({ content: chatText || '✅ **Generated!**', files: [attachment] });
  } catch (err) {
    const errText = err.response?.data?.error?.message || err.message;
    await statusMsg.edit(`${chatText ? chatText + '\n\n' : ''}❌ فشل توليد الصورة: ${errText}`);
  }
}

async function executeDeployment(message, aiResponse, sentMessage = null) {
  try {
    const actions = [];
    const regex = /\[(\w+):\s*([^\]]+)\]/g;
    let match;
    while ((match = regex.exec(aiResponse)) !== null) {
      const actionName = match[1];
      const paramsString = match[2];
      const params = {};
      const paramRegex = /(\w+)\s*=\s*([^,\]]+)/g;
      let paramMatch;
      while ((paramMatch = paramRegex.exec(paramsString)) !== null) {
        params[paramMatch[1].trim()] = paramMatch[2].trim();
      }
      actions.push({ id: `step_${actions.length + 1}`, action: actionName, params });
    }
    if (actions.length === 0) return null;
    if (!isUserAllowed(actions, message.member)) {
      return { error: 'ليس لديك صلاحيات كافية لتنفيذ هذا الإجراء.' };
    }
    const dangerousActions = ['delete_all_channels'];
    const isDangerous = actions.some(a => dangerousActions.includes(a.action));
    if (isDangerous) {
      const actionId = `act_${message.author.id}_${Date.now()}`;
      const { pendingActions } = require('../state');
      pendingActions.set(actionId, { actions, message, userId: message.author.id, initialContent: aiResponse });
      setTimeout(() => {
        if (pendingActions.has(actionId)) {
          pendingActions.delete(actionId);
          console.log(`[PendingAction] Action ${actionId} expired.`);
        }
      }, 120 * 60 * 1000);
      const cleanContent = aiResponse.replace(/\[\w+:\s*[^\]]+\]/g, '').trim();
      const responseContent = `${cleanContent}\n\n⚠️ **تأكيد الإجراء:** أجب بـ "موافق" للتنفيذ أو "إلغاء" للتراجع.`;
      if (sentMessage) await sentMessage.edit({ content: responseContent, components: [] });
      else await message.reply({ content: responseContent, components: [] });
      return { pending: true };
    }
    const Executor = require('../core/executor');
    const executor = new Executor(message, message.client);
    const report = await executor.execute({ plan: actions, mode: 'update' });
    const { conversationHistory } = require('../state');
    conversationHistory.delete(message.author.id);
    return report;
  } catch (e) {
    console.error('[Deployment Error]', e);
    throw e;
  }
}

module.exports = function (client, state) {
  const { conversationHistory, pendingActions, inviteCache, ownerDmGuildId } = state;

  client.on('messageReactionAdd', async (reaction, user) => {
    try {
      if (reaction.partial) await reaction.fetch().catch(() => {});
      await handleGiveawayReaction(reaction, user, true);
    } catch (e) { console.error('[Giveaway] reactionAdd error:', e.message); }
  });

  client.on('messageReactionRemove', async (reaction, user) => {
    try {
      if (reaction.partial) await reaction.fetch().catch(() => {});
      await handleGiveawayReaction(reaction, user, false);
    } catch (e) { console.error('[Giveaway] reactionRemove error:', e.message); }
  });

  client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    // ─── Owner DM ──────────────────────────────────────────────
    if (!message.guild && message.author.id === '1170686818224705607') {
      try {
        const ownerDm = require('../owner_dm');
        const handled = await ownerDm.handle(message);
        if (handled) return;
      } catch (e) {
        console.error('[OwnerDM Error]', e.message);
        await message.reply(`❌ خطأ: ${e.message}`);
        return;
      }

      try {
        await message.channel.sendTyping();
        const guildMention = message.content.match(/(?:سيرفر|server|guild)\s+(\d{17,20})/i);
        if (guildMention) ownerDmGuildId.set(message.author.id, guildMention[1]);
        const targetGuildId = ownerDmGuildId.get(message.author.id);
        let guildContext = {};
        let targetGuild = null;
        if (targetGuildId) {
          targetGuild = client.guilds.cache.get(targetGuildId) || await client.guilds.fetch(targetGuildId).catch(() => null);
          if (targetGuild) {
            const channels = targetGuild.channels.cache;
            const firstTextChannel = channels.find(c => c.type === ChannelType.GuildText);
            guildContext = {
              name: targetGuild.name, guildId: targetGuild.id, memberCount: targetGuild.memberCount,
              currentGuildId: targetGuild.id, currentChannelId: firstTextChannel?.id || '',
              currentChannelName: firstTextChannel?.name || '', currentUserId: message.author.id,
              currentUserName: message.author.username, currentUserIsAdmin: true, isOwnerDM: true,
              roles: targetGuild.roles.cache.map(r => ({ id: r.id, name: r.name })).slice(0, 30),
              allChannelsSummary: channels.map(c => ({ id: c.id, name: c.name, type: c.type === ChannelType.GuildCategory ? 'category' : c.type === ChannelType.GuildText ? 'text' : 'voice', parentId: c.parentId })),
            };
          }
        } else {
          guildContext = { name: 'Owner DM', currentUserId: message.author.id, currentUserName: message.author.username, currentUserIsAdmin: true, isOwnerDM: true, note: 'لم يُحدد سيرفر بعد — قل "سيرفر [ID]" لتحديد السيرفر المستهدف' };
        }

        const imageAttachments = message.attachments.filter(att => att.contentType && att.contentType.startsWith('image/'));
        let userMsg;
        if (imageAttachments.size > 0) {
          const attUrls = [...imageAttachments.values()].map(a => a.url);
          const contentParts = [{ type: 'text', text: `[SERVER_DATA: ${JSON.stringify({ ...guildContext, attachmentUrls: attUrls })}]\n[ATTACHMENT_URLS: ${attUrls.join(' | ')}]\n${message.content || 'حلل هذه الصورة وصفها بالتفصيل'}` }];
          for (const [, att] of imageAttachments) contentParts.push({ type: 'image_url', image_url: { url: att.url } });
          userMsg = { role: 'user', content: contentParts };
        } else {
          userMsg = { role: 'user', content: `[SERVER_DATA: ${JSON.stringify(guildContext)}]\n${message.content}` };
        }

        const ownerHistory = conversationHistory.get(message.author.id) || [];
        ownerHistory.push(userMsg);
        if (ownerHistory.length > 15) ownerHistory.shift();
        conversationHistory.set(message.author.id, ownerHistory);

        const aiMsg = await askOwnerDmAI(ownerHistory);
        const aiContent = aiMsg.content || '';

        const imgMatch = aiContent.match(/\[generate_image:\s*([^\]]+)\]/);
        if (imgMatch) {
          const imgParams = {};
          const imgParamRegex = /(\w+)\s*=\s*([^,\]]+)/g;
          let ip;
          while ((ip = imgParamRegex.exec(imgMatch[1])) !== null) imgParams[ip[1].trim()] = ip[2].trim();
          const chatText = aiContent.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
          await handleImageGeneration(message, imgParams.prompt || '', imgParams.size || '1024x1024', chatText);
          ownerHistory.push({ role: 'assistant', content: aiContent });
          conversationHistory.set(message.author.id, ownerHistory);
          return;
        }

        const actionMatches = [...aiContent.matchAll(/\[(\w+):\s*([^\]]*)\]/g)];
        const ownerActions = actionMatches.filter(m => m[1].startsWith('owner_'));
        const serverActions = actionMatches.filter(m => !m[1].startsWith('owner_'));
        const hasOwner = ownerActions.length > 0;
        const hasServer = serverActions.length > 0;
        const cleanText = aiContent.replace(/\[\w+:\s*[^\]]*\]/g, '').trim();
        if (cleanText) await message.reply(cleanText);
        else if (hasOwner || hasServer) await message.channel.send('⏳ جاري التنفيذ...');

        if (hasOwner) {
          const ownerDmFns = require('../owner_dm');
          for (const m of ownerActions) {
            const actionName = m[1];
            const paramsStr = m[2] || '';
            const params = {};
            const pRx = /(\w+)\s*=\s*([^,\]]+)/g;
            let pm;
            while ((pm = pRx.exec(paramsStr)) !== null) params[pm[1].trim()] = pm[2].trim();
            let result = null;
            try {
              switch (actionName) {
                case 'owner_change_plan':
                  result = ownerDmFns.execChangePlan(params.guildId, params.plan);
                  if (result.ok) { await ownerDmFns.removeSupportRole(result.userId, result.oldPlan); await ownerDmFns.addSupportRole(result.userId, result.newPlan); }
                  break;
                case 'owner_add_sub':
                  result = ownerDmFns.execAddSub(params.guildId, params.userId, params.plan, parseInt(params.days) || 30);
                  if (result.ok) await ownerDmFns.addSupportRole(result.userId, result.planType);
                  break;
                case 'owner_delete_sub':
                  result = ownerDmFns.execDeleteSub(params.guildId);
                  if (result.ok) await ownerDmFns.removeSupportRole(result.userId, result.plan);
                  break;
                case 'owner_renew_sub':
                  result = ownerDmFns.execRenewSub(params.guildId, parseInt(params.days) || 30);
                  break;
                case 'owner_transfer_sub':
                  result = ownerDmFns.execTransferSub(params.fromId, params.toId);
                  break;
                case 'owner_create_code':
                  result = ownerDmFns.execCreateCode(params.plan, parseInt(params.days) || 30);
                  break;
                case 'owner_get_balance':
                  result = ownerDmFns.execGetBalance(params.userId);
                  break;
                case 'owner_add_balance':
                  result = ownerDmFns.execAddBalance(params.userId, params.amount);
                  break;
                case 'owner_remove_balance':
                  result = ownerDmFns.execRemoveBalance(params.userId, params.amount);
                  break;
                case 'owner_set_balance':
                  result = ownerDmFns.execSetBalance(params.userId, params.amount);
                  break;
                default:
                  result = { ok: false, msg: `❓ أكشن غير معروف: ${actionName}` };
              }
              if (result?.msg) await message.channel.send(result.msg);
            } catch (ownerErr) {
              console.error(`[OwnerDM Action ${actionName}]`, ownerErr.message);
              await message.channel.send(`❌ خطأ في ${actionName}: ${ownerErr.message}`);
            }
          }
        }

        if (hasServer) {
          if (!targetGuild) {
            await message.channel.send('⚠️ لم يُحدد سيرفر — قل **سيرفر [ID]** لتنفيذ أكشنز السيرفر');
          } else {
            const firstTextCh = targetGuild.channels.cache.find(c => c.type === ChannelType.GuildText);
            const fakeMessage = { guild: targetGuild, channel: firstTextCh || { send: async () => {} }, member: targetGuild.members.me, author: { id: message.author.id, username: message.author.username, bot: false }, reply: async (content) => message.channel.send(typeof content === 'string' ? content : content) };
            try {
              const actions = [];
              for (const m of serverActions) {
                const params = {};
                const pRx = /(\w+)\s*=\s*([^,\]]+)/g;
                let pm;
                while ((pm = pRx.exec(m[2] || '')) !== null) params[pm[1].trim()] = pm[2].trim();
                actions.push({ id: `step_${actions.length + 1}`, action: m[1], params });
              }
              const Executor = require('../core/executor');
              const executor = new Executor(fakeMessage, client);
              const report = await executor.execute({ plan: actions, mode: 'update' });
              const failCount = report?.steps?.filter(s => s.status === 'failed').length || 0;
              const okCount = report?.steps?.filter(s => s.status === 'success').length || 0;
              await message.channel.send(`✅ تم تنفيذ ${okCount} خطوة${failCount > 0 ? ` — ❌ فشل ${failCount}` : ''}`);
            } catch (execErr) {
              await message.channel.send(`❌ خطأ في التنفيذ: ${execErr.message}`);
            }
          }
        }

        if (!hasOwner && !hasServer && !cleanText) {
          const replyText = aiContent || '...';
          if (replyText.length <= 2000) await message.reply(replyText);
          else {
            const chunks = replyText.match(/[\s\S]{1,2000}/g) || [replyText];
            await message.reply(chunks[0]);
            for (let i = 1; i < chunks.length; i++) await message.channel.send(chunks[i]);
          }
        }

        ownerHistory.push({ role: 'assistant', content: aiContent });
        conversationHistory.set(message.author.id, ownerHistory);
      } catch (e) {
        console.error('[OwnerDM AI Error]', e.message);
        await message.reply(`❌ خطأ في الـ AI: ${e.message}`);
      }
      return;
    }

    if (!message.guild) return;

    // ─── Owner activation in server ──────────────────────
    if (message.author.id === '1170686818224705607' && message.mentions.users.has(client.user.id)) {
      const activateMatch = message.content.match(/فعل\s+اشتراك\s+(pro|max)\s+لسيرفر\s+(\d+)\s+حق\s+<@!?(\d+)>/i);
      if (activateMatch) {
        try {
          const ownerDm = require('../owner_dm');
          const planType = activateMatch[1].toLowerCase() === 'max' ? 'max_monthly' : 'monthly';
          const guildId = activateMatch[2];
          const userId = activateMatch[3];
          const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
          const existing = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
          if (existing) {
            await message.reply(`⚠️ السيرفر \`${guildId}\` لديه اشتراك نشط بالفعل!\nالخطة: ${existing.plan}\nينتهي: ${new Date(existing.expiresAt).toLocaleDateString('ar')}`);
            return;
          }
          const now = new Date();
          const expiry = new Date(now.getTime() + 30 * 86400000);
          const crypto = require('crypto');
          const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
          const rand = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
          const codeStr = `${rand(3)}-${rand(4)}-${rand(3)}`;
          const sub = { id: crypto.randomUUID(), code: codeStr, plan: planType, durationDays: 30, price: planType === 'max_monthly' ? '$14.00' : '$7.00', guildId, guildName: guildId, userId, userName: userId, activatedAt: now.toISOString(), expiresAt: expiry.toISOString(), status: 'active' };
          subsData.subscriptions.push(sub);
          fs.writeFileSync(SUBS_PATH, JSON.stringify(subsData, null, 2));
          const allSettings = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
          if (!allSettings[guildId]) allSettings[guildId] = {};
          allSettings[guildId].plan = planType === 'max_monthly' ? 'MAX' : 'PRO';
          fs.writeFileSync(SETTINGS_PATH, JSON.stringify(allSettings, null, 2));
          await ownerDm.addSupportRole(userId, planType);
          await message.reply(`✅ **تم تفعيل الاشتراك!**\n🆔 السيرفر: \`${guildId}\`\n👤 المستخدم: <@${userId}>\n📦 الخطة: ${planType === 'max_monthly' ? '⭐ MAX' : '✨ PRO'}\n📅 ينتهي: ${expiry.toLocaleDateString('ar')} (30 يوم)\n🔑 الكود: \`${codeStr}\``);
        } catch (e) {
          await message.reply(`❌ خطأ أثناء تفعيل الاشتراك: ${e.message}`);
        }
        return;
      }
    }

    // Ticket message tracking
    try {
      const ticketTool = require('../ActionTools/ticket');
      const tickets = ticketTool.loadTickets();
      if (tickets[message.guild.id]?.activeTickets?.[message.channel.id]) {
        ticketTool.updateLastMessage(message.guild.id, message.channel.id, message.author.id);
      }
    } catch {}

    // Pending actions text approval
    for (const [id, data] of pendingActions.entries()) {
      if (data.userId === message.author.id && (message.content.includes('موافق') || message.content.includes('إلغاء'))) {
        if (message.content.includes('موافق')) {
          try {
            await message.react('⏳');
            const Executor = require('../core/executor');
            const executor = new Executor(data.message, client);
            const report = await executor.execute({ plan: data.actions, mode: 'update' });
            const history = conversationHistory.get(data.userId) || [];
            const followUpMsg = { role: 'user', content: `لقد وافقت على الإجراء وتم تنفيذه بنجاح. أخبرني بذلك بطريقة مبدعة وودودة (بدون استخدام كلمة 'تم التنفيذ بنجاح' التقليدية).` };
            const aiResponse = await askAI([...history, followUpMsg], data.message);
            await message.reply(aiResponse.content || '✅ تم تنفيذ طلبك بنجاح كما أردت!');
            await message.reactions.removeAll().catch(() => {});
            await message.react('✅');
            conversationHistory.delete(data.userId);
            pendingActions.delete(id);
          } catch (err) {
            await message.reply(`❌ فشل التنفيذ: ${err.message}`);
          }
        } else if (message.content.includes('إلغاء')) {
          pendingActions.delete(id);
          await message.react('❌');
          await message.reply('تم إلغاء الإجراء بنجاح.');
        }
        return;
      }
    }

    // Security check
    try {
      const security = require('../ActionTools/security');
      await security.checkMessage(message);
    } catch {}

    const settings = loadJSON(PATHS.settings);
    const serverSettings = settings[message.guild.id] || { enabled: true, Response: 'mention', plan: 'free' };
    if (!serverSettings.enabled) return;

    // NSFW Protection
    const protectionData = loadJSON(PATHS.protection, {});
    const guildProtection = protectionData[message.guild.id];
    if (guildProtection?.enabled && guildProtection?.antiNSFW?.enabled) {
      const imgs = message.attachments.filter(a => a.contentType && a.contentType.startsWith('image/'));
      if (imgs.size > 0) {
        try {
          for (const [, att] of imgs) {
            const nsfwRes = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
              model: config.visionModel,
              messages: [{ role: 'user', content: [{ type: 'text', text: 'Analyze this image strictly. Reply ONLY with "NSFW" if it contains any explicit nudity, sexual content, graphic violence, blood, gore, or disturbing adult content (+18). Reply ONLY with "SAFE" if it is appropriate for all ages. No explanation.' }, { type: 'image_url', image_url: { url: att.url } }] }],
              max_tokens: 10,
            }, { headers: { Authorization: `Bearer ${config.openRouterKey}`, 'Content-Type': 'application/json' } });
            const verdict = (nsfwRes.data?.choices?.[0]?.message?.content || '').trim().toUpperCase();
            if (verdict.includes('NSFW')) {
              const action = guildProtection.antiNSFW.action || 'delete';
              try { await message.delete(); } catch {}
              const warn = await message.channel.send(`⚠️ ${message.author} تم حذف رسالتك لأنها تحتوي على محتوى غير لائق.`);
              setTimeout(() => warn.delete().catch(() => {}), 8000);
              if (action === 'timeout') await message.member?.timeout(10 * 60 * 1000, 'NSFW content').catch(() => {});
              else if (action === 'kick') await message.member?.kick('NSFW content').catch(() => {});
              else if (action === 'ban') await message.member?.ban({ reason: 'NSFW content' }).catch(() => {});
              return;
            }
          }
        } catch (e) { console.error('[antiNSFW] Error:', e.message); }
      }
    }

    // Character AI check
    {
      const charData = loadJSON(CHAR_DATA_PATH, {});
      const guildChar = charData[message.guild.id];
      if (guildChar && Array.isArray(guildChar.channels) && guildChar.channels.includes(message.channel.id)) {
        let isMaxActive = false;
        try {
          if (fs.existsSync(SUBS_PATH)) {
            const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
            isMaxActive = (subsData.subscriptions || []).some(s => s.guildId === message.guild.id && s.status === 'active' && s.plan === 'max_monthly' && new Date(s.expiresAt) > new Date());
          }
        } catch {}
        if (isMaxActive) { await handleCharacterAI(message, guildChar); return; }
      }
    }

    // Limit check
    const memoryDir = path.join(CORE_MEMORY, message.guild.id);
    const flytPath = path.join(memoryDir, 'flyt.json');
    const flytData = loadJSON(flytPath, { actionsCount: 0, stats: { daily: {} } });
    const isProOrMax = serverSettings.plan === 'PRO' || serverSettings.plan === 'MAX';
    if (flytData.isPro !== isProOrMax) { flytData.isPro = isProOrMax; saveJSON(flytPath, flytData); }

    if (serverSettings.plan !== 'MAX') {
      const limitStatus = getDailyLimitStatus(message.guild.id, serverSettings.plan);
      if (limitStatus.isReached) {
        const timeLeft = formatTimeRemaining(limitStatus.msUntilReset);
        const limitLabel = serverSettings.plan === 'free' ? 'المجانية' : 'PRO';
        const limitCount = serverSettings.plan === 'free' ? FREE_DAILY_LIMIT : PRO_DAILY_LIMIT;
        return await message.reply(`⚠️ **وصلت للحد اليومي للباقة ${limitLabel} (${limitCount} إجراء/يوم)**\nسيتجدد الليمت غداً — الوقت المتبقي: **${timeLeft}** ⏳\n${serverSettings.plan === 'free' ? `يمكنك الترقية إلى باقة PRO للحصول على ${PRO_DAILY_LIMIT} إجراء/يوم أو MAX لا نهائي! 🚀` : `يمكنك الترقية إلى باقة MAX للحصول على استخدام لا نهائي! 🚀`}`);
      }
    }

    let shouldRespond = false;
    if (serverSettings.Response === 'mention') shouldRespond = message.mentions.users.has(client.user.id);
    else if (serverSettings.Response === 'channel') shouldRespond = message.channel.id === serverSettings.responseChannel;
    else if (serverSettings.Response === 'nickname') {
      const trigger = serverSettings.responseNickname?.toLowerCase();
      if (trigger && message.content.toLowerCase().includes(trigger)) shouldRespond = true;
    }

    if (shouldRespond && (serverSettings.Response === 'mention' || serverSettings.Response === 'nickname')) {
      const channelId = message.channel.id;
      const blockedChannels = serverSettings.blockedChannels || [];
      if (blockedChannels.length > 0 && blockedChannels.includes(channelId)) shouldRespond = false;
      if (shouldRespond) {
        const allowedChannels = serverSettings.allowedChannels || [];
        if (allowedChannels.length > 0 && !allowedChannels.includes(channelId)) shouldRespond = false;
      }
    }

    if (!shouldRespond) return;

    const rawText = message.content || '';
    const voiceAI = require('../voice_ai');
    if (voiceAI.sessions.has(message.guild.id) && voiceAI.isLeaveTrigger(rawText)) {
      await voiceAI.stopVoiceAI(message.guild.id, message.channel);
      return;
    }
    if (voiceAI.isVoiceTrigger(rawText)) {
      await voiceAI.startVoiceAI(message);
      return;
    }

    try {
      await message.channel.sendTyping();

      const channels = message.guild.channels.cache;
      const detailedChannels = channels.map(c => ({ id: c.id, name: c.name, type: c.type === ChannelType.GuildCategory ? 'category' : (c.type === ChannelType.GuildText ? 'text' : 'voice'), parentId: c.parentId, position: c.position }));
      const roles = message.guild.roles.cache.map(r => ({ id: r.id, name: r.name, color: r.hexColor }));
      let membersInfo = [];
      try {
        const fetchedMembers = message.guild.members.cache;
        membersInfo = fetchedMembers.map(m => ({ id: m.id, username: m.user.username, displayName: m.displayName, tag: m.user.tag || m.user.username, bot: m.user.bot, roles: m.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.name).slice(0, 5) })).filter(m => !m.bot).slice(0, 50);
      } catch {}

      const memberIsAdmin = message.member?.permissions.has(PermissionFlagsBits.Administrator) || message.member?.permissions.has(PermissionFlagsBits.ManageGuild);
      const serverContext = {
        name: message.guild.name, guildId: message.guild.id, guildOwnerId: message.guild.ownerId,
        memberCount: message.guild.memberCount, currentChannelId: message.channel.id,
        currentChannelName: message.channel.name, currentUserId: message.author.id,
        currentUserName: message.author.username, currentUserDisplayName: message.member?.displayName || message.author.username,
        botHasAdmin: message.guild.members.me?.permissions.has(PermissionFlagsBits.Administrator) ?? false,
        currentUserIsAdmin: memberIsAdmin,
        categories: channels.filter(c => c.type === ChannelType.GuildCategory).map(c => ({ id: c.id, name: c.name, childrenCount: channels.filter(child => child.parentId === c.id).size })),
        channelsWithoutCategory: channels.filter(c => !c.parentId && c.type !== ChannelType.GuildCategory).map(c => ({ id: c.id, name: c.name, type: c.type })),
        allChannelsSummary: detailedChannels, roles: roles.slice(0, 30), members: membersInfo,
      };

      const imageAttachments = message.attachments.filter(att => att.contentType && att.contentType.startsWith('image/'));
      const cleanMessageContent = message.content.replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '').trim();

      let userMsg;
      if (imageAttachments.size > 0) {
        const attUrls = [...imageAttachments.values()].map(a => a.url);
        const contentParts = [{ type: 'text', text: `[SERVER_DATA: ${JSON.stringify({ ...serverContext, attachmentUrls: attUrls })}]\n[ATTACHMENT_URLS: ${attUrls.join(' | ')}]\n${cleanMessageContent || 'حلل هذه الصورة وصفها بالتفصيل'}` }];
        for (const [, att] of imageAttachments) contentParts.push({ type: 'image_url', image_url: { url: att.url } });
        userMsg = { role: 'user', content: contentParts };
      } else {
        userMsg = { role: 'user', content: `[SERVER_DATA: ${JSON.stringify(serverContext)}]\n${cleanMessageContent}` };
      }

      const history = conversationHistory.get(message.author.id) || [];
      history.push(userMsg);
      if (history.length > 15) history.shift();

      let currentPlan = serverSettings.plan || 'free';

      if (currentPlan === 'PRO' || currentPlan === 'MAX') {
        try {
          if (fs.existsSync(SUBS_PATH)) {
            const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
            const activeSub = (subsData.subscriptions || []).find(s => s.guildId === message.guild.id && s.status === 'active' && new Date(s.expiresAt) > new Date());
            if (!activeSub) {
              currentPlan = 'free';
              serverSettings.plan = 'free';
              const allSettings = loadJSON(PATHS.settings);
              if (allSettings[message.guild.id]) { allSettings[message.guild.id].plan = 'free'; saveJSON(PATHS.settings, allSettings); }
            }
          }
        } catch (e) { console.error('[SubsGuard] Real-time check error:', e.message); }
      }

      const isPro = currentPlan === 'PRO' || currentPlan === 'MAX';
      const serverLang = serverSettings.language || 'ar';
      const aiMsg = await askAI(history, message, currentPlan, serverLang);
      trackUsage(message.guild.id, message.author.id, 'agent_use');

      const aiContent = aiMsg.content || '';

      // Free plan: chat only
      if (!isPro) {
        const freeTrialMatch = aiContent.match(/\[create_free_trial:\s*([^\]]+)\]/);
        if (freeTrialMatch) {
          const paramsStr = freeTrialMatch[1];
          const params = {};
          const paramRegex = /(\w+)\s*=\s*([^,\]]+)/g;
          let pm;
          while ((pm = paramRegex.exec(paramsStr)) !== null) params[pm[1].trim()] = pm[2].trim();
          try {
            const trialAction = ActionTools['create_free_trial'];
            if (trialAction) {
              const result = await trialAction(message, params);
              const finalReply = (aiContent.replace(/\[create_free_trial:\s*[^\]]+\]/g, '').trim() ? aiContent.replace(/\[create_free_trial:\s*[^\]]+\]/g, '').trim() + '\n\n' : '') + result;
              await message.reply(finalReply);
              logActivity(message.guild.id, 'FREE_TRIAL', null, message.author.username);
              history.push({ role: 'assistant', content: aiContent });
              conversationHistory.set(message.author.id, history);
              return;
            }
          } catch (e) { console.error('[FreeTrial Error]', e.message); }
        }
        const chatReply = aiContent.replace(/\[\w+:\s*[^\]]+\]/g, '').trim() || "مرحباً! أنا هنا للدردشة والمساعدة 😊";
        await message.reply(chatReply);
        logActivity(message.guild.id, 'AI_CHAT', null, message.author.username);
        history.push({ role: 'assistant', content: aiContent });
        conversationHistory.set(message.author.id, history);
        return;
      }

      // PRO plan: full execution
      const actionsInMsg = aiContent.match(/\[(\w+):\s*([^\]]+)\]/g);
      if (actionsInMsg) {
        incrementDailyCount(message.guild.id);
        actionsInMsg.forEach(match => logActivity(message.guild.id, 'ACTION_EXECUTION', match, message.author.username));
      } else {
        logActivity(message.guild.id, 'AI_CHAT', null, message.author.username);
      }

      // generate_image intercept
      const imageGenMatch = aiContent.match(/\[generate_image:\s*([^\]]+)\]/);
      if (imageGenMatch) {
        const rawImgParams = imageGenMatch[1].trim();
        const sizeExtract = rawImgParams.match(/,?\s*size\s*=\s*([\d\sx]+)\s*$/i);
        const imgSize = sizeExtract ? sizeExtract[1].trim() : '1024x1024';
        const withoutSize = sizeExtract ? rawImgParams.slice(0, rawImgParams.lastIndexOf(sizeExtract[0])).trim() : rawImgParams;
        const promptExtract = withoutSize.match(/prompt\s*=\s*(.+)/si);
        const imgPrompt = promptExtract ? promptExtract[1].trim() : 'beautiful artistic image, high quality, 4K';
        const chatPart = aiContent.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
        await handleImageGeneration(message, imgPrompt, imgSize, chatPart);
        history.push({ role: 'assistant', content: aiMsg.content });
        conversationHistory.set(message.author.id, history);
        return;
      }

      const cleanContent = aiContent.replace(/\[\w+:\s*[^\]]+\]/g, '').trim();
      const isTicketSetup = aiContent.includes('[ticket:');
      const isDroxyDesign = aiContent.includes('[droxy_generate:');
      const baseResponse = cleanContent || (actionsInMsg ? "جاري معالجة طلبك..." : "لم أتمكن من صياغة رد مناسب.");
      const initialResponse = (isTicketSetup || isDroxyDesign) ? null : (actionsInMsg ? `${baseResponse}\n-# thinking...` : baseResponse);
      let sentMessage;
      if (initialResponse) sentMessage = await message.reply(initialResponse);

      if (actionsInMsg) {
        const actionNames = actionsInMsg.map(a => { const m = a.match(/\[(\w+):/); return m ? m[1] : ''; });
        if (!isUserAllowed(actionNames.map(name => ({ action: name })), message.member)) {
          const permError = "عذراً يا صديقي، طلبك يحتوي على إجراءات إدارية وصلاحياتك الحالية لا تسمح لي بتنفيذها. يرجى طلب شيء يناسب صلاحياتك.";
          if (sentMessage) await sentMessage.edit(permError);
          else await message.reply(permError);
          return;
        }
      }

      try {
        if (actionsInMsg) {
          const extractedActionNames = actionsInMsg.map(m => { const match = m.match(/\[(\w+):/); return match ? match[1] : 'action'; });
          message._actionResult = { files: [], embeds: [], components: [] };
          const report = await executeDeployment(message, aiContent, sentMessage);
          if (report && report.error) {
            if (sentMessage) await sentMessage.edit({ content: `${baseResponse}\n\n⚠️ ${report.error}`, components: [] });
            else await message.reply(`⚠️ ${report.error}`);
          } else if (!report) {
            const hasDangerous = actionsInMsg.some(a => a.includes('delete_all_channels'));
            if (!hasDangerous) {
              if (sentMessage) await sentMessage.edit({ content: `${baseResponse}\n\n⚠️ لم أتمكن من فهم صيغة الأوامر بشكل صحيح، يرجى تبسيط الطلب.`, components: [] });
              else await message.reply(`⚠️ لم أتمكن من فهم صيغة الأوامر بشكل صحيح.`);
            }
          } else {
            const summary = buildExecutionSummary(report, extractedActionNames, actionsInMsg || []);
            const displayExtra = message._actionResult?.displayContent || '';
            const baseWithSummary = summary ? `${baseResponse}\n${summary}` : (baseResponse || '✅ تم تنفيذ الإجراءات بنجاح');
            const finalText = displayExtra ? `${baseWithSummary}\n\n${displayExtra}` : baseWithSummary;
            const hasMusicAction = extractedActionNames.some(a => a === 'play_music');
            if (hasMusicAction && report.steps.some(s => s.status === 'success')) {
              try {
                const { buildMusicPanel } = require('../music_panel');
                const { getQueue } = require('../music_lavalink');
                const q = getQueue(message.guild.id);
                const track = q?.current;
                if (track) {
                  const panel = await buildMusicPanel(message.guild.id, message.author.id, track, false);
                  if (panel) {
                    if (panel.attachment) message._actionResult.files.push(panel.attachment);
                    if (panel.embed) message._actionResult.embeds.push(panel.embed);
                    if (panel.components?.length) message._actionResult.components = panel.components;
                  }
                }
              } catch (e) { console.error('[MusicPanel] Error:', e.message); }
            }
            const ar = message._actionResult;
            const hasFiles = ar.files.length > 0;
            let finalSentMsg;
            if (hasFiles) {
              if (sentMessage) await sentMessage.delete().catch(() => {});
              finalSentMsg = await message.reply({ content: finalText, files: ar.files, embeds: ar.embeds, components: ar.components }).catch(() => null);
            } else {
              const editOpts = { content: finalText, embeds: ar.embeds, components: ar.components };
              if (sentMessage) { await sentMessage.edit(editOpts).catch(() => {}); finalSentMsg = sentMessage; }
              else finalSentMsg = await message.reply(editOpts);
            }
            if (hasMusicAction && finalSentMsg) {
              try {
                const { getQueue } = require('../music_lavalink');
                const q = getQueue(message.guild.id);
                if (q) { q.panelMessage = finalSentMsg; q.panelUserId = message.author.id; q.panelGuildId = message.guild.id; }
              } catch {}
            }
            const hasSuccessfulGiveaway = extractedActionNames.some((name, idx) => name === 'create_giveaway' && report.steps[idx]?.status === 'success');
            if (hasSuccessfulGiveaway) {
              try { if (finalSentMsg) await finalSentMsg.delete().catch(() => {}); } catch {}
              try { await message.delete().catch(() => {}); } catch {}
            }
          }
        }
      } catch (err) {
        console.error('[Execution Error]', err);
        const errMsg = `⚠️ حدث خطأ أثناء التنفيذ: ${err.message}`;
        if (sentMessage) await sentMessage.edit({ content: `${baseResponse}\n\n${errMsg}`, components: [] });
        else await message.reply(errMsg);
      }

      if (aiMsg.content) {
        history.push({ role: 'assistant', content: aiMsg.content });
        conversationHistory.set(message.author.id, history);
      }
    } catch (e) {
      console.error('[Msg Error]', e);
    }
  });
};
