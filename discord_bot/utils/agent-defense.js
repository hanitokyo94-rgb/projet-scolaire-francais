'use strict';

/**
 * Agent Defense — كتم داخلي من التحدث مع الوكيل
 * ──────────────────────────────────────────────────────────────────────────
 * عندما يهين عضو الوكيل أو يقلل من احترامه، الوكيل يقدر "يكتمه" من نظام
 * التواصل معه فقط (ليس ميوت ديسكورد) — تُتجاهل رسائله لفترة من دقيقة
 * إلى ساعتين كحد أقصى.
 *
 * - صاحب السيرفر (guild owner) محصّن نهائياً: لا يُكتم أبداً ويقدر يتكلم
 *   زي ما بدو، ووحده يقدر يأمر الوكيل بالعفو عن عضو ([agent_unmute]).
 * - الكتم يُخزّن على القرص (data/agent-defense.json) حتى يبقى بعد الريستارت.
 */

const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'agent-defense.json');

// guildId -> Map<userId, { until: number, reason: string, notified: boolean }>
const mutes = new Map();

const MIN_MS = 60 * 1000;          // دقيقة واحدة
const MAX_MS = 2 * 60 * 60 * 1000; // ساعتان

let saveTimer = null;
function persist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const flat = {};
      for (const [gid, users] of mutes) {
        const obj = {};
        for (const [uid, entry] of users) obj[uid] = entry;
        flat[gid] = obj;
      }
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(flat, null, 2), 'utf8');
    } catch { /* best effort */ }
  }, 500);
  if (saveTimer.unref) saveTimer.unref();
}

// Load persisted mutes on boot
try {
  if (fs.existsSync(DATA_FILE)) {
    const flat = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    for (const [gid, users] of Object.entries(flat || {})) {
      const map = new Map();
      for (const [uid, entry] of Object.entries(users || {})) {
        if (entry && typeof entry.until === 'number' && entry.until > Date.now()) {
          map.set(uid, { ...entry, notified: !!entry.notified });
        }
      }
      if (map.size) mutes.set(gid, map);
    }
  }
} catch { /* corrupt file — start clean */ }

// Periodic sweep of expired mutes (10 min, unref'd)
const sweep = setInterval(() => {
  const now = Date.now();
  for (const [gid, users] of mutes) {
    for (const [uid, entry] of users) {
      if (entry.until <= now) users.delete(uid);
    }
    if (!users.size) mutes.delete(gid);
  }
}, 10 * 60 * 1000);
if (sweep.unref) sweep.unref();

/** تحويل نص المدة (30s / 10m / 1h / 90) إلى ميلي ثانية مع تقييد 1دقيقة–2ساعة */
function parseDurationMs(raw, fallbackMs = 10 * 60 * 1000) {
  let ms = fallbackMs;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    ms = raw * 1000; // seconds
  } else if (typeof raw === 'string') {
    const m = raw.trim().match(/^(\d+(?:\.\d+)?)\s*(s|sec|secs|m|min|mins|h|hr|hrs)?$/i);
    if (m) {
      const n = parseFloat(m[1]);
      const unit = (m[2] || 'm').toLowerCase();
      if (unit.startsWith('s')) ms = n * 1000;
      else if (unit.startsWith('h')) ms = n * 60 * 60 * 1000;
      else ms = n * 60 * 1000;
    }
  }
  return Math.min(MAX_MS, Math.max(MIN_MS, ms));
}

/**
 * كتم عضو من التحدث مع الوكيل. يفشل إذا كان الهدف صاحب السيرفر.
 * @returns {{ ok: boolean, until?: number, minutes?: number, reason?: string }}
 */
function applyMute(guildId, userId, durationMs, reason = '') {
  let ms = parseDurationMs(durationMs);
  const until = Date.now() + ms;
  const minutes = Math.round(ms / 60000);
  if (!mutes.has(guildId)) mutes.set(guildId, new Map());
  mutes.get(guildId).set(userId, { until, reason: String(reason || '').slice(0, 200), notified: false });
  persist();
  return { ok: true, until, minutes, reason };
}

/** إزالة الكتم (العفو عن العضو) — يُنادى فقط بأمر صاحب السيرفر */
function removeMute(guildId, userId) {
  const users = mutes.get(guildId);
  if (!users || !users.has(userId)) return false;
  users.delete(userId);
  if (!users.size) mutes.delete(guildId);
  persist();
  return true;
}

/** معلومات الكتم الحالي (أو null إذا انتهى/غير مكتوم) */
function getMute(guildId, userId) {
  const users = mutes.get(guildId);
  if (!users) return null;
  const entry = users.get(userId);
  if (!entry) return null;
  if (entry.until <= Date.now()) {
    users.delete(userId);
    if (!users.size) mutes.delete(guildId);
    persist();
    return null;
  }
  return entry;
}

function isMuted(guildId, userId) {
  return !!getMute(guildId, userId);
}

function markNotified(guildId, userId) {
  const entry = getMute(guildId, userId);
  if (entry) {
    entry.notified = true;
    persist();
  }
}

/** تنسيق الوقت المتبقي بشكل مقروء */
function formatRemaining(entry) {
  const msLeft = Math.max(0, entry.until - Date.now());
  const mins = Math.ceil(msLeft / 60000);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h} ساعة و ${m} دقيقة` : `${h} ساعة`;
  }
  return `${mins} دقيقة`;
}

module.exports = {
  applyMute,
  removeMute,
  getMute,
  isMuted,
  markNotified,
  formatRemaining,
  parseDurationMs,
  MIN_MS,
  MAX_MS,
};
