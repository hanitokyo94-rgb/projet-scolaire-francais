'use strict';

/**
 * Rollback Actions — نسخ احتياطية واسترجاع من داخل ديسكورد (للأدمن فقط)
 * ────────────────────────────────────────────────────────────────────────
 * نفس مخزن لوحة التحكم /rollback (pg json-document: rollback_backups → guild:<id>)
 * فأي نسخة يسويها الوكيل تظهر في اللوحة، ونسخ اللوحة يسترجعها الوكيل والعكس.
 *
 * create_backup  : نسخة جديدة (رتب + رومات + إيموجيز) — الحد 3 نسخ مثل اللوحة
 * list_backups   : عرض النسخ الموجودة
 * update_backup  : تحديث نسخة حالية ببيانات السيرفر الحالية (بدون استهلاك خانة)
 * restore_backup : استرجاع (افتراضياً يسترجع النواقص فقط بدون حذف شيء)
 * delete_backup  : حذف نسخة
 */

const { PermissionFlagsBits } = require('discord.js');

const DISCORD_API = 'https://discord.com/api/v10';
const MAX_BACKUPS = 3;

function botHeaders(contentType) {
  const h = { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` };
  if (contentType) h['Content-Type'] = 'application/json';
  return h;
}

function isDiscordAdmin(msg) {
  return !!msg.member?.permissions?.has(PermissionFlagsBits.Administrator)
    || msg.author.id === msg.guild?.ownerId;
}

function requireAdmin(msg) {
  if (!isDiscordAdmin(msg)) {
    throw new Error('Permission Denied: نظام النسخ الاحتياطي والاسترجاع متاح للأدمن فقط');
  }
}

async function getStore() {
  const { getRepos } = require('../services/db');
  const repos = getRepos();
  const load = async (guildId) =>
    repos.jsonDocumentRepo.getOrDefault('rollback_backups', `guild:${guildId}`, []);
  const save = async (guildId, backups) =>
    repos.jsonDocumentRepo.save('rollback_backups', `guild:${guildId}`, backups);
  return { load, save };
}

/** لقطة بـ REST API بنفس شكل بيانات لوحة التحكم حرفياً */
async function snapshotGuild(guildId) {
  const [rolesRes, channelsRes, guildRes] = await Promise.all([
    fetch(`${DISCORD_API}/guilds/${guildId}/roles`, { headers: botHeaders() }),
    fetch(`${DISCORD_API}/guilds/${guildId}/channels`, { headers: botHeaders() }),
    fetch(`${DISCORD_API}/guilds/${guildId}`, { headers: botHeaders() }),
  ]);
  if (!rolesRes.ok || !channelsRes.ok) {
    throw new Error(`فشل جلب بيانات السيرفر من ديسكورد (roles:${rolesRes.status}, channels:${channelsRes.status})`);
  }
  const roles = await rolesRes.json();
  const channels = await channelsRes.json();
  const guild = guildRes.ok ? await guildRes.json() : {};
  return { roles, channels, emojis: guild.emojis || [] };
}

async function loadBackupsOrThrow(guildId) {
  const { load } = await getStore();
  const backups = await load(guildId);
  if (!backups.length) throw new Error('ما في أي نسخة احتياطية لهذا السيرفر — سوّ نسخة أولاً بـ create_backup');
  return backups;
}

function pickBackup(backups, ts) {
  if (!ts) return backups[backups.length - 1];
  const found = backups.find(b => b.timestamp === ts || String(b.timestamp).startsWith(String(ts)));
  if (!found) throw new Error('النسخة المطلوبة غير موجودة — استخدم list_backups لعرض النسخ');
  return found;
}

module.exports = {
  create_backup: async (msg, p) => {
    requireAdmin(msg);
    const { load, save } = await getStore();
    const backups = await load(msg.guild.id);

    if (backups.length >= MAX_BACKUPS) {
      return `⚠️ وصلت الحد الأقصى (${MAX_BACKUPS} نسخ). احذف نسخة قديمة بـ delete_backup أو حدّث نسخة حالية بـ update_backup بدل إنشاء نسخة جديدة.`;
    }

    const data = await snapshotGuild(msg.guild.id);
    const backup = { timestamp: new Date().toISOString(), data };
    backups.push(backup);
    await save(msg.guild.id, backups);

    return [
      `💾 تم إنشاء النسخة الاحتياطية رقم **${backups.length}/${MAX_BACKUPS}**`,
      `-# الوقت: ${backup.timestamp} — الرتب: ${data.roles.length} — الرومات: ${data.channels.length} — الإيموجيز: ${data.emojis.length}`,
    ].join('\n');
  },

  list_backups: async (msg, p) => {
    requireAdmin(msg);
    const { load } = await getStore();
    const backups = await load(msg.guild.id);
    if (!backups.length) return 'ما في نسخ احتياطية محفوظة. سوّ نسخة جديدة بـ create_backup';

    const lines = backups.map((b, i) => {
      const d = b.data || {};
      return `• **${i + 1}**) \`${b.timestamp}\`${b.imported ? ' (مستوردة)' : ''} — رتب: ${d.roles?.length ?? 0} — رومات: ${d.channels?.length ?? 0}`;
    });
    return [`💾 النسخ الاحتياطية (${backups.length}/${MAX_BACKUPS}):`, ...lines].join('\n');
  },

  update_backup: async (msg, p) => {
    requireAdmin(msg);
    const { load, save } = await getStore();
    const backups = await loadBackupsOrThrow(msg.guild.id);

    // بدون timestamp → حدّث الأحدث
    const target = p.timestamp ? pickBackup(backups, p.timestamp) : backups[backups.length - 1];
    const data = await snapshotGuild(msg.guild.id);
    const idx = backups.indexOf(target);
    backups[idx] = { ...target, data, timestamp: target.timestamp, updatedAt: new Date().toISOString() };
    await save(msg.guild.id, backups);

    return [
      `🔄 تم تحديث النسخة رقم **${idx + 1}** (\`${target.timestamp}\`) ببيانات السيرفر الحالية`,
      `-# الرتب: ${data.roles.length} — الرومات: ${data.channels.length} — الإيموجيز: ${data.emojis.length}`,
    ].join('\n');
  },

  restore_backup: async (msg, p) => {
    requireAdmin(msg);
    const backups = await loadBackupsOrThrow(msg.guild.id);
    const backup = pickBackup(backups, p.timestamp);
    const data = backup.data || {};

    const opts = {
      roles: String(p.roles ?? 'true') !== 'false',
      categories: String(p.categories ?? 'true') !== 'false',
      channels: String(p.channels ?? 'true') !== 'false',
      deleteAll: String(p.deleteAll ?? 'false') === 'true',
    };

    // الحذف الشامل (مسح السيرفر قبل الاسترجاع) — مالك السيرفر أو أدمن صريح فقط
    if (opts.deleteAll) {
      const isOwner = msg.author.id === msg.guild.ownerId;
      const realAdmin = !!msg.member?.permissions?.has(PermissionFlagsBits.Administrator);
      if (!isOwner && !realAdmin) {
        throw new Error('deleteAll متاح لمالك السيرفر أو الأدمن فقط');
      }
    }

    const headers = botHeaders(true);
    let created = { roles: 0, categories: 0, channels: 0 };
    let deleted = { channels: 0, roles: 0 };

    if (opts.deleteAll) {
      const currentChannelsRes = await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/channels`, { headers });
      if (currentChannelsRes.ok) {
        for (const ch of await currentChannelsRes.json()) {
          await fetch(`${DISCORD_API}/channels/${ch.id}`, { method: 'DELETE', headers }).catch(() => {});
          deleted.channels++;
        }
      }
      const currentRolesRes = await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/roles`, { headers });
      if (currentRolesRes.ok) {
        for (const role of await currentRolesRes.json()) {
          if (role.name === '@everyone' || role.managed) continue;
          await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/roles/${role.id}`, { method: 'DELETE', headers }).catch(() => {});
          deleted.roles++;
        }
      }
    }

    // الرتب الناقصة
    if (opts.roles && Array.isArray(data.roles)) {
      const currentRolesRes = await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/roles`, { headers });
      const currentRoles = currentRolesRes.ok ? await currentRolesRes.json() : [];
      for (const roleData of data.roles) {
        if (roleData.name === '@everyone') continue;
        const exists = currentRoles.find(r => r.name === roleData.name);
        if (!exists) {
          const res = await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/roles`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              name: roleData.name,
              color: roleData.color,
              hoist: roleData.hoist,
              permissions: roleData.permissions,
              mentionable: roleData.mentionable,
            }),
          }).catch(() => null);
          if (res && res.ok) created.roles++;
        }
      }
    }

    // التصنيفات والرومات الناقصة
    if ((opts.categories || opts.channels) && Array.isArray(data.channels)) {
      const currentChannelsRes = await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/channels`, { headers });
      const currentChannels = currentChannelsRes.ok ? await currentChannelsRes.json() : [];
      const categoryMap = new Map();

      if (opts.categories) {
        for (const cat of data.channels.filter(c => c.type === 4)) {
          const exists = currentChannels.find(c => c.name === cat.name && c.type === 4);
          if (!exists) {
            const res = await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/channels`, {
              method: 'POST',
              headers,
              body: JSON.stringify({ name: cat.name, type: 4 }),
            }).catch(() => null);
            if (res && res.ok) {
              const newCat = await res.json();
              categoryMap.set(cat.id, newCat.id);
              created.categories++;
            }
          } else {
            categoryMap.set(cat.id, exists.id);
          }
        }
      }

      if (opts.channels) {
        for (const chan of data.channels.filter(c => c.type !== 4)) {
          const exists = currentChannels.find(c => c.name === chan.name && c.type === chan.type);
          if (!exists) {
            const res = await fetch(`${DISCORD_API}/guilds/${msg.guild.id}/channels`, {
              method: 'POST',
              headers,
              body: JSON.stringify({
                name: chan.name,
                type: chan.type,
                parent_id: categoryMap.get(chan.parent_id) || null,
                topic: chan.topic,
                nsfw: chan.nsfw,
              }),
            }).catch(() => null);
            if (res && res.ok) created.channels++;
          }
        }
      }
    }

    const parts = [];
    if (opts.deleteAll) parts.push(`حذف: ${deleted.channels} روم + ${deleted.roles} رتبة`);
    if (opts.roles) parts.push(`رتب مسترجعة: ${created.roles}`);
    if (opts.categories) parts.push(`تصنيفات مسترجعة: ${created.categories}`);
    if (opts.channels) parts.push(`رومات مسترجعة: ${created.channels}`);

    return [
      `♻️ اكتمل الاسترجاع من النسخة \`${backup.timestamp}\`${opts.deleteAll ? ' (وضع الحذف الشامل)' : ' — استرجعنا النواقص فقط بدون حذف شيء'}:`,
      `-# ${parts.join(' — ')}`,
    ].join('\n');
  },

  delete_backup: async (msg, p) => {
    requireAdmin(msg);
    const { load, save } = await getStore();
    const backups = await loadBackupsOrThrow(msg.guild.id);
    const target = pickBackup(backups, p.timestamp);
    const idx = backups.indexOf(target);
    const remaining = backups.filter(b => b !== target);
    await save(msg.guild.id, remaining);
    return `🗑️ تم حذف النسخة رقم **${idx + 1}** (\`${target.timestamp}\`) — المتبقي: ${remaining.length}/${MAX_BACKUPS}`;
  },
};
