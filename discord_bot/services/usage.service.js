const { getRepos } = require('./db');

const ACTION_LABELS_AR = {
  play_music: 'تشغيل الموسيقى', stop_music: 'إيقاف الموسيقى', skip_music: 'تخطي الأغنية',
  pause_music: 'إيقاف الموسيقى مؤقتاً', resume_music: 'استئناف الموسيقى',
  show_queue: 'عرض قائمة التشغيل', set_volume: 'ضبط مستوى الصوت',
  toggle_loop: 'تفعيل/إيقاف التكرار', join_voice: 'الدخول للقناة الصوتية',
  leave_voice: 'مغادرة القناة الصوتية', generate_image: 'توليد صورة',
  droxy_generate: 'توليد تصميم', show_rank: 'عرض الرانك',
  show_top_level: 'عرض قائمة أعلى المستويات', get_member_info: 'عرض معلومات عضو',
  show_invite_stats: 'عرض احصائيات الانفايت', show_staff_points: 'عرض نقاط الإدارة',
  create_poll: 'إنشاء استطلاع', create_role: 'إنشاء رتبة', delete_role: 'حذف رتبة',
  assign_role: 'إسناد رتبة لعضو', remove_role: 'إزالة رتبة من عضو',
  kick_member: 'طرد عضو', ban_member: 'حظر عضو', unban_member: 'رفع الحظر عن عضو',
  timeout_member: 'توقيف مؤقت لعضو', create_channel: 'إنشاء قناة',
  delete_channel: 'حذف قناة', edit_channel: 'تعديل قناة', create_category: 'إنشاء فئة',
  delete_category: 'حذف فئة', lock_channel: 'قفل قناة', unlock_channel: 'فتح قناة',
  send_message: 'إرسال رسالة', edit_message: 'تعديل رسالة', delete_message: 'حذف رسالة',
  clear_messages: 'مسح رسائل', pin_message: 'تثبيت رسالة', unpin_message: 'إلغاء تثبيت رسالة',
  send_embed: 'إرسال إيمبيد', add_reaction: 'إضافة تفاعل',
  move_member: 'نقل عضو لقناة صوتية', set_slowmode: 'ضبط الوضع البطيء',
  create_webhook: 'إنشاء ويب هوك', remind_me: 'ضبط تذكير',
  create_free_trial: 'تفعيل فترة تجريبية مجانية', get_server_info: 'عرض معلومات السيرفر',
};

function cleanAIResponse(text) {
  if (!text) return text;
  return text.replace(/-#\s*Powered by\s*:\s*https:\/\/discord\.gg\/xTHyvJbFn3/gi, '').trim();
}

function loadJSON(filePath, fallback = {}) {
  try {
    const fs = require('fs');
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch { return fallback; }
}

function saveJSON(filePath, data) {
  try {
    const fs = require('fs');
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

function getNextMidnightMs() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
}

function formatTimeRemaining(ms) {
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  return `${hours} ساعة و${minutes} دقيقة`;
}

async function getDailyLimitStatus(guildId, plan = 'free') {
  const repos = getRepos();
  const overviewData = await repos.serverMemoryRepo.get(guildId, 'overviewserver') || {};
  const today = new Date().toISOString().split('T')[0];
  const { PRO_DAILY_LIMIT, FREE_DAILY_LIMIT } = require('../config');
  const limit = plan === 'free' ? FREE_DAILY_LIMIT : (plan === 'MAX' ? Infinity : PRO_DAILY_LIMIT);
  const limitData = overviewData.daily_limit || { date: today, count: 0 };
  if (limitData.date !== today) {
    limitData.count = 0;
    limitData.date = today;
  }
  const remaining = Math.max(0, limit - limitData.count);
  return {
    count: limitData.count, limit, remaining,
    isReached: limitData.count >= limit,
    msUntilReset: getNextMidnightMs(),
  };
}

async function incrementDailyCount(guildId) {
  const repos = getRepos();
  const overviewData = await repos.serverMemoryRepo.get(guildId, 'overviewserver') || {};
  const today = new Date().toISOString().split('T')[0];
  const { PRO_DAILY_LIMIT } = require('../config');
  if (!overviewData.daily_limit || overviewData.daily_limit.date !== today) {
    overviewData.daily_limit = { date: today, count: 0, limit: PRO_DAILY_LIMIT };
  }
  overviewData.daily_limit.count++;
  await repos.serverMemoryRepo.save(guildId, 'overviewserver', overviewData);
}

async function trackUsage(guildId, userId, type = 'agent_use') {
  const repos = getRepos();
  const flytData = await repos.serverMemoryRepo.get(guildId, 'flyt') || { actionsCount: 0, stats: { daily: {}, totalActions: 0 }, details: [] };
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  if (!flytData.details) flytData.details = [];
  if (!flytData.stats) flytData.stats = { daily: {}, totalActions: 0 };
  if (!flytData.stats.daily) flytData.stats.daily = {};
  if (typeof flytData.actionsCount !== 'number') flytData.actionsCount = 0;
  flytData.actionsCount++;
  flytData.stats.totalActions = (flytData.stats.totalActions || 0) + 1;
  flytData.stats.daily[dateStr] = (flytData.stats.daily[dateStr] || 0) + 1;
  flytData.details.unshift({ timestamp: Date.now(), userId, type });
  if (flytData.details.length > 100) flytData.details.pop();
  await repos.serverMemoryRepo.save(guildId, 'flyt', flytData);

  const overviewData = await repos.serverMemoryRepo.get(guildId, 'overviewserver') || { stats: { joins: 0, leaves: 0, agent_uses: 0 }, daily_stats: [], recent_activity: [] };
  if (!overviewData.stats) overviewData.stats = { joins: 0, leaves: 0, agent_uses: 0 };
  if (!overviewData.daily_stats) overviewData.daily_stats = [];
  if (!overviewData.recent_activity) overviewData.recent_activity = [];
  if (type === 'agent_use') overviewData.stats.agent_uses++;
  if (type === 'join') overviewData.stats.joins++;
  if (type === 'leave') overviewData.stats.leaves++;
  let daily = overviewData.daily_stats.find(d => d.date === dateStr);
  if (!daily) {
    daily = { date: dateStr, joins: 0, leaves: 0, agent_uses: 0 };
    overviewData.daily_stats.push(daily);
  }
  if (type === 'agent_use') daily.agent_uses++;
  if (type === 'join') daily.joins++;
  if (type === 'leave') daily.leaves++;
  if (overviewData.daily_stats.length > 30) overviewData.daily_stats.shift();
  await repos.serverMemoryRepo.save(guildId, 'overviewserver', overviewData);

  try {
    await repos.usageRepo.save(guildId, {
      userId,
      type: type === 'agent_use' ? 'ai_call' : type,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('[UsageService] failed to save usage event:', err.message);
  }

  return flytData;
}

async function logActivity(guildId, type, rawDetail, username = '') {
  const repos = getRepos();
  const overviewData = await repos.serverMemoryRepo.get(guildId, 'overviewserver') || { recent_activity: [] };
  if (!overviewData.recent_activity) overviewData.recent_activity = [];
  let actionLabel = '';
  let detail = '';
  if (type === 'ACTION_EXECUTION') {
    const actionMatch = (rawDetail || '').match(/\[(\w+):/);
    const actionName = actionMatch ? actionMatch[1] : 'unknown';
    const labelAr = ACTION_LABELS_AR[actionName] || actionName;
    actionLabel = `اجراء ${labelAr}`;
    detail = `كان طلب ${labelAr}`;
    if (username) detail += ` للمستخدم ${username}`;
  } else if (type === 'AI_CHAT') {
    actionLabel = 'دردشة مع الذكاء الاصطناعي';
    detail = username ? `تحدث ${username} مع الذكاء الاصطناعي` : (rawDetail || '');
  } else if (type === 'FREE_TRIAL') {
    actionLabel = 'طلب فترة تجريبية';
    detail = username ? `طلب ${username} فترة تجريبية مجانية` : (rawDetail || '');
  } else if (type === 'MEMBER_JOIN') {
    actionLabel = 'دخول عضو';
    detail = username ? `دخل ${username} إلى السيرفر` : (rawDetail || '');
  } else if (type === 'MEMBER_LEAVE') {
    actionLabel = 'خروج عضو';
    detail = username ? `غادر ${username} السيرفر` : (rawDetail || '');
  } else {
    actionLabel = type;
    detail = rawDetail || '';
  }
  overviewData.recent_activity.unshift({ action: actionLabel, detail, timestamp: Date.now() });
  if (overviewData.recent_activity.length > 50) overviewData.recent_activity.pop();
  await repos.serverMemoryRepo.save(guildId, 'overviewserver', overviewData);
}

module.exports = {
  cleanAIResponse, loadJSON, saveJSON,
  getDailyLimitStatus, incrementDailyCount,
  trackUsage, logActivity,
  getNextMidnightMs, formatTimeRemaining,
  ACTION_LABELS_AR,
};
