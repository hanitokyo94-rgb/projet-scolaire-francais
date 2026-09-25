'use strict';

/**
 * Sticker Actions — إدارة ملصقات السيرفر بواسطة الوكيل
 * ─────────────────────────────────────────────────────────
 * create_sticker : يضيف ستيكر من رابط (سيرفر آخر) أو من مرفق المستخدم (رفع من الجهاز)
 * delete_sticker : يحذف ستيكر
 * rename_sticker : يغير اسم ستيكر
 * send_sticker   : يرسل ستيكر موجود في السيرفر إلى روم
 * list_stickers  : موجود في server.actions.js
 */

const { PermissionFlagsBits } = require('discord.js');

const CDN_BASE = 'https://cdn.discordapp.com/stickers';

function isDiscordAdmin(msg) {
  return !!msg.member?.permissions?.has(PermissionFlagsBits.Administrator);
}

function requireStickerPerms(msg) {
  if (!isDiscordAdmin(msg) && !msg.member?.permissions?.has(PermissionFlagsBits.ManageGuildExpressions)) {
    throw new Error('Permission Denied: تحتاج صلاحية "إدارة التعبيرات" أو أدمن لإنشاء/حذف الملصقات');
  }
  const me = msg.guild.members.me;
  if (!me?.permissions?.has(PermissionFlagsBits.ManageGuildExpressions) && !me?.permissions?.has(PermissionFlagsBits.Administrator)) {
    throw new Error('Missing Permissions: أحتاج صلاحية "إدارة التعبيرات" لأدير الملصقات');
  }
}

/** يحوّل مدخل المستخدم (رابط / آيدي ستيكر من سيرفر آخر) إلى رابط CDN صالح */
function resolveSourceUrl(raw) {
  const val = String(raw || '').trim();
  if (!val) return null;

  // رابط مباشر (صورة أو ستيكر CDN)
  if (/^https?:\/\//i.test(val)) return val;

  // آيدي ستيكر من سيرفر آخر (18 رقم تقريباً) — نترك الرابط بدون امتداد
  // و fetchStickerAsset يجرب .png ثم .gif ثم .json (لستيكرات Lottie)
  if (/^\d{15,21}$/.test(val)) {
    return `${CDN_BASE}/${val}`;
  }

  // <a:emoji:123> أو آيدي داخل قوس — استخرج آخر رقم
  const idMatch = val.match(/\d{15,21}/);
  if (idMatch) return `${CDN_BASE}/${idMatch[0]}`;

  return null;
}

/**
 * يحاول جلب بايتات الستيكر. لو فشل .png يجرب .gif ثم .json (لوتي)
 * يرجع { buffer, filename }
 */
async function fetchStickerAsset(url) {
  const candidates = [];
  const stickerIdMatch = url.match(/cdn\.discordapp\.com\/stickers\/(\d{15,21})/);
  if (stickerIdMatch && !/\.\w{3,4}(\?|$)/.test(url)) {
    const id = stickerIdMatch[1];
    candidates.push(`${CDN_BASE}/${id}.png`, `${CDN_BASE}/${id}.gif`, `${CDN_BASE}/${id}.json`);
  } else {
    candidates.push(url);
  }

  let lastErr = null;
  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate);
      if (!res.ok) { lastErr = new Error(`HTTP ${res.status} لـ ${candidate}`); continue; }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (!buffer.length) { lastErr = new Error('ملف فارغ'); continue; }
      let filename = 'sticker.png';
      try {
        const pathname = new URL(candidate).pathname;
        filename = pathname.split('/').pop() || 'sticker.png';
      } catch { /* keep default */ }
      return { buffer, filename };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('تعذر جلب ملف الملصق');
}

/** يجد ستيكر بالاسم أو الآيدي */
function findSticker(msg, key) {
  const stickers = msg.guild.stickers.cache;
  if (!key) return null;
  const byId = stickers.get(String(key));
  if (byId) return byId;
  const lower = String(key).toLowerCase();
  return stickers.find(s => s.name.toLowerCase() === lower)
    || stickers.find(s => s.name.toLowerCase().includes(lower));
}

/** يحدد مصدر الصورة: بارامتر url أو مرفق الرسالة (رفع من الجهاز) أو مرفق رسالة محددة بـ messageId */
async function resolveUploadSource(msg, p) {
  // 1) رابط صريح
  const explicit = resolveSourceUrl(p.url || p.image || p.attachment || p.link);
  if (explicit) return { buffer: null, url: explicit, fromMessage: null };

  // 2) مرفقات الرسالة الحالية (المستخدم رفع صورة من جهازه)
  const mine = [...(msg.attachments?.values() || [])].filter(a => a.contentType?.startsWith('image/') || a.contentType?.startsWith('application/json') || /\.(png|apng|gif|json|webp|jpeg|jpg)$/i.test(a.name || a.url));
  if (mine.length) {
    const att = mine[Math.max(0, (parseInt(p.attachmentIndex, 10) || 1) - 1)];
    return { buffer: null, url: att.url, fromMessage: 'current' };
  }

  // 3) مرفقات رسالة مرجعية (رد على رسالة فيها صورة)
  if (msg.reference?.messageId || p.messageId) {
    const refId = p.messageId || msg.reference.messageId;
    const ref = await msg.channel.messages.fetch(refId).catch(() => null);
    const refAtt = ref?.attachments?.find(a => a.contentType?.startsWith('image/') || a.contentType?.startsWith('application/json'));
    if (refAtt) return { buffer: null, url: refAtt.url, fromMessage: refId };
  }

  return null;
}

module.exports = {
  create_sticker: async (msg, p) => {
    requireStickerPerms(msg);

    const name = String(p.name || '').trim() || 'Sticker';
    if (name.length < 2 || name.length > 30) {
      throw new Error('اسم الملصق يجب أن يكون بين حرفين و30 حرف');
    }
    const description = String(p.description || 'Sticker by Flyt').trim().slice(0, 100) || 'Sticker by Flyt';

    const source = await resolveUploadSource(msg, p);
    if (!source || !source.url) {
      throw new Error('ما لقيت صورة: أرفق صورة مع رسالتك (png/gif/apng) أو أعطني رابط الملصق أو آيديه من سيرفر آخر');
    }

    const { buffer, filename } = await fetchStickerAsset(source.url);
    const asset = buffer
      ? { file: { attachment: buffer, name: filename }, }
      : { file: { attachment: source.url } };

    const sticker = await msg.guild.stickers.create({
      file: asset.file,
      name,
      description,
      tags: String(p.tags || name).slice(0, 200),
      reason: `تم الإنشاء بواسطة Flyt بطلب ${msg.author.tag}`,
    });

    return `✅ تم إضافة الملصق **${sticker.name}** للسيرفر (\`${sticker.id}\`)`;
  },

  delete_sticker: async (msg, p) => {
    requireStickerPerms(msg);
    const sticker = findSticker(msg, p.sticker || p.name || p.stickerId);
    if (!sticker) throw new Error('الملصق غير موجود');
    const name = sticker.name;
    await sticker.delete(`تم الحذف بواسطة Flyt بطلب ${msg.author.tag}`);
    return `🗑️ تم حذف الملصق \`${name}\``;
  },

  rename_sticker: async (msg, p) => {
    requireStickerPerms(msg);
    const sticker = findSticker(msg, p.sticker || p.name || p.stickerId);
    if (!sticker) throw new Error('الملصق غير موجود');
    const newName = String(p.newName || p.new).trim();
    if (!newName) throw new Error('حدد الاسم الجديد newName=...');
    await sticker.setName(newName, `تم التعديل بواسطة Flyt بطلب ${msg.author.tag}`);
    return `✏️ تم تغيير اسم الملصق إلى \`${newName}\``;
  },

  send_sticker: async (msg, p) => {
    const { resolveChannel } = require('../utils/helpers');
    const sticker = findSticker(msg, p.sticker || p.name || p.stickerId);
    if (!sticker) throw new Error('الملصق غير موجود في هذا السيرفر (البوت لا يستطيع إرسال ملصق سيرفر آخر بدون إضافته أولاً — استخدم create_sticker)');

    const channel = resolveChannel(msg, p.channel || p.channelId);
    await channel.send({ stickers: [sticker] });
    return `✨ تم إرسال الملصق **${sticker.name}** في **${channel.name}**`;
  },

  _internals: { resolveSourceUrl, fetchStickerAsset, findSticker, resolveUploadSource },
};
