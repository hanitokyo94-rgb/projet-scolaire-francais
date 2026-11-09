const { ChannelType, PermissionFlagsBits, AttachmentBuilder, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { config, MODEL, MODEL_TIMEOUT, PATHS, CORE_MEMORY, SUBS_PATH, SETTINGS_PATH, CHAR_DATA_PATH, PRO_DAILY_LIMIT, FREE_DAILY_LIMIT } = require('../config');
const { loadJSON, saveJSON, getDailyLimitStatus, incrementDailyCount, trackUsage, logActivity, formatTimeRemaining, cleanAIResponse } = require('../services/usage.service');
const { askAI, askOwnerDmAI, handleCharacterAI, LANGUAGE_INSTRUCTIONS } = require('../services/ai.service');
const { checkAndExpireSubscriptions, removeSupportRoleViaApi } = require('../services/subscription.service');
const { isUserAllowed, USER_ACTIONS } = require('../utils/permissions');
const { buildActions, autoRoleConfigs, handleGiveawayReaction } = require('../action');
const { isOwner } = require('../owner/utils');
const { sanitizeAIReply } = require('../utils/ai-sanitize');

// ── Agent self-defense (internal mute system) + official links footer ────────
const DROX_LINKS_FOOTER = '-# 🌐 [droxbot.online](https://droxbot.online/) • 💬 [سيرفر الدعم](https://discord.gg/7vADhNbPAs) • ➕ [أضف البوت](https://discord.com/oauth2/authorize?client_id=1386652339179622504)';

// The links footer is appended ONLY when the user explicitly asks for a link
// (support server / invite / dashboard / website / "your links") — never on normal replies.
const LINK_REQUEST_RE = new RegExp([
  // invite
  'انفايت', 'إنفايت', 'اينفايت', 'الانفايت', 'إينفايت',
  'دعوة\\s*البوت', 'دعوه\\s*البوت', 'رابط\\s*الدعو[ةه]', 'رابط\\s*دعو[ةه]',
  'invite',
  // add the bot
  '(?:اضف|أضف|ضيف)\\s*(?:البوت|بوت|الوكيل|الكائن|دروكس?)',
  'اضافتك', 'أضافتك', 'add\\s*(?:you|u|the\\s*bot|this\\s*bot|your\\s*bot)',
  // dashboard
  'داشبورد', 'dashboard', 'control\\s*panel', 'لوح[ةه]\\s*التحكم', 'لوح[ةه]\\s*الكنترول',
  // website
  'website', 'official\\s*(?:web\\s*)?site', 'موقعك', 'رابط\\s*الموقع', 'الموقع\\s*الرسمي',
  'رابط\\s*دروكس?', 'لينك\\s*دروكس?', 'موقع\\s*دروكس?', 'موقع\\s*البوت',
  // support (compound phrases only — bare "دعم"/"support" handled by compound check below)
  'سيرفر\\s*الدعم', 'سيرفر\\s*دعم', 'سلفر\\s*الدعم', 'سلفر\\s*دعم',
  'رابط\\s*الدعم', 'رابط\\s*دعم', 'لينك\\s*الدعم', 'لينك\\s*دعم', 'ينك\\s*الدعم', 'ينك\\s*دعم',
  'دسكورد\\s*الدعم', 'دسكورد\\s*دعم',
  'support\\s*(?:server|link|discord|url|me)',
  // generic "your link(s)"
  'رابطك', 'روابطك', 'لينكك', 'روابط\\s*حقك', 'your\\s*links?', 'الروابط\\s*الرسمي[ةه]',
].join('|'), 'i');

/** True when the user's message is an explicit request for official links. */
function wantsOfficialLinks(raw) {
  if (!raw) return false;
  const t = String(raw).toLowerCase().replace(/<@!?\d+>/g, ' ');
  if (!t.trim()) return false;
  if (LINK_REQUEST_RE.test(t)) return true;
  // Compound fallback: link word + target word (e.g. "ابعت الرابط حق الدعم", "رابط البوت")
  if (!/(رابط|لينك|روابط)/.test(t)) return false;
  if (/دعم/.test(t)) return true;                // link + support
  if (/(بوت|الوكيل|كائن)/.test(t)) return true;  // link + bot/agent
  if (/سيرفر[ك]/.test(t)) return true;           // link + "سيرفرك" (your server)
  return false;
}

/**
 * Applies [agent_mute: ...] / [agent_unmute: ...] tags emitted by the AI and
 * strips them from the content so they never trip the plan/permission gates.
 * - agent_mute: internal mute (1min–2h clamp) — the server owner is immune.
 * - agent_unmute: honored ONLY when the requester is the server owner.
 */
function extractDefenseTags(content, message) {
  const defense = require('../utils/agent-defense');
  const result = { content, muted: [], unmuted: [], blocked: [] };
  if (!content || !content.includes('agent_')) return result;
  const parseParams = (raw) => {
    const params = {};
    const paramRegex = /(\w+)\s*=\s*(?:"([^"]*)"|([^,\]]+))/g;
    let pm;
    while ((pm = paramRegex.exec(raw)) !== null) {
      params[pm[1].trim()] = (pm[2] !== undefined ? pm[2] : pm[3]).trim();
    }
    return params;
  };
  const isGuildOwner = message.guild && message.author.id === message.guild.ownerId;

  result.content = result.content.replace(/\[agent_mute:\s*([^\]]*)\]/gi, (full, paramsStr) => {
    const params = parseParams(paramsStr);
    const target = String(params.userId || params.user || '').replace(/[<@!>]/g, '');
    if (!message.guild || !/^\d{5,}$/.test(target)) return '';
    if (target === message.guild.ownerId) {
      result.blocked.push('owner-immune');
      return '';
    }
    const r = defense.applyMute(message.guild.id, target, params.duration, params.reason || 'قلة احترام');
    result.muted.push({ userId: target, minutes: r.minutes });
    return '';
  });

  result.content = result.content.replace(/\[agent_unmute:\s*([^\]]*)\]/gi, (full, paramsStr) => {
    const params = parseParams(paramsStr);
    const target = String(params.userId || params.user || '').replace(/[<@!>]/g, '');
    if (!message.guild || !/^\d{5,}$/.test(target)) return '';
    if (!isGuildOwner) {
      result.blocked.push('unmute-not-owner');
      return '';
    }
    result.unmuted.push({ userId: target, removed: defense.removeMute(message.guild.id, target) });
    return '';
  });

  result.content = result.content.trim();
  return result;
}

// ── Cloud DB Migration: distributed lock + metrics + queue support ───────────
let withLock = null;
let LockAcquireError = null;
let incDiscordDuplicate = null;
let aiGenerationQueue = null;
try {
  const locksModule = require('../../shared/redis/locks.js');
  withLock = locksModule.withLock;
  LockAcquireError = locksModule.LockAcquireError;
} catch { /* module not yet installed */ }
try {
  const metricsModule = require('../../shared/observability/metrics.js');
  incDiscordDuplicate = metricsModule.incDiscordDuplicate;
} catch { /* module not yet installed */ }
try {
  aiGenerationQueue = require('../../server/queues/setup.js').aiGenerationQueue;
} catch { /* not yet available */ }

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
  create_role: { icon: '🎭', label: 'رتبة جديدة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  delete_role: { icon: '🗑️', label: 'رتبة محذوفة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  rename_role: { icon: '✏️', label: 'رتبة معاد تسميتها', extract: r => r.match(/\*\*(.+?)\*\*/) },
  assign_role: { icon: '👤', label: 'رتبة ممنوحة', extract: r => r.match(/<@(\d+)>/) },
  remove_role: { icon: '👤', label: 'رتبة مسحوبة', extract: r => r.match(/<@(\d+)>/) },
  edit_role_perms: { icon: '🔐', label: 'صلاحيات رتبة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  set_role_perms: { icon: '🔐', label: 'صلاحيات رتبة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  set_role_permissions: { icon: '🔐', label: 'صلاحيات رتبة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  add_role_perms: { icon: '➕', label: 'صلاحية مضافة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  remove_role_perms: { icon: '➖', label: 'صلاحية محذوفة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  role_info: { icon: '📋', label: 'معلومات الرتبة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  list_roles: { icon: '📋', label: 'قائمة الرتب', extract: null },
  set_role_color: { icon: '🎨', label: 'لون الرتبة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  toggle_role: { icon: '🔄', label: 'تبديل الرتبة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  clone_role: { icon: '📋', label: 'رتبة منسوخة', extract: r => r.match(/\*\*(.+?)\*\*/) },

  create_text_channel: { icon: '💬', label: 'قناة نصية جديدة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_voice_channel: { icon: '🔊', label: 'قناة صوتية جديدة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_category: { icon: '📁', label: 'فئة جديدة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_stage_channel: { icon: '🎙️', label: 'قناة ستيج جديدة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_forum_channel: { icon: '📋', label: 'قناة منتدى جديدة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  delete_channel: { icon: '🗑️', label: 'قناة محذوفة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  rename_channel: { icon: '✏️', label: 'قناة معاد تسميتها', extract: r => r.match(/\*\*(.+?)\*\*/) },
  lock_channel: { icon: '🔒', label: 'قناة مقفلة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  unlock_channel: { icon: '🔓', label: 'قناة مفتوحة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  move_channel: { icon: '📦', label: 'قناة منقولة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  move_channel_to_category: { icon: '📦', label: 'قناة منقولة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  channel_info: { icon: '📡', label: 'معلومات القناة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  get_channel_list: { icon: '📋', label: 'قائمة القنوات', extract: null },
  set_channel_perms: { icon: '🔒', label: 'صلاحيات القناة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  slowmode_channel: { icon: '⏳', label: 'مود البطيء', extract: r => r.match(/\*\*(.+?)\*\*/) },
  set_channel_slowmode: { icon: '⏳', label: 'مود البطيء', extract: r => r.match(/\*\*(.+?)\*\*/) },
  set_channel_topic: { icon: '📝', label: 'وصف القناة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  clone_channel: { icon: '📋', label: 'قناة منسوخة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  hide_channel: { icon: '🙈', label: 'قناة مخفية', extract: r => r.match(/\*\*(.+?)\*\*/) },
  unhide_channel: { icon: '👁️', label: 'قناة ظاهرة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_webhook: { icon: '🔗', label: 'ويب هوك', extract: r => r.match(/\*\*(.+?)\*\*/) },
  create_invite: { icon: '📩', label: 'دعوة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  nuke_channel: { icon: '💣', label: 'قناة مفجرة', extract: r => r.match(/\*\*(.+?)\*\*/) },

  kick: { icon: '🦶', label: 'عضو مطرود', extract: r => r.match(/<@(\d+)>/) },
  kick_member: { icon: '🦶', label: 'عضو مطرود', extract: r => r.match(/<@(\d+)>/) },
  ban: { icon: '🔨', label: 'عضو محظور', extract: r => r.match(/<@(\d+)>/) },
  ban_member: { icon: '🔨', label: 'عضو محظور', extract: r => r.match(/<@(\d+)>/) },
  unban: { icon: '⚖️', label: 'عضو مرفوع حظره', extract: r => r.match(/\*\*(.+?)\*\*/) },
  unban_member: { icon: '⚖️', label: 'عضو مرفوع حظره', extract: r => r.match(/\*\*(.+?)\*\*/) },
  timeout: { icon: '⏰', label: 'عضو في تايم آوت', extract: r => r.match(/<@(\d+)>/) },
  timeout_member: { icon: '⏰', label: 'عضو في تايم آوت', extract: r => r.match(/<@(\d+)>/) },
  remove_timeout: { icon: '⏰', label: 'تايم آوت مرفوع', extract: r => r.match(/<@(\d+)>/) },
  warn: { icon: '⚠️', label: 'تحذير', extract: r => r.match(/<@(\d+)>/) },
  warn_member: { icon: '⚠️', label: 'تحذير', extract: r => r.match(/<@(\d+)>/) },
  mute_member: { icon: '🔇', label: 'عضو مكتوم', extract: r => r.match(/<@(\d+)>/) },
  unmute_member: { icon: '🔊', label: 'كتم مرفوع', extract: r => r.match(/<@(\d+)>/) },
  get_member_info: { icon: '👤', label: 'معلومات العضو', extract: r => r.match(/<@!?(\d+)>/) },
  dm_member: { icon: '💌', label: 'رسالة خاصة', extract: null },
  set_nickname: { icon: '✏️', label: 'كنية معدلة', extract: r => r.match(/<@(\d+)>/) },
  move_member: { icon: '🚶', label: 'عضو منقول', extract: r => r.match(/<@(\d+)>/) },
  deafen_member: { icon: '🔇', label: 'عضو أصم', extract: r => r.match(/<@(\d+)>/) },

  send_message: { icon: '📢', label: 'رسالة مرسلة', extract: null },
  edit_message: { icon: '✏️', label: 'رسالة معدلة', extract: null },
  clear_messages: { icon: '🧹', label: 'رسائل محذوفة', extract: null },
  pin_message: { icon: '📌', label: 'رسالة مثبتة', extract: null },
  unpin_message: { icon: '📌', label: 'تثبيت مرفوع', extract: null },
  announce: { icon: '📣', label: 'إعلان', extract: null },
  announce_to_all: { icon: '📣', label: 'إعلان', extract: null },
  create_embed: { icon: '📋', label: 'إيمبد', extract: null },
  send_embed: { icon: '📋', label: 'إيمبد', extract: null },

  play_music: { icon: '🎵', label: 'أغنية', extract: r => r.match(/\*\*(.+?)\*\*/) },
  stop_music: { icon: '⏹️', label: 'موسيقى موقفة', extract: null },
  skip_music: { icon: '⏭️', label: 'أغنية متخطاة', extract: null },
  pause_music: { icon: '⏸️', label: 'موسيقى متوقفة', extract: null },
  resume_music: { icon: '▶️', label: 'موسيقى مستأنفة', extract: null },
  show_queue: { icon: '📋', label: 'قائمة الانتظار', extract: null },
  queue_list: { icon: '📋', label: 'قائمة الانتظار', extract: null },
  set_volume: { icon: '🔊', label: 'مستوى الصوت', extract: null },
  toggle_loop: { icon: '🔁', label: 'التكرار', extract: null },
  loop_queue: { icon: '🔁', label: 'التكرار', extract: null },
  join_voice: { icon: '📞', label: 'دخل الصوت', extract: null },
  leave_voice: { icon: '📞', label: 'خرج من الصوت', extract: null },

  create_ticket: { icon: '🎫', label: 'تذكرة جديدة', extract: null },
  close_ticket: { icon: '🔒', label: 'تذكرة مقفلة', extract: null },
  add_user_to_ticket: { icon: '👤', label: 'عضو مضاف للتذكرة', extract: r => r.match(/<@(\d+)>/) },
  remove_user_from_ticket: { icon: '👤', label: 'عضو مطرود من التذكرة', extract: r => r.match(/<@(\d+)>/) },
  rename_ticket: { icon: '✏️', label: 'تذكرة معاد تسميتها', extract: null },

  create_giveaway: { icon: '🎁', label: 'هدية جديدة', extract: r => r.match(/\*\*(.+?)\*\*/) },
  end_giveaway: { icon: '🏁', label: 'هدية منتهية', extract: null },
  reroll_giveaway: { icon: '🔄', label: 'إعادة سحب', extract: null },

  get_server_data: { icon: '⚙️', label: 'بيانات السيرفر', extract: null },
  get_server_info: { icon: '⚙️', label: 'بيانات السيرفر', extract: null },
  setup_autorole: { icon: '🤖', label: 'رتبة تلقائية', extract: null },
  remove_autorole: { icon: '🤖', label: 'رتبة تلقائية ملغية', extract: null },
  show_autoroles: { icon: '📋', label: 'الرتب التلقائية', extract: null },
  server_info: { icon: '🖥️', label: 'معلومات السيرفر', extract: null },
  user_info: { icon: '👤', label: 'معلومات المستخدم', extract: null },
  edit_server_name: { icon: '✏️', label: 'اسم السيرفر', extract: null },
  edit_server_icon: { icon: '🖼️', label: 'أيقونة السيرفر', extract: null },
  edit_server_banner: { icon: '🖼️', label: 'بانر السيرفر', extract: null },
  boost_status: { icon: '🚀', label: 'حالة البوست', extract: null },
  member_count: { icon: '👥', label: 'عدد الأعضاء', extract: null },
  list_emojis: { icon: '😀', label: 'الإيموجيات', extract: null },
  list_bans: { icon: '🔨', label: 'المحظورين', extract: null },
  list_invites: { icon: '📩', label: 'الدعوات', extract: null },

  show_rank: { icon: '🏆', label: 'الرتبة', extract: r => r.match(/<@(\d+)>/) },
  rank: { icon: '🏆', label: 'الرتبة', extract: r => r.match(/<@(\d+)>/) },
  show_top_level: { icon: '📊', label: 'المتصدرين', extract: null },
  leaderboard: { icon: '📊', label: 'المتصدرين', extract: null },

  generate_image: { icon: '🎨', label: 'صورة مولدة', extract: null },
  create_poll: { icon: '📋', label: 'استفتاء', extract: null },
  show_invite_stats: { icon: '📊', label: 'إحصائيات الدعوات', extract: null },
  get_member_invites: { icon: '📊', label: 'إحصائيات الدعوات', extract: r => r.match(/<@!?(\d+)>/) },
  invite_leaderboard: { icon: '🏆', label: 'لوحة صدارة الدعوات', extract: null },
  get_invite_config: { icon: '⚙️', label: 'إعدادات متتبع الدعوات', extract: null },
  set_invite_config: { icon: '⚙️', label: 'تحديث إعدادات الدعوات', extract: null },
  set_invite_welcome_msg: { icon: '💬', label: 'رسالة ترحيب الدعوات', extract: null },
  add_bonus_invites: { icon: '🎁', label: 'بونص دعوات', extract: r => r.match(/<@!?(\d+)>/) },
  reset_member_invites: { icon: '🔄', label: 'تصفير الدعوات', extract: r => r.match(/<@!?(\d+)>/) },
  show_staff_points: { icon: '⭐', label: 'نقاط الطاقم', extract: null },
  add_staff_points: { icon: '⭐', label: 'نقاط طاقم', extract: null },

  deploy: { icon: '📦', label: 'نشر', extract: null },
  deploy_commands: { icon: '📦', label: 'نشر الأوامر', extract: null },
  update_bot: { icon: '🔄', label: 'تحديث البوت', extract: null },
  restart_bot: { icon: '🔄', label: 'إعادة تشغيل', extract: null },

  ping: { icon: '🏓', label: 'بنج', extract: null },
  say: { icon: '💬', label: 'رسالة', extract: null },
  calculate: { icon: '🧮', label: 'حساب', extract: null },
  random_number: { icon: '🎲', label: 'رقم عشوائي', extract: null },
  choose: { icon: '🤔', label: 'اختيار', extract: null },
  remind_me: { icon: '⏰', label: 'تذكير', extract: null },
  weather: { icon: '🌤️', label: 'الطقس', extract: null },
  translate: { icon: '🌐', label: 'ترجمة', extract: null },

  eval: { icon: '💻', label: 'إيفال', extract: null },
  exec: { icon: '💻', label: 'أمر', extract: null },
  shutdown: { icon: '⛔', label: 'إيقاف', extract: null },
  servers_list: { icon: '📋', label: 'قائمة السيرفرات', extract: null },

  get_warns: { icon: '⚠️', label: 'التنبيهات', extract: r => r.match(/<@(\d+)>/) },
  clear_warns: { icon: '✅', label: 'تنبيهات محذوفة', extract: r => r.match(/<@(\d+)>/) },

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

  // الأعضاء
  search_members: { icon: '🔍', label: 'بحث عن أعضاء', extract: null },

  // النظام الإسلامي
  show_prayer_times: { icon: '🕌', label: 'مواقيت الصلاة', extract: null },
  send_adkar: { icon: '📿', label: 'أذكار', extract: null },
  send_ayah: { icon: '📖', label: 'آية قرآنية', extract: null },
  play_quran: { icon: '🕌', label: 'تشغيل القرآن', extract: null },
  set_adan: { icon: '📢', label: 'إعداد الأذان', extract: null },
  get_islamic_config: { icon: '🕌', label: 'إعدادات الإسلاميات', extract: null },
  save_islamic_config: { icon: '🕌', label: 'حفظ الإسلاميات', extract: null },

  // الاقتراحات
  list_suggestions: { icon: '💡', label: 'قائمة الاقتراحات', extract: null },
  accept_suggestion: { icon: '✅', label: 'قبول اقتراح', extract: null },
  reject_suggestion: { icon: '❌', label: 'رفض اقتراح', extract: null },
  implement_suggestion: { icon: '🚀', label: 'تنفيذ اقتراح', extract: null },
  set_suggestion_channel: { icon: '💡', label: 'قناة الاقتراحات', extract: null },
  get_suggestions_config: { icon: '💡', label: 'إعدادات الاقتراحات', extract: null },
  save_suggestions_config: { icon: '💡', label: 'حفظ الاقتراحات', extract: null },

  // الستريك والنقاط
  show_streak_leaderboard: { icon: '🔥', label: 'متصدري الستريك', extract: null },
  get_user_streak: { icon: '🔥', label: 'ستريك العضو', extract: r => r.match(/<@!?(\d+)>/) },
  give_streak_points: { icon: '✨', label: 'إعطاء نقاط ستريك', extract: r => r.match(/<@!?(\d+)>/) },
  reset_user_streak: { icon: '🔄', label: 'تصفير ستريك', extract: r => r.match(/<@!?(\d+)>/) },
  get_streak_config: { icon: '🔥', label: 'إعدادات الستريك', extract: null },
  save_streak_config: { icon: '🔥', label: 'حفظ الستريك', extract: null },

  // رتب الألوان
  send_color_palette: { icon: '🎨', label: 'قائمة الألوان', extract: null },
  assign_color_role: { icon: '🎨', label: 'تعيين لون', extract: r => r.match(/<@!?(\d+)>/) },
  get_color_roles_config: { icon: '🎨', label: 'إعدادات الألوان', extract: null },
  save_color_roles_config: { icon: '🎨', label: 'حفظ الألوان', extract: null },

  // التقديمات
  send_application_panel: { icon: '📝', label: 'بنل التقديمات', extract: null },
  list_applications: { icon: '📝', label: 'قائمة التقديمات', extract: null },
  accept_application: { icon: '✅', label: 'قبول تقديم', extract: null },
  reject_application: { icon: '❌', label: 'رفض تقديم', extract: null },
  get_applications_config: { icon: '📝', label: 'إعدادات التقديمات', extract: null },
  save_applications_config: { icon: '📝', label: 'حفظ التقديمات', extract: null },

  // الرومات المؤقتة
  setup_temp_voice: { icon: '🔊', label: 'إعداد الرومات المؤقتة', extract: null },
  lock_temp_voice: { icon: '🔒', label: 'قفل الروم المؤقت', extract: null },
  unlock_temp_voice: { icon: '🔓', label: 'فتح الروم المؤقت', extract: null },
  set_temp_voice_limit: { icon: '👥', label: 'سعة الروم المؤقت', extract: null },
  get_temp_voice_config: { icon: '🔊', label: 'إعدادات الرومات المؤقتة', extract: null },
  save_temp_voice_config: { icon: '🔊', label: 'حفظ الرومات المؤقتة', extract: null },

  // إدارة الأوامر
  toggle_command: { icon: '⌨️', label: 'تبديل تفعيل أمر', extract: null },
  set_command_cooldown: { icon: '⏱️', label: 'كولداون الأمر', extract: null },
  add_command_alias: { icon: '🔤', label: 'اختصار للأمر', extract: null },
  get_commands_config: { icon: '⌨️', label: 'إعدادات الأوامر', extract: null },
  save_commands_config: { icon: '⌨️', label: 'حفظ إعدادات الأوامر', extract: null },

  // بروفايل البوت
  set_bot_guild_nickname: { icon: '🤖', label: 'تغيير لقب البوت بالسيرفر', extract: null },
  set_bot_guild_bio: { icon: '🤖', label: 'بايو البوت بالسيرفر', extract: null },
  get_bot_profile: { icon: '🤖', label: 'بروفايل البوت بالسيرفر', extract: null },
  save_bot_profile: { icon: '🤖', label: 'حفظ بروفايل البوت', extract: null },

  // AFK
  set_afk: { icon: '😴', label: 'وضع الغياب', extract: r => r.match(/\*\*(.+?)\*\*/) },
  remove_afk: { icon: '👋', label: 'إلغاء الغياب', extract: r => r.match(/<@!?(\d+)>/) },
  get_afk_status: { icon: '😴', label: 'حالة الغياب', extract: r => r.match(/<@!?(\d+)>/) },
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
  islamic: { icon: '🕌', label: 'النظام الإسلامي' },
  suggestions: { icon: '💡', label: 'الاقتراحات' },
  streak: { icon: '🔥', label: 'الستريك' },
  color: { icon: '🎨', label: 'رتب الألوان' },
  applications: { icon: '📝', label: 'التقديمات' },
  tempvoice: { icon: '🔊', label: 'الرومات المؤقتة' },
  commands: { icon: '⌨️', label: 'الأوامر' },
  botprofile: { icon: '🤖', label: 'بروفايل البوت' },
  afk: { icon: '😴', label: 'نظام الغياب' },
};

function getActionGroup(action) {
  if (/islamic|prayer|adan|adkar|quran|ayah/.test(action)) return 'islamic';
  if (/suggestion/.test(action)) return 'suggestions';
  if (/streak/.test(action)) return 'streak';
  if (/color_role|color_palette/.test(action)) return 'color';
  if (/application/.test(action)) return 'applications';
  if (/temp_voice/.test(action)) return 'tempvoice';
  if (/command|cooldown|alias/.test(action)) return 'commands';
  if (/bot_profile|guild_nickname|guild_bio/.test(action)) return 'botprofile';
  if (/role|رتبة/.test(action)) return 'role';
  if (/channel|category|stage/.test(action)) return 'channel';
  if (/kick|ban|mute|member|user/.test(action)) return 'member';
  if (/server|guild|community|stats|announcement|member_count|boost/.test(action)) return 'server';
  if (/message|send|embed/.test(action)) return 'message';
  if (/music|play|voice/.test(action)) return 'music';
  if (/gaming|game/.test(action)) return 'gaming';
  if (/giveaway/.test(action)) return 'giveaway';
  if (/^(set_afk|remove_afk|get_afk)/.test(action)) return 'afk';
  return 'server';
}

const ALIAS_TO_CANONICAL = {
  kick: 'kick_member', ban: 'ban_member', unban: 'unban_member',
  timeout: 'timeout_member', warn: 'warn_member', mute: 'mute_member',
  unmute: 'unmute_member', announce: 'announce_to_all',
  show_queue: 'queue_list', toggle_loop: 'loop_queue',
  get_server_data: 'get_server_info', setup_autorole: 'set_auto_role',
  remove_autorole: 'disable_auto_role', show_autoroles: 'list_roles',
  show_rank: 'rank', show_top_level: 'leaderboard',
  show_invite_stats: 'list_invites', show_staff_points: 'add_staff_points',
  deploy: 'deploy_commands', edit_role_perms: 'set_role_permissions',
  move_channel: 'move_channel_to_category', channel_info: 'get_channel_list',
};

function resolveAction(action) {
  return ALIAS_TO_CANONICAL[action] || action;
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
    const meta = ACTION_META[resolveAction(action)];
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
    data.items.forEach((item) => {
      lines.push(`-# └── ${item}`);
    });
  }
  if (failedCount > 0) lines.push(`-# ⚠️ فشل ${failedCount} خطوة`);
  lines.push(`⚡ تم التنفيذ بنجاح!`);
  return lines.join('\n');
}

async function handleImageGeneration(message, aiPrompt, size = '1024x1024', chatText = '') {
  const initialContent = chatText ? `${chatText}\n-# 🖼️ Generating...` : '🖼️ **Generating...**';
  const statusMsg = await message.reply(initialContent);
  const imgStartedAt = Date.now();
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
    // Meter + charge the image op separately (distinct op cost from ai_message).
    try {
      const pricing = require('../services/pricing.service');
      await pricing.chargeGuild(message.guild?.id, {
        userId: message.author?.id, opType: 'image', costTier: 'lite',
        model: config.imageModel, durationMs: Date.now() - imgStartedAt,
        success: true, reference: message.id,
      });
    } catch (chargeErr) { console.error('[ImageGen] charge failed:', chargeErr.message); }
  } catch (err) {
    // Friendly failure — raw provider errors (API dumps, HTTP codes, English
    // stack-ish text) must never reach the chat. Details go to the console only.
    console.error('[ImageGen] failed:', err.response?.data?.error?.message || err.message);
    await statusMsg.edit(`${chatText ? chatText + '\n\n' : ''}❌ تعذر توليد الصورة الآن، حاول مرة أخرى بعد قليل.`.trim()).catch(() => {});
  }
}

async function executeDeployment(message, aiResponse, sentMessage = null) {
  try {
    const actions = [];
    const regex = /\[(\w+)(?::\s*([^\]]*))?\]/g;
    let match;
    while ((match = regex.exec(aiResponse)) !== null) {
      const actionName = match[1];
      const paramsString = match[2] || '';
      const params = {};
      const paramRegex = /(\w+)\s*=\s*(?:"([^"]*)"|((?:[^,\]"\\]|\\.)*))/g;
      let paramMatch;
      while ((paramMatch = paramRegex.exec(paramsString)) !== null) {
        params[paramMatch[1].trim()] = (paramMatch[2] !== undefined ? paramMatch[2] : paramMatch[3]).trim();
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
      const cleanContent = aiResponse.replace(/\[\w+(?::\s*[^\]]*)?\]/g, '').trim();
      const responseContent = `${cleanContent}\n\n⚠️ **تأكيد الإجراء:** أجب بـ "موافق" للتنفيذ أو "إلغاء" للتراجع.`;
      if (sentMessage) await sentMessage.edit({ content: responseContent, components: [] });
      else await message.reply({ content: responseContent, components: [] });
      return { pending: true };
    }
    const Executor = require('../core/executor');
    const executor = new Executor(message, message.client);
    if (sentMessage) {
        message._progressBase = sentMessage.content;
        message._progressLines = [];
        message._progressMsg = sentMessage;
        await sentMessage.edit(`${sentMessage.content}\n<a:loading_tik:1519369614067499160> preparing plan...`).catch(() => {});
    }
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
    // Suggestions voting (reactions mode): permission + vote-threshold alerts
    try {
      await require('../ActionTools/suggestions').handleReactionAdd(reaction, user);
    } catch (e) { console.error('[Suggestions] reactionAdd error:', e.message); }
    // Starboard: count stars → post/edit the star card
    try {
      await require('../ActionTools/starboard').handleReactionAdd(reaction, user);
    } catch (e) { console.error('[Starboard] reactionAdd error:', e.message); }
  });

  client.on('messageReactionRemove', async (reaction, user) => {
    try {
      if (reaction.partial) await reaction.fetch().catch(() => {});
      await handleGiveawayReaction(reaction, user, false);
    } catch (e) { console.error('[Giveaway] reactionRemove error:', e.message); }
    // Starboard: recount → edit or remove the card
    try {
      await require('../ActionTools/starboard').handleReactionRemove(reaction, user);
    } catch (e) { console.error('[Starboard] reactionRemove error:', e.message); }
  });

  client.on('messageDelete', async (message) => {
    // Starboard: source deleted → remove its star card
    try {
      await require('../ActionTools/starboard').handleMessageDelete(message);
    } catch (e) { console.error('[Starboard] messageDelete error:', e.message); }
  });

  client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    // Execute Auto Systems (Auto Line, Auto Reaction)
    try {
      const autoSystems = require('../ActionTools/auto-systems');
      await autoSystems.handleMessage(message);
    } catch (err) {
      console.error('[messageCreate] AutoSystems error:', err.message);
    }

    // Suggestions system — captures submissions posted in the configured
    // suggestions channel (validations → review card or public embed).
    try {
      await require('../ActionTools/suggestions').handleMessage(message);
    } catch (err) {
      console.error('[messageCreate] Suggestions error:', err.message);
    }

    // ── AFK System ───────────────────────────────────────────────────────────
    // Two independent checks on every non-bot guild message:
    //   A) Author is AFK → remove status, restore nick, summarise missed pings
    //   B) Message mentions one or more AFK users → log + reply with card
    if (message.guild) {
      try {
        const { getRepos } = require('../services/db');
        const afkRepos = getRepos();
        const guildId = message.guild.id;
        const authorId = message.author.id;

        // ── A) Author returns from AFK ────────────────────────────────────
        const afkEntry = await afkRepos.afkRepo.getAfk(guildId, authorId).catch(() => null);
        if (afkEntry) {
          const removed = await afkRepos.afkRepo.removeAfk(guildId, authorId).catch(() => null);
          if (removed) {
            // Restore original nickname
            try {
              await message.member.setNickname(removed.originalNickname ?? null);
            } catch (_) { /* no perm — ok */ }

            // Collect missed mentions
            const mentions = await afkRepos.afkRepo.drainMentions(guildId, authorId).catch(() => []);
            const afkDuration = Math.floor((Date.now() - new Date(removed.startedAt).getTime()) / 1000);
            const fmt = (s) => {
              if (s < 60) return `${s}s`;
              if (s < 3600) return `${Math.floor(s / 60)}m`;
              if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
              return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
            };
            let returnMsg = `👋 مرحباً بك مجدداً <@${authorId}>! لقد كنت غائباً لمدة **${fmt(afkDuration)}**.`;
            if (mentions.length > 0) {
              const maxShow = 3;
              const shown = mentions.slice(0, maxShow).map(m => `<@${m.mentionerId}> في <#${m.channelId}>`);
              returnMsg += `\n📬 **${mentions.length}** ذكر فاتك:`;
              shown.forEach(s => { returnMsg += `\n• ${s}`; });
              if (mentions.length > maxShow) returnMsg += `\n• و${mentions.length - maxShow} ذكر آخر...`;
            }
            message.channel.send(returnMsg).catch(() => {});
          }
        }

        // ── B) Message mentions an AFK user ──────────────────────────────
        const mentionedUsers = [...message.mentions.users.values()].filter(u => !u.bot && u.id !== authorId);
        for (const mu of mentionedUsers) {
          const muAfk = await afkRepos.afkRepo.getAfk(guildId, mu.id).catch(() => null);
          if (!muAfk) continue;

          // Log the mention
          await afkRepos.afkRepo.logMention({
            guildId, afkUserId: mu.id, mentionerId: authorId,
            channelId: message.channel.id, messageId: message.id,
          }).catch(() => {});

          // Reply once per unique AFK user per message
          const afkSince = Math.floor((Date.now() - new Date(muAfk.startedAt).getTime()) / 1000);
          const fmt2 = (s) => {
            if (s < 60) return `${s}s`;
            if (s < 3600) return `${Math.floor(s / 60)}m`;
            if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
            return `${Math.floor(s / 86400)}d`;
          };
          message.reply(`😴 **<@${mu.id}>** غائب حالياً — *${muAfk.reason}* (منذ ${fmt2(afkSince)})`).catch(() => {});
        }
      } catch (err) {
        console.error('[messageCreate] AFK error:', err.message);
      }
    }

    // ── Cloud DB Migration: distributed lock per message ──────────────────────
    const runMessageHandler = async () => {
      const { getRepos } = require('../services/db');
      const repos = getRepos();

    // ─── Owner DM ──────────────────────────────────────────────
    if (!message.guild && isOwner(message.author.id)) {
      try {
        const ownerDm = require('../owner');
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
          const imgParamRegex = /(\w+)\s*=\s*(?:"([^"]*)"|((?:[^,\]"\\]|\\.)*))/g;
          let ip;
          while ((ip = imgParamRegex.exec(imgMatch[1])) !== null) imgParams[ip[1].trim()] = (ip[2] || ip[3]).trim();
          const chatText = aiContent.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
          await handleImageGeneration(message, imgParams.prompt || '', imgParams.size || '1024x1024', chatText);
          ownerHistory.push({ role: 'assistant', content: aiContent });
          conversationHistory.set(message.author.id, ownerHistory);
          return;
        }

        const actionMatches = [...aiContent.matchAll(/\[(\w+)(?::\s*([^\]]*))?\]/g)];
        const ownerActions = actionMatches.filter(m => m[1].startsWith('owner_'));
        const serverActions = actionMatches.filter(m => !m[1].startsWith('owner_'));
        const hasOwner = ownerActions.length > 0;
        const hasServer = serverActions.length > 0;
        const cleanText = aiContent.replace(/\[\w+(?::\s*[^\]]*)?\]/g, '').trim();
        if (cleanText) await message.reply(cleanText);
        else if (hasOwner || hasServer) await message.channel.send('<a:loading_tik:1519369614067499160> جاري التنفيذ...');

        if (hasOwner) {
          const ownerDmFns = require('../owner');
          for (const m of ownerActions) {
            const actionName = m[1];
            const paramsStr = m[2] || '';
            const params = {};
            const pRx = /(\w+)\s*=\s*(?:"([^"]*)"|((?:[^,\]"\\]|\\.)*))/g;
            let pm;
            while ((pm = pRx.exec(paramsStr)) !== null) params[pm[1].trim()] = (pm[2] !== undefined ? pm[2] : pm[3]).trim();
            let result = null;
            try {
              switch (actionName) {
                case 'owner_change_plan':
                  result = await ownerDmFns.execChangePlan(params.guildId, params.plan);
                  if (result.ok) { await ownerDmFns.removeSupportRole(result.userId, result.oldPlan); await ownerDmFns.addSupportRole(result.userId, result.newPlan); }
                  break;
                case 'owner_add_sub':
                  result = await ownerDmFns.execAddSub(params.guildId, params.userId, params.plan, parseInt(params.days) || 30);
                  if (result.ok) await ownerDmFns.addSupportRole(result.userId, result.planType);
                  break;
                case 'owner_delete_sub':
                  result = await ownerDmFns.execDeleteSub(params.guildId);
                  if (result.ok) await ownerDmFns.removeSupportRole(result.userId, result.plan);
                  break;
                case 'owner_renew_sub':
                  result = await ownerDmFns.execRenewSub(params.guildId, parseInt(params.days) || 30);
                  break;
                case 'owner_transfer_sub':
                  result = await ownerDmFns.execTransferSub(params.fromId, params.toId);
                  break;
                case 'owner_create_code':
                  result = await ownerDmFns.execCreateCode(params.plan, parseInt(params.days) || 30);
                  break;
                case 'owner_get_balance':
                  result = await ownerDmFns.execGetBalance(params.userId);
                  break;
                case 'owner_add_balance':
                  result = await ownerDmFns.execAddBalance(params.userId, params.amount);
                  break;
                case 'owner_remove_balance':
                  result = await ownerDmFns.execRemoveBalance(params.userId, params.amount);
                  break;
                case 'owner_set_balance':
                  result = await ownerDmFns.execSetBalance(params.userId, params.amount);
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
                const pRx = /(\w+)\s*=\s*(?:"([^"]*)"|((?:[^,\]"\\]|\\.)*))/g;
                let pm;
                while ((pm = pRx.exec(m[2] || '')) !== null) params[pm[1].trim()] = (pm[2] !== undefined ? pm[2] : pm[3]).trim();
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
    if (isOwner(message.author.id) && message.mentions.users.has(client.user.id)) {
      const activateMatch = message.content.match(/فعل\s+اشتراك\s+(pro|max)\s+لسيرفر\s+(\d+)\s+حق\s+<@!?(\d+)>/i);
      if (activateMatch) {
        try {
          const ownerDm = require('../owner');
          const planType = activateMatch[1].toLowerCase() === 'max' ? 'max_monthly' : 'monthly';
          const guildId = activateMatch[2];
          const userId = activateMatch[3];
          const existing = await repos.subscriptionRepo.getByGuildId(guildId);
          if (existing && existing.status === 'active') {
            await message.reply(`⚠️ السيرفر \`${guildId}\` لديه اشتراك نشط بالفعل!\nالخطة: ${existing.plan}\nينتهي: ${new Date(existing.expiresAt).toLocaleDateString('ar')}`);
            return;
          }
          const now = new Date();
          const expiry = new Date(now.getTime() + 30 * 86400000);
          const crypto = require('crypto');
          const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
          const rand = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
          const codeStr = `${rand(3)}-${rand(4)}-${rand(3)}`;
          const sub = {
            id: crypto.randomUUID(), code: codeStr, plan: planType, durationDays: 30,
            price: planType === 'max_monthly' ? '$14.00' : '$7.00',
            guildId, guildName: guildId, userId, userName: userId,
            activatedAt: now.toISOString(), expiresAt: expiry.toISOString(), status: 'active',
            currentPeriodStart: now.toISOString(), currentPeriodEnd: expiry.toISOString(),
            planCode: planType,
          };
          const allSettings = await repos.guildSettingsRepo.getByGuildId(guildId) || {};
          allSettings.plan = planType === 'max_monthly' ? 'MAX' : 'PRO';
          await repos.guildSettingsRepo.save(guildId, allSettings);

          await repos.subscriptionRepo.save(sub);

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
      const tickets = await ticketTool.loadTickets();
      if (tickets[message.guild.id]?.activeTickets?.[message.channel.id]) {
        await ticketTool.updateLastMessage(message.guild.id, message.channel.id, message.author.id);
      }
    } catch {}

    // Pending actions text approval
    for (const [id, data] of pendingActions.entries()) {
      if (data.userId === message.author.id && (message.content.includes('موافق') || message.content.includes('إلغاء'))) {
        if (message.content.includes('موافق')) {
          try {
            await message.react('1519369614067499160').catch(() => message.react('⏳'));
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

    // ── Command aliases: chat triggers with/without any prefix ──────────
    // Typing a configured alias (e.g. "مصحف" for /quran) — with or without
    // a prefix — runs the command right here. Runs BEFORE the AI response
    // gates so aliases work in every response mode (mention/channel/nickname).
    try {
      const handled = await require('../commands').handleMessageCommand(message);
      if (handled) return;
    } catch (e) {
      console.error('[messageCreate] command alias bridge error:', e.message);
    }

    const serverSettings = await repos.guildSettingsRepo.getByGuildId(message.guild.id) || { enabled: true, Response: 'mention', plan: 'free' };
    // Only an explicit `false` disables the bot. A missing field (e.g. a row created
    // by a plan grant before response settings were ever saved) must fall back to the
    // defaults, otherwise `undefined` would silently disable the bot on that server.
    if (serverSettings.enabled === false) return;
    if (!serverSettings.Response) serverSettings.Response = 'mention';
    if (!serverSettings.plan) serverSettings.plan = 'free';

    // NSFW Protection
    const guildProtection = await repos.protectionRepo.getByGuildId(message.guild.id);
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
      const guildChar = await repos.characterPersonaRepo.getById(message.guild.id);
      if (guildChar && Array.isArray(guildChar.channels) && guildChar.channels.includes(message.channel.id)) {
        let isMaxActive = false;
        try {
          const sub = await repos.subscriptionRepo.getByGuildId(message.guild.id);
          isMaxActive = sub && sub.status === 'active' && sub.plan === 'max_monthly' && new Date(sub.expiresAt) > new Date();
        } catch {}
        // Phase 4: when enforcement is ON, gate AI Characters on the plan's
        // `aiCharacters` entitlement (admin-editable) instead of hardcoding MAX.
        // When OFF (default), keep the legacy MAX-only behavior unchanged.
        let charAllowed = isMaxActive;
        try {
          const pricing = require('../services/pricing.service');
          if (await pricing.isEnforced()) {
            const { canUseFeature } = require('../../shared/entitlements.js');
            charAllowed = await canUseFeature(serverSettings.plan, 'aiCharacters');
          }
        } catch {}
        if (charAllowed) { await handleCharacterAI(message, guildChar); return; }
      }
    }

    // Limit check
    const flytData = await repos.serverMemoryRepo.get(message.guild.id, 'flyt') || { actionsCount: 0, stats: { daily: {} } };
    const isProOrMax = serverSettings.plan === 'PRO' || serverSettings.plan === 'MAX';
    if (flytData.isPro !== isProOrMax) {
      flytData.isPro = isProOrMax;
      await repos.serverMemoryRepo.save(message.guild.id, 'flyt', flytData);
    }

    let shouldRespond = false;
    let isReplyToBot = false;
    if (message.reference && message.reference.messageId) {
      if (message.mentions.repliedUser) {
        isReplyToBot = message.mentions.repliedUser.id === client.user.id;
      } else {
        const refMsg = message.channel.messages.cache.get(message.reference.messageId) ||
                       await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
        if (refMsg) {
          isReplyToBot = refMsg.author.id === client.user.id;
        }
      }
    }

    // Response-mode gate — the ONLY trigger conditions for the agent:
    // mention mode  → mentioned (or replied to)
    // channel mode  → messages in the configured channel (or replied to);
    //                 a missing/deleted channel falls back to mention mode
    // nickname mode → message contains the configured trigger word (or replied to);
    //                 a missing trigger falls back to mention mode
    if (serverSettings.Response === 'mention') {
      shouldRespond = message.mentions.users.has(client.user.id) || isReplyToBot;
    }
    else if (serverSettings.Response === 'channel') {
      const cfgChannel = (serverSettings.responseChannel || '').trim();
      shouldRespond = (cfgChannel && message.channel.id === cfgChannel) || isReplyToBot;
      if (!cfgChannel && !isReplyToBot) shouldRespond = message.mentions.users.has(client.user.id);
    }
    else if (serverSettings.Response === 'nickname') {
      const trigger = serverSettings.responseNickname?.toLowerCase();
      shouldRespond = (trigger && message.content.toLowerCase().includes(trigger)) || isReplyToBot;
      if (!trigger && !isReplyToBot) shouldRespond = message.mentions.users.has(client.user.id);
    }
    else {
      // Unknown mode — safe default: only respond when explicitly mentioned.
      shouldRespond = message.mentions.users.has(client.user.id) || isReplyToBot;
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

    // Not triggered → the agent stays completely silent. No gates, no notices,
    // no replies — this is what prevents random/spam responses.
    if (!shouldRespond) return;

    // ── Agent self-defense: internal mute gate ────────────────────────────────
    // Members muted by the agent (insults/disrespect) cannot talk to it until
    // the mute expires. The server owner is ALWAYS immune and can talk freely.
    if (message.guild) {
      const defense = require('../utils/agent-defense');
      const isGuildOwner = message.author.id === message.guild.ownerId;
      if (!isGuildOwner && defense.isMuted(message.guild.id, message.author.id)) {
        const entry = defense.getMute(message.guild.id, message.author.id);
        if (entry && !entry.notified) {
          defense.markNotified(message.guild.id, message.author.id);
          await message.reply(
            `🔇 لا أستطيع التحدث معك الآن — تم كتمك من محادثتي حتى **${defense.formatRemaining(entry)}**.` +
            (entry.reason ? `\nالسبب: ${entry.reason}` : '')
          ).catch(() => {});
        }
        return; // silent ignore for the rest of the mute window
      }
    }

    // ── Credit / daily-limit gate (runs ONLY when the agent is triggered) ────
    // Never sends more than one notice per window per guild, so even repeated
    // mentions during an outage cannot turn into spam.
    {
      const { shouldSendNotice } = require('../utils/notice-cooldown');
      const pricing = require('../services/pricing.service');
      const enforced = await pricing.isEnforced();
      if (enforced) {
        const ok = await pricing.hasCredit(message.guild.id, 'ai_message');
        if (!ok) {
          if (shouldSendNotice(`credits:${message.guild.id}`)) {
            return await message.reply(require('../lib/error-notes').aiCreditsExhaustedMessage());
          }
          return; // silent — a notice was sent recently
        }
      } else if (serverSettings.plan !== 'MAX') {
        const limitStatus = await getDailyLimitStatus(message.guild.id, serverSettings.plan);
        if (limitStatus.isReached) {
          if (shouldSendNotice(`dailylimit:${message.guild.id}`)) {
            const timeLeft = formatTimeRemaining(limitStatus.msUntilReset);
            const limitLabel = serverSettings.plan === 'free' ? 'المجانية' : 'PRO';
            const limitCount = serverSettings.plan === 'free' ? FREE_DAILY_LIMIT : PRO_DAILY_LIMIT;
            return await message.reply(`⚠️ **وصلت للحد اليومي للباقة ${limitLabel} (${limitCount} إجراء/يوم)**\nسيتجدد الليمت غداً — الوقت المتبقي: **${timeLeft}** ⏳\n${serverSettings.plan === 'free' ? `يمكنك الترقية إلى باقة PRO للحصول على ${PRO_DAILY_LIMIT} إجراء/يوم أو MAX لا نهائي! 🚀` : `يمكنك الترقية إلى باقة MAX للحصول على استخدام لا نهائي! 🚀`}`);
          }
          return; // silent — a notice was sent recently
        }
      }
    }

    const rawText = message.content || '';
    const voiceAI = require('../voice');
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
          const activeSub = await repos.subscriptionRepo.getByGuildId(message.guild.id);
          if (!activeSub || activeSub.status !== 'active' || new Date(activeSub.expiresAt) <= new Date()) {
            currentPlan = 'free';
            serverSettings.plan = 'free';
            const settings = await repos.guildSettingsRepo.getByGuildId(message.guild.id) || {};
            settings.plan = 'free';
            await repos.guildSettingsRepo.save(message.guild.id, settings);
          }
        } catch (e) { console.error('[SubsGuard] Real-time check error:', e.message); }
      }

      const isPro = currentPlan === 'PRO' || currentPlan === 'MAX';
      const serverLang = serverSettings.language || 'ar';
      // Cloud DB: try queue dispatch first; fallback to direct call
      let aiMsg;
      try {
        if (aiGenerationQueue) {
          try {
            const job = await aiGenerationQueue.add('chat', {
              guildId: message.guild.id, userId: message.author.id,
              history, plan: currentPlan, lang: serverLang,
            }, { attempts: 1, removeOnComplete: { age: 300 } });
            aiMsg = await askAI(history, message, currentPlan, serverLang);
            void job; // job enqueued for analytics; reply from direct call
          } catch (inner) {
            // Credit exhaustion must not be masked by the analytics-queue retry.
            const { isInsufficientCreditsError } = require('../services/pricing.service');
            if (isInsufficientCreditsError(inner)) throw inner;
            aiMsg = await askAI(history, message, currentPlan, serverLang);
          }
        } else {
          aiMsg = await askAI(history, message, currentPlan, serverLang);
        }
      } catch (err) {
        const { isInsufficientCreditsError } = require('../services/pricing.service');
        if (isInsufficientCreditsError(err)) {
          await message.reply('⚠️ انتهى رصيد الذكاء الاصطناعي لهذا السيرفر. يرجى شحن الرصيد أو ترقية الاشتراك للمتابعة. 🔋');
          return;
        }
        throw err;
      }
      await trackUsage(message.guild.id, message.author.id, 'agent_use');

      // Agent self-defense — apply [agent_mute]/[agent_unmute] tags and strip
      // them BEFORE any plan/permission gating so they never get blocked.
      let aiContent = aiMsg.content || '';
      {
        const outcome = extractDefenseTags(aiContent, message);
        if (outcome.muted.length || outcome.unmuted.length || outcome.blocked.length) {
          aiContent = outcome.content;
          const hasText = aiContent.replace(/\[\w+(?::\s*[^\]]*)?\]/g, '').trim().length > 0;
          if (!hasText) {
            if (outcome.muted.length) aiContent = 'هذا المستوى من قلة الاحترام ما يعدي عليّ 😌🔇';
            else if (outcome.unmuted.length) aiContent = 'تم العفو عن العضو — يقدر يكلمني من جديد ✅';
            else if (outcome.blocked.includes('owner-immune')) aiContent = 'صاحب السيرفر محصّن — ما أقدر أكتمه أبداً 👑';
          }
          if (outcome.blocked.includes('unmute-not-owner')) {
            aiContent += '\nالعفو عن الأعضاء من صلاحيات صاحب السيرفر فقط 👑';
          }
        }
      }

      // generate_image intercept (runs on both Free and PRO plans)
      let imgPrompt = null;
      let imgSize = '1024x1024';
      let chatPart = aiContent;

      const imageGenMatch = aiContent.match(/\[generate_image:\s*([^\]]+)\]/);
      if (imageGenMatch) {
        const rawImgParams = imageGenMatch[1].trim();
        const sizeExtract = rawImgParams.match(/,?\s*size\s*=\s*([\d\sx]+)\s*$/i);
        imgSize = sizeExtract ? sizeExtract[1].trim() : '1024x1024';
        const withoutSize = sizeExtract ? rawImgParams.slice(0, rawImgParams.lastIndexOf(sizeExtract[0])).trim() : rawImgParams;
        const promptExtract = withoutSize.match(/prompt\s*=\s*(.+)/si);
        imgPrompt = promptExtract ? promptExtract[1].trim() : 'beautiful artistic image, high quality, 4K';
        chatPart = aiContent.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
      } else {
        const jsonRegex = /(?:```json\s*)?\{[\s\S]*?"action"\s*:\s*"generate_image"[\s\S]*?\}(?:\s*```)?/;
        const jsonMatch = aiContent.match(jsonRegex);
        if (jsonMatch) {
          try {
            const startIdx = jsonMatch[0].indexOf('{');
            const endIdx = jsonMatch[0].lastIndexOf('}') + 1;
            const jsonStr = jsonMatch[0].slice(startIdx, endIdx);
            const parsed = JSON.parse(jsonStr);
            if (parsed.action === 'generate_image') {
              imgPrompt = parsed.prompt || parsed.text || 'beautiful artistic image, high quality, 4K';
              imgSize = parsed.size || '1024x1024';
              chatPart = aiContent.replace(jsonRegex, '').trim();
            }
          } catch (e) {
            console.error('[JSON Image Intercept Parse Error]', e.message);
          }
        }
      }

      if (imgPrompt) {
        await handleImageGeneration(message, imgPrompt, imgSize, chatPart);
        history.push({ role: 'assistant', content: aiMsg.content });
        conversationHistory.set(message.author.id, history);
        return;
      }

      // Free plan: allow non-admin (user) actions, restrict admin actions
      if (!isPro) {
        const actionsInMsg = aiContent.match(/\[(\w+)(?::\s*([^\]]*))?\]/g);
        if (actionsInMsg) {
          const actionNames = actionsInMsg.map(a => { const m = a.match(/\[(\w+)/); return m ? m[1] : ''; });
          const hasAdminAction = actionNames.some(name => !USER_ACTIONS.has(name) && name !== 'create_free_trial');
          if (hasAdminAction) {
            const chatReply = "عذراً يا صديقي، طلبك يحتوي على إجراءات إدارية وصلاحياتك الحالية لا تسمح لي بتنفيذها على الباقة المجانية. يرجى الترقية إلى باقة PRO لتفعيل هذه المزايا! 🔒🚀";
            await message.reply(chatReply);
            await logActivity(message.guild.id, 'AI_CHAT_BLOCKED', null, message.author.username);
            history.push({ role: 'assistant', content: aiContent });
            conversationHistory.set(message.author.id, history);
            return;
          }
        } else {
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
                const finalReply = sanitizeAIReply((aiContent.replace(/\[create_free_trial:\s*[^\]]+\]/g, '').trim() ? aiContent.replace(/\[create_free_trial:\s*[^\]]+\]/g, '').trim() + '\n\n' : '') + result);
                await message.reply(finalReply);
                await logActivity(message.guild.id, 'FREE_TRIAL', null, message.author.username);
                history.push({ role: 'assistant', content: aiContent });
                conversationHistory.set(message.author.id, history);
                return;
              }
            } catch (e) { console.error('[FreeTrial Error]', e.message); }
          }
          const chatReply = sanitizeAIReply(aiContent.replace(/\[\w+(?::\s*[^\]]*)?\]/g, '').trim()) || "مرحباً! أنا هنا للدردشة والمساعدة 😊";
          // Links footer ONLY when the user explicitly asked for a link
          await message.reply(wantsOfficialLinks(message.content) ? `${chatReply}\n${DROX_LINKS_FOOTER}` : chatReply);
          await logActivity(message.guild.id, 'AI_CHAT', null, message.author.username);
          history.push({ role: 'assistant', content: aiContent });
          conversationHistory.set(message.author.id, history);
          return;
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // Agentic ReAct Loop — يمرر الرد الأول ويستمر في loop حتى الرد النهائي
      // ═══════════════════════════════════════════════════════════════════════
      const { runAgentLoop, stripToolSyntax } = require('../core/agent-loop');

      const firstActionsInMsg = aiContent.match(/\[(\w+)(?::\s*([^\]]*))?\]/g);

      // Logging
      if (firstActionsInMsg) {
        await incrementDailyCount(message.guild.id);
        for (const match of firstActionsInMsg) {
          await logActivity(message.guild.id, 'ACTION_EXECUTION', match, message.author.username);
        }
      } else {
        await logActivity(message.guild.id, 'AI_CHAT', null, message.author.username);
      }

      // Permission check on first AI response
      if (firstActionsInMsg) {
        const firstActionNames = firstActionsInMsg.map(a => { const m = a.match(/\[(\w+)/); return m ? m[1] : ''; });
        // Allow search_tools for everyone
        const nonSearchActions = firstActionNames.filter(n => n !== 'search_tools');
        if (nonSearchActions.length > 0 && !isUserAllowed(nonSearchActions.map(name => ({ action: name })), message.member)) {
          const permError = "هذا الإجراء **إداري** ويحتاج صلاحيات إدارية 🔒 — اطلبه من إدارة السيرفر، أو جرّب أي شيء ثاني أقدر أسويه لك! 😊";
          await message.reply(permError);
          history.push({ role: 'assistant', content: aiContent });
          conversationHistory.set(message.author.id, history);
          return;
        }
      }

      // Special layout cases handled by executor (no initial message needed)
      const isTicketSetup = aiContent.includes('[ticket:');
      const isDroxyDesign = aiContent.includes('[droxy_generate:');

      // Send initial status message
      const baseText      = sanitizeAIReply(stripToolSyntax(aiContent)) || '';
      const hasFirstTools = Boolean(firstActionsInMsg?.length);
      let sentMessage     = null;
      if (!isTicketSetup && !isDroxyDesign) {
        const initialContent = hasFirstTools
          ? `${baseText || 'جاري معالجة طلبك...'}\n-# <a:loading_tik:1519369614067499160> thinking...`
          : (baseText || null);
        if (initialContent) sentMessage = await message.reply(initialContent);
      }

      // ── Run the Agentic Loop ─────────────────────────────────────────────────
      message._actionResult = { files: [], embeds: [], components: [] };
      let finalContent, loopHistory, report;
      try {
        ({ finalContent, history: loopHistory, report } = await runAgentLoop({
          history,
          message,
          plan: currentPlan,
          language: serverLang,
          statusMsg: sentMessage,
          firstAIContent: aiContent,   // avoids a redundant AI API call
        }));
      } catch (err) {
        console.error('[AgentLoop Error]', err);
        const errMsg = '⚠️ صارت مشكلة مؤقتة أثناء التنفيذ. جرب مرة ثانية بعد شوي.';
        if (sentMessage) await sentMessage.edit({ content: errMsg, components: [] }).catch(() => {});
        else await message.reply(errMsg);
        history.push({ role: 'assistant', content: aiContent });
        conversationHistory.set(message.author.id, history);
        return;
      }

      // ── Save conversation history (from loop output) ─────────────────────────
      const trimmedHistory = loopHistory.slice(-20);
      conversationHistory.set(message.author.id, trimmedHistory);

      // ── Build final display text ─────────────────────────────────────────────
      const extractedActionNames = firstActionsInMsg
        ? firstActionsInMsg.map(m => { const match = m.match(/\[(\w+)/); return match ? match[1] : 'action'; })
        : [];
      const summary      = report ? buildExecutionSummary(report, extractedActionNames, firstActionsInMsg || []) : '';
      const cleanFinal   = stripToolSyntax(finalContent);
      const displayExtra = message._actionResult?.displayContent || '';
      const baseDisplay  = summary ? `${cleanFinal || ''}\n${summary}` : (cleanFinal || '');
      // Final structural pass: no mass mentions, no repeated-line walls,
      // no provider-error text — regardless of which model produced it.
      let displayBase = sanitizeAIReply(displayExtra ? `${baseDisplay}\n\n${displayExtra}` : (baseDisplay || (hasFirstTools ? '✅ تم التنفيذ بنجاح!' : '')));
      // Official links footer — ONLY when the user explicitly asked for a link
      const wantsLinks  = wantsOfficialLinks(message.content);
      const displayText = displayBase && wantsLinks ? `${displayBase}\n${DROX_LINKS_FOOTER}` : displayBase;

      // ── Music panel ──────────────────────────────────────────────────────────
      const hasMusicAction = extractedActionNames.some(a => a === 'play_music') ||
        (loopHistory || []).some(h => h.role === 'assistant' && (h.content || '').includes('[play_music:'));
      if (hasMusicAction && report?.steps?.some(s => s.status === 'success')) {
        try {
          const { buildMusicPanel } = require('../music');
          const { getQueue }        = require('../lavalink');
          const q     = getQueue(message.guild.id);
          const track = q?.current;
          if (track) {
            const panel = await buildMusicPanel(message.guild.id, message.author.id, track, false);
            if (panel) {
              if (panel.attachment) message._actionResult.files.push(panel.attachment);
              if (panel.embed)      message._actionResult.embeds.push(panel.embed);
              if (panel.components?.length) message._actionResult.components = panel.components;
            }
          }
        } catch (e) { console.error('[MusicPanel] Error:', e.message); }
      }

      // ── Send / edit final message ────────────────────────────────────────────
      const ar       = message._actionResult;
      const hasFiles = ar.files.length > 0;
      const hasV2 = ar.components && ar.components.some(c => c.type === 17 || (c.constructor && c.constructor.name === 'ContainerBuilder'));
      let   finalSentMsg;
      if (hasFiles) {
        if (sentMessage) await sentMessage.delete().catch(() => {});
        const sendOpts = { files: ar.files, components: ar.components };
        if (hasV2) {
          sendOpts.flags = MessageFlags.IsComponentsV2;
          if (displayText && displayText.trim()) {
            const container = ar.components.find(c => c.type === 17 || (c.constructor && c.constructor.name === 'ContainerBuilder'));
            if (container && typeof container.addTextDisplayComponents === 'function') {
              container.addTextDisplayComponents(new TextDisplayBuilder().setContent(displayText));
            }
          }
        } else {
          sendOpts.content = displayText;
          sendOpts.embeds = ar.embeds;
        }
        finalSentMsg = await message.reply(sendOpts).catch(() => null);
      } else {
        const editOpts = { components: ar.components };
        if (hasV2) {
          editOpts.flags = MessageFlags.IsComponentsV2;
          if (displayText && displayText.trim()) {
            const container = ar.components.find(c => c.type === 17 || (c.constructor && c.constructor.name === 'ContainerBuilder'));
            if (container && typeof container.addTextDisplayComponents === 'function') {
              container.addTextDisplayComponents(new TextDisplayBuilder().setContent(displayText));
            }
          }
        } else {
          editOpts.content = displayText || undefined;
          editOpts.embeds = ar.embeds;
        }
        if (sentMessage && (displayText || hasV2)) {
          await sentMessage.edit(editOpts).catch(() => {});
          finalSentMsg = sentMessage;
        } else if (displayText || hasV2) {
          finalSentMsg = await message.reply(editOpts);
        }
      }

      // Store panel message ref for music controls
      if (hasMusicAction && finalSentMsg) {
        try {
          const { getQueue } = require('../lavalink');
          const q = getQueue(message.guild.id);
          if (q) { q.panelMessage = finalSentMsg; q.panelUserId = message.author.id; q.panelGuildId = message.guild.id; }
        } catch {}
      }

      // Giveaway cleanup — delete bot message after successful create_giveaway
      const hasSuccessfulGiveaway = extractedActionNames.some((name, idx) =>
        name === 'create_giveaway' && report?.steps?.[idx]?.status === 'success'
      );
      if (hasSuccessfulGiveaway) {
        try { if (finalSentMsg) await finalSentMsg.delete().catch(() => {}); } catch {}
        try { await message.delete().catch(() => {}); } catch {}
      }
    } catch (e) {
      console.error('[Msg Error]', e);
    }
    };

    // ── Cloud DB Migration: apply distributed lock ────────────────────────────
    if (withLock) {
      try {
        await withLock(`msg:${message.id}`, 30000, runMessageHandler);
      } catch (e) {
        if (LockAcquireError && e instanceof LockAcquireError) {
          // Duplicate event — silently skip and emit metric
          if (incDiscordDuplicate) incDiscordDuplicate();
          return;
        }
        console.error('[Msg Lock Error]', e);
        // Fallback: run message handler even if Redis is down or OOM
        await runMessageHandler();
      }
    } else {
      await runMessageHandler();
    }
  });
};
