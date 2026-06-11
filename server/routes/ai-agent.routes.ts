import type { Express, Request, Response } from "express";
import { getEnv } from "../../shared/config/env.js";
import { getDiscordToken, getSessionUser } from "../lib/auth.js";
import { repos } from "../../shared/repos/registry.js";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

const DISCORD_API_URL = "https://discord.com/api/v10";
const BASE_PATH = process.cwd();

interface ToolResponse {
  success: boolean;
  data?: any;
  error?: string;
}

function jsonFile(guildId: string, relPath: string, data?: any): ToolResponse {
  const fullPath = join(BASE_PATH, relPath);
  if (data !== undefined) {
    let all: Record<string, any> = {};
    if (existsSync(fullPath)) {
      try { all = JSON.parse(readFileSync(fullPath, "utf-8")); } catch {}
    }
    all[guildId] = data;
    writeFileSync(fullPath, JSON.stringify(all, null, 2));
    return { success: true, data };
  }
  if (!existsSync(fullPath)) return { success: true, data: null };
  try {
    const all = JSON.parse(readFileSync(fullPath, "utf-8"));
    return { success: true, data: all[guildId] || null };
  } catch { return { success: true, data: null }; }
}

function jsonFileGlobal(relPath: string, data?: any): ToolResponse {
  const fullPath = join(BASE_PATH, relPath);
  if (data !== undefined) {
    writeFileSync(fullPath, JSON.stringify(data, null, 2));
    return { success: true, data };
  }
  if (!existsSync(fullPath)) return { success: true, data: null };
  try { return { success: true, data: JSON.parse(readFileSync(fullPath, "utf-8")) }; }
  catch { return { success: true, data: null }; }
}

function getNotificationsFiles(guildId: string) {
  const dir = join(BASE_PATH, "discord_bot");
  const platforms = ["youtube", "twitch", "tiktok", "kick"];
  const result: Record<string, any> = {};
  for (const plat of platforms) {
    const f = join(dir, `notifications_${guildId}_${plat}.json`);
    if (existsSync(f)) {
      try { result[plat] = JSON.parse(readFileSync(f, "utf-8")); }
      catch { result[plat] = []; }
    } else { result[plat] = []; }
  }
  return result;
}

async function saveNotificationsPlatform(guildId: string, platform: string, data: any): Promise<ToolResponse> {
  try {
    const existing = await repos.streamingSubscriptionRepo.getByGuildId(guildId) as Array<Record<string, unknown>>;
    const platformExisting = existing.filter((s) => s.platform === platform);
    for (const item of platformExisting) {
      if (item.id) await repos.streamingSubscriptionRepo.remove(item.id as string);
    }
    const list = Array.isArray(data) ? data : [];
    for (const item of list) {
      const id = item.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await repos.streamingSubscriptionRepo.save({
        ...item,
        id,
        guildId,
        platform,
      });
    }
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ── Rich reply renderer ──
let _cachedChannels: { id: string; name: string; type: number }[] = [];
let _cachedRoles: { id: string; name: string; color: number }[] = [];
let _cachedEmojis: { id: string; name: string; animated: boolean }[] = [];

function renderReply(reply: string): string {
  let text = reply;
  // Convert Discord mention syntax → readable names (web chat)
  for (const ch of _cachedChannels) {
    text = text.replaceAll(`<#${ch.id}>`, `#${ch.name}`);
    text = text.replaceAll(`#${ch.id}`, `#${ch.name}`);
    text = text.replaceAll(`قناة ${ch.id}`, `#${ch.name}`);
    text = text.replaceAll(`channel ${ch.id}`, `#${ch.name}`);
  }
  for (const r of _cachedRoles) {
    text = text.replaceAll(`<@&${r.id}>`, `@${r.name}`);
    text = text.replaceAll(`@${r.id}`, `@${r.name}`);
    text = text.replaceAll(`&${r.id}`, `@${r.name}`);
    text = text.replaceAll(`رتبة ${r.id}`, `@${r.name}`);
    text = text.replaceAll(`role ${r.id}`, `@${r.name}`);
  }
  for (const e of _cachedEmojis) {
    const fmt = `:${e.name}:`;
    text = text.replaceAll(`<:${e.name}:${e.id}>`, fmt);
    text = text.replaceAll(`<a:${e.name}:${e.id}>`, fmt);
    text = text.replaceAll(`emoji ${e.id}`, fmt);
    text = text.replaceAll(`ايموجي ${e.id}`, fmt);
    text = text.replaceAll(`e:${e.id}`, fmt);
  }
  return text;
}

const ALL_TOOLS: Record<string, (...args: any[]) => ToolResponse | Promise<ToolResponse>> = {
  // ── Discord API ──
  get_guilds: async (discordToken: string) => {
    const res = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${discordToken}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch guilds" };
    const guilds = await res.json();
    const ADMIN = BigInt(0x8);
    const filtered = guilds.filter((g: any) => g.owner || (BigInt(g.permissions) & ADMIN) === ADMIN);
    return { success: true, data: filtered.map((g: any) => ({ id: g.id, name: g.name, icon: g.icon, owner: g.owner })) };
  },

  get_channels: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch channels" };
    const channels = await res.json();
    return { success: true, data: channels.map((c: any) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parent_id })) };
  },

  get_roles: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch roles" };
    const roles = await res.json();
    return { success: true, data: roles.map((r: any) => ({ id: r.id, name: r.name, color: r.color, position: r.position })) };
  },

  get_emojis: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/emojis`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch emojis" };
    const emojis = await res.json();
    return { success: true, data: emojis.map((e: any) => ({ id: e.id, name: e.name, animated: e.animated })) };
  },

  get_members: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch members" };
    const members = await res.json();
    return { success: true, data: members.map((m: any) => ({ id: m.user.id, name: m.user.username, roles: m.roles })) };
  },

  // ── Read ──
  get_settings: async (_d: string, g: string) => ({ success: true, data: await repos.guildSettingsRepo.getByGuildId(g) }),
  get_welcome: async (_d: string, g: string) => ({ success: true, data: await repos.welcomeRepo.getByGuildId(g) }),
  get_tickets: async (_d: string, g: string) => {
    try {
      const guildTickets = await repos.ticketRepo.getByGuildId(g);
      const configs = Object.values(guildTickets).map((t: any) => ({ ...t }));
      return { success: true, data: { configs, _meta: { activeTickets: {}, staffPoints: {}, lastClosedTickets: [] } } };
    } catch { return { success: true, data: null }; }
  },
  get_levels: async (_d: string, g: string) => {
    const settings = await repos.guildSettingsRepo.getByGuildId(g) as Record<string, any> | null;
    return { success: true, data: settings?.levelSetup ?? null };
  },
  get_autorole: async (_d: string, g: string) => ({ success: true, data: await repos.autoroleRepo.getByGuildId(g) }),
  get_protection: async (_d: string, g: string) => ({ success: true, data: await repos.protectionRepo.getByGuildId(g) }),
  get_botprofile: (_d: string, g: string) => jsonFile(g, "discord_bot/botprofile.json"),
  get_characterai: async (_d: string, g: string) => ({ success: true, data: await repos.characterPersonaRepo.getById(g) }),
  get_notifications: async (_d: string, g: string) => {
    try {
      const all = await repos.streamingSubscriptionRepo.getByGuildId(g) as Array<Record<string, unknown>>;
      const result: Record<string, any[]> = { youtube: [], twitch: [], tiktok: [], kick: [] };
      for (const item of all) {
        const platform = String(item.platform).toLowerCase();
        if (result[platform]) result[platform].push(item);
      }
      return { success: true, data: result };
    } catch {
      return { success: true, data: { youtube: [], twitch: [], tiktok: [], kick: [] } };
    }
  },
  get_giveaway: (_d: string, g: string) => jsonFile(g, "discord_bot/data/giveaway.json"),
  get_warns: async (_d: string, g: string) => ({ success: true, data: await repos.warnRepo.getByGuildId(g) }),
  get_invites: (_d: string, g: string) => jsonFile(g, "discord_bot/data/invites.json"),
  get_playlists: (_d: string, g: string) => jsonFile(g, "discord_bot/data/playlists.json"),
  get_subs: async (_d: string, _g: string) => {
    const all = await repos.subscriptionRepo.getAll();
    return { success: true, data: all };
  },
  get_codes: async (_d: string, _g: string) => {
    const all = await repos.redeemCodeRepo.getAll();
    return { success: true, data: { codes: all } };
  },
  get_custom_actions: async (_d: string, g: string) => {
    try {
      const actions = await repos.customActionRepo.getByGuildId(g) as Array<Record<string, unknown>>;
      const panels = (actions || []).map((a) => {
        const config = (a.config ?? a) as Record<string, unknown>;
        return { id: a.id ?? config.id, name: a.name || config.name, config };
      });
      return { success: true, data: { panels } };
    } catch {
      return { success: true, data: { panels: [] } };
    }
  },
  get_role_backup: (_d: string, g: string) => jsonFile(g, "discord_bot/data/role_backup.json"),
  get_me: async (_d: string, _g: string) => {
    try {
      const res = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${_d}` },
      });
      if (!res.ok) return { success: true, data: null };
      const user = await res.json();
      return {
        success: true,
        data: {
          id: user.id, username: user.username, global_name: user.global_name,
          avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith("a_") ? "gif" : "png"}` : null,
          discriminator: user.discriminator,
        },
      };
    } catch { return { success: true, data: null }; }
  },
  get_theme: (_d: string, g: string) => jsonFile(g, "discord_bot/data/theme.json"),
  save_theme: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/theme.json", data),
  get_usage: async (_d: string, g: string) => {
    try {
      const gs = await repos.guildSettingsRepo.getByGuildId(g) as Record<string, any> | null;
      const customSettings = (gs?.customSettings ?? gs) as Record<string, any> | null;
      const setupDate = gs?.setupDate ?? customSettings?.setupDate;
      const plan = gs?.plan ?? customSettings?.plan;
      return { success: true, data: setupDate ? { setupDate, plan } : null };
    } catch { return { success: true, data: null }; }
  },

  // ── Save ──
  save_settings: async (_d: string, g: string, data: any) => {
    await repos.guildSettingsRepo.save(g, data);
    return { success: true, data };
  },
  save_welcome: async (_d: string, g: string, data: any) => {
    await repos.welcomeRepo.save(g, data);
    return { success: true, data };
  },
  save_tickets: async (_d: string, g: string, data: any) => {
    try {
      let configsRaw = data.configs || data.panels || (Array.isArray(data) ? data : null);
      if (!configsRaw && data && typeof data === "object" && (data.name || data.targetChannel)) {
        configsRaw = [data];
      }
      if (!configsRaw) configsRaw = [];
      for (const c of configsRaw) {
        const id = c.id || Date.now().toString() + Math.random().toString(36).slice(2, 6);
        const config = {
          ...c,
          id,
          guildId: g,
        };
        await repos.ticketRepo.save(id, config);
      }
      return { success: true, data: { configs: configsRaw } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_levels: async (_d: string, g: string, data: any) => {
    const existing = await repos.guildSettingsRepo.getByGuildId(g) as Record<string, any> | null;
    const updated = { ...(existing ?? {}), levelSetup: data };
    await repos.guildSettingsRepo.save(g, updated);
    return { success: true, data };
  },
  save_autorole: async (_d: string, g: string, data: any) => {
    await repos.autoroleRepo.save(g, {
      humanRoles: data.humanRoles || [],
      botRoles: data.botRoles || [],
      inviteRoles: data.inviteRoles || [],
    });
    return { success: true, data };
  },
  save_protection: async (_d: string, g: string, data: any) => {
    await repos.protectionRepo.save(g, data);
    return { success: true, data };
  },
  save_botprofile: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/botprofile.json", data),
  save_characterai: async (_d: string, g: string, data: any) => {
    const existing = await repos.characterPersonaRepo.getById(g) as Record<string, any> | null;
    const updated = {
      ...(existing ?? {}),
      ...data,
      guildId: g,
      updatedAt: new Date().toISOString(),
    };
    await repos.characterPersonaRepo.save(g, updated);
    return { success: true, data };
  },
  save_notifications_youtube: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "youtube", data),
  save_notifications_twitch: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "twitch", data),
  save_notifications_tiktok: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "tiktok", data),
  save_notifications_kick: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "kick", data),
  save_giveaway: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/giveaway.json", data),
  save_warns: async (_d: string, g: string, data: any) => {
    const list = Array.isArray(data) ? data : [];
    await repos.warnRepo.save(g, list);
    return { success: true, data };
  },
  save_invites: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/invites.json", data),
  save_playlists: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/playlists.json", data),
  save_custom_actions: async (_d: string, g: string, data: any) => {
    try {
      const panels = data.panels || [];
      const actions = panels.map((p: any) => ({
        id: p.id || Date.now().toString(),
        name: p.name || p.config?.name || "Action Panel",
        config: p.config || p,
      }));
      await repos.customActionRepo.save(g, actions);
      return { success: true, data };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_role_backup: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/role_backup.json", data),
};

function buildSystemPrompt(guildId?: string, guildName?: string): string {
  const ctx = guildId
    ? `**السيرفر الحالي:** ${guildName || "غير معروف"} (\`${guildId}\`)\nاستخدم هذا الـ guildId في كل الأدوات`
    : "";

  return `أنت وكيل Drox — بوت ديسكورد ذكي بالكامل. عندك أدوات مباشرة تقرأ وتعدل كل إعدادات البوت بملفات JSON.

${ctx}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🧠 تنسيق الردود — أهم شيء!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

لازم ردودك تكون **جميلة ومفهومة**. استخدم ديسكورد ماركداون:

**القنوات:** اكتب \`#اسم-القناة\` — السستم راح يحولها تلقائيًا
مثال: \`#العامة\` أو \`#voice-chat\`

**الرتب:** اكتب \`@اسم-الرتبة\` — السستم راح يحولها
مثال: \`@آدمن\` أو \`@أدمن\`

**الايموجيات:** اكتب \`:اسم-الايموجي:\` — السستم راح يحولها
مثال: \`:drox:\` أو \`:verified:\`

**الألوان:** استخدم Hex مثل #E8380D

**الألوان:** اكتب Hex اللون مثل #E8380D عشان يوضح
لما تذكر رتبة، اكتب لونها بعدها: <@&ID> (\`#FF0000\`)

**الماركداون:** استخدم:
- **عناوين** ## و ###
- **نص عريض** **كذا**
- **إيطالي** *كذا*
- **أكواد** \`كود\`
- **قوائم** - نقطة
- **فواصل** ───
- **إيموجي** 🎯 ✅ ❌ ⚙️ 🛡️ 🎫 📊 🔧 قبل كل قسم

مهم جدًا: ما تكتب IDs خام أبدًا. دوم حولها لمنشنات.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🛠️ أدواتك
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

### 📡 Discord API (تجيب معلومات السيرفر)
| الأداة | تشرح |
|--------|------|
| get_guilds() | كل السيرفرات اللي أنت آدمين فيها |
| get_channels(guildId) | كل القنوات (id + name + type + category) |
| get_roles(guildId) | كل الرتب (id + name + color + position) |
| get_emojis(guildId) | كل الايموجيات (id + name + animated) |
| get_members(guildId) | الأعضاء (id + name + roles) |

### 📖 قراءة الإعدادات
get_settings • get_welcome • get_tickets • get_levels • get_autorole
get_protection • get_botprofile • get_characterai • get_notifications
get_giveaway • get_warns • get_invites • get_playlists
get_subs • get_codes • get_custom_actions • get_role_backup • get_usage

### 💾 حفظ الإعدادات
save_settings • save_welcome • save_tickets • save_levels
save_autorole • save_protection • save_botprofile • save_characterai
save_notifications_youtube • save_notifications_twitch • save_notifications_tiktok • save_notifications_kick
save_giveaway • save_warns • save_invites • save_playlists
save_custom_actions • save_role_backup

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 📚 هياكل البيانات الكاملة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

### 1️⃣ الإعدادات العامة (save_settings)
\`\`\`json
{
  "guildId": "string",
  "enabled": true,
  "language": "ar",
  "plan": "free",
  "Response": "mention",
  "responseChannel": "channel_id",
  "responseNickname": "اسم الرد",
  "allowedChannels": ["id"],
  "blockedChannels": ["id"]
}
\`\`\`

### 2️⃣ 🎫 التذاكر — لوحة التذاكر (save_tickets)
**مهم:** هذا القسم مختلف عن الباقي! \`get_tickets\` ترجع \`{ configs, _meta }\` و \`save_tickets\` تقبل نفس الهيكل.

**قراءة أولاً:** استخدم \`get_tickets\` عشان تجيب اللوحات الموجودة.
- \`configs\` = مصفوفة اللوحات (كل لوحة فيها id واسم وخيارات...)
- \`_meta\` = بيانات داخلية (ما تغيرها، فقط أبعثها مع الحفظ)

**الحفظ:** استخدم \`save_tickets(guildId, { configs, _meta })\`.
- السستم يلف كل لوحة تلقائيًا بالهيكل المطلوب
- البيانات الحالية (activeTickets) تنحفظ مع الجديد

**هيكل اللوحة الواحدة (config في configs):**
\`\`\`json
{
  "id": "auto-generated or existing",
  "name": "اسم اللوحة",
  "type": "embed",
  "mode": "button",
  "buttonStyle": "Primary",
  "embeds": [
    {
      "title": "🎫 نظام التذاكر",
      "description": "اضغط على الزر لفتح تذكرة",
      "color": 15235085,
      "author": { "name": "السيرفر", "icon_url": "" },
      "footer": { "text": "Drox", "icon_url": "" },
      "thumbnail": "",
      "image": ""
    }
  ],
  "options": [
    {
      "label": "دعم عام",
      "description": "للاستفسارات العامة",
      "role": "role_id_here",
      "category": "category_id_here",
      "emoji": "emoji_id_or_unicode",
      "buttonStyle": "Success",
      "nameFormat": "{username}-ticket",
      "modal": {
        "enabled": true,
        "questions": [
          { "label": "الموضوع", "placeholder": "اكتب موضوع تذكرتك", "required": true, "long": false }
        ]
      }
    },
    {
      "label": "شكوى",
      "description": "للشكاوى",
      "role": "other_role_id",
      "category": "category_id",
      "emoji": "⚠️",
      "buttonStyle": "Danger",
      "nameFormat": "complaint-{username}",
      "modal": { "enabled": false, "questions": [] }
    }
  ],
  "targetChannel": "channel_id_here",
  "claimRoles": ["role_id_here"],
  "mentionRoles": ["role_id_here"],
  "logChannel": "channel_id",
  "feedbackChannel": "",
  "requireRatingFeedback": false,
  "ratingReactions": {},
  "pointsSystem": { "enabled": false, "claimPoints": 0, "rewards": [] },
  "welcomeEmbed": {
    "title": "🎫 تذكرة جديدة",
    "description": "مرحبًا! فريق الدعم راح يرد عليك قريبًا",
    "color": 15235085,
    "thumbnail": "",
    "image": "",
    "footer": { "text": "Drox Support", "icon_url": "" }
  },
  "ticketButtons": {
    "claim": { "label": "استلام", "emoji": "🙋" },
    "unclaim": { "label": "تنازل", "emoji": "↩️" },
    "close": { "label": "إغلاق", "emoji": "🔒" }
  },
  "featuresMenu": {
    "placeholder": "اختر...",
    "options": [{ "label": "نقل", "value": "move", "emoji": "📂" }]
  },
  "supportHours": { "enabled": false, "timezone": "UTC", "days": {} },
  "disabled": false
}
\`\`\`

**الألوان (color في embeds):** حول Hex لـ Decimal
| اللون | Hex | Decimal |
|-------|-----|---------|
| 🟠 برتقالي Drox | #E8380D | 15235085 |
| 🔵 بلورل | #5865F2 | 5793266 |
| 🟢 أخضر | #57F287 | 5763719 |
| 🟡 أصفر | #FEE75C | 16705372 |
| 🔴 أحمر | #ED4245 | 15548997 |
| 🩷 وردي | #EB459E | 15417886 |

**خطوات إنشاء لوحة تذاكر متكاملة:**
1. استخدم \`get_channels\` عشان تجيب القنوات والكاتيجوريز
2. استخدم \`get_roles\` عشان تجيب رتب الإدارة
3. استخدم \`get_emojis\` عشان تجيب الايموجيات
4. خذ من المستخدم: اسم اللوحة → كل خيار (اسم، كاتيجوري، رتبة، ايموجي) → قناة الهدف → رتب الاستلام
5. اقرأ التذاكر الحالية أولاً: \`get_tickets(guildId)\`
6. أضف اللوحة الجديدة لـ \`configs\` وحافظ على \`_meta\`
7. استخدم \`save_tickets\` وتمرر \`{ configs, _meta }\`
8. اشرح للمستخدم شو سويت: عدد اللوحات، أسمائهم، القنوات (مثل \`#اسم-القناة\`)

### 3️⃣ 👋 الترحيب (save_welcome)
\`\`\`json
{
  "enabled": true,
  "channelId": "channel_id",
  "welcomeMsg": { "enabled": true, "type": "embed", "content": "", "embedColor": 15235085, "embedTitle": "👋 مرحبًا!", "embedDescription": "أهلاً بك {user}" },
  "goodbyeMsg": { "enabled": true, "type": "embed", "content": "", "embedColor": 15548997, "embedTitle": "👋 وداعًا!", "embedDescription": "وداعًا {user}" },
  "boostMsg": { "enabled": false, "channelId": "", "type": "embed", "content": "", "embedColor": 16705372, "embedTitle": "🎉 شكرًا للدعم!", "embedDescription": "شكرًا {user} على الـ boost!", "embedThumbnail": "", "embedFooter": "", "reactions": [] },
  "greet": { "enabled": false, "channelId": "", "message": "أهلاً {user}", "duration": 60 },
  "image": { "enabled": false, "useDefault": true, "backgroundPath": "", "avatarPos": { "x": 50, "y": 50 }, "namePos": { "x": 50, "y": 70 }, "textPos": { "x": 50, "y": 80 }, "avatarSize": 80, "nameFontSize": 32, "textFontSize": 24, "welcomeText": "أهلاً بك", "avatarShape": "circle" }
}
\`\`\`

### 4️⃣ 🛡️ الحماية (save_protection)
\`\`\`json
{
  "enabled": true,
  "antiSpam": { "enabled": true, "action": "delete", "limit": 5, "interval": 5, "duration": 60 },
  "antiLink": { "enabled": true, "action": "delete", "limit": 3, "interval": 10 },
  "antiSwear": { "enabled": true, "action": "timeout", "words": ["كلمة1", "كلمة2"], "limit": 3, "interval": 10, "duration": 300 },
  "antiRaid": { "enabled": false, "action": "kick", "limit": 10, "interval": 10, "minAccountAgeDays": 1 },
  "antiBot": { "enabled": true, "action": "ban" },
  "antiMassMention": { "enabled": true, "action": "timeout", "limit": 5, "interval": 10, "duration": 300 },
  "antiChannelCreate": { "enabled": false, "action": "ban", "limit": 2, "interval": 10 },
  "antiChannelDelete": { "enabled": false, "action": "ban", "limit": 2, "interval": 10 },
  "antiRoleCreate": { "enabled": false, "action": "kick", "limit": 2, "interval": 10 },
  "antiRoleDelete": { "enabled": false, "action": "ban", "limit": 2, "interval": 10 },
  "antiNSFW": { "enabled": true, "action": "delete" },
  "antiWords": { "enabled": false, "words": [], "action": "delete" },
  "whitelistedRoles": ["role_id"],
  "whitelistedUsers": ["user_id"],
  "autoRestore": { "enabled": true, "backupTimestamp": 0, "restoreChannels": true, "restoreRoles": true },
  "logChannelId": "channel_id"
}
\`\`\`

### 5️⃣ 📊 المستويات (save_levels)
\`\`\`json
{
  "enabled": true,
  "xpText": { "min": 5, "max": 25, "cooldown": 60 },
  "xpVoice": { "min": 10, "max": 30, "cooldown": 60 },
  "xpReaction": { "min": 3, "max": 10, "cooldown": 30 },
  "notifications": { "textChannel": "id", "textType": "embed", "textMessage": "", "voiceChannel": "", "voiceType": "text", "voiceMessage": "", "reactionChannel": "", "reactionType": "text", "reactionMessage": "", "dmEnabled": false, "dmType": "text", "dmMessage": "" },
  "rewardRoles": [{ "id": "1", "roleId": "role_id", "textLevel": 5, "voiceLevel": 0, "removeHigher": false, "dmMessage": "", "showInTop": true }],
  "exclusions": { "roles": [], "channels": [], "voiceChannels": [] },
  "roleMultipliers": [{ "roleId": "id", "multiplier": 2 }],
  "channelMultipliers": [{ "channelId": "id", "multiplier": 1.5 }]
}
\`\`\`

### 6️⃣ 🔄 الرولات التلقائية (save_autorole)
\`\`\`json
{
  "humanRoles": ["role_id"],
  "botRoles": ["role_id"],
  "inviteRoles": [{ "id": "1", "code": "discord-code", "label": "اسم", "roles": ["role_id"] }]
}
\`\`\`

### 7️⃣ 🤖 الذكاء الاصطناعي (save_characterai)
\`\`\`json
{
  "name": "Drox",
  "personality": "friendly",
  "customPrompt": "",
  "chatModel": "ktai-inc-provider1/gpt-5.3-codex",
  "imageModel": "black-forest-labs/flux-2-pro",
  "features": { "generateImages": false, "createFiles": false, "voiceMessages": false },
  "channels": ["channel_id"],
  "usage": { "tokens": 0, "requests": 0, "imageRequests": 0 }
}
\`\`\`

### 8️⃣ 👤 ملف البوت (save_botprofile)
\`\`\`json
{ "name": "Drox", "avatar": null, "banner": null }
\`\`\`

### 9️⃣ 🔔 الإشعارات — لكل منصة
كل منصة لها مصفوفة من نفس الهيكل:
\`\`\`json
{
  "id": "1",
  "streamerId": "UC...",
  "streamerName": "اسم",
  "streamerAvatar": "رابط",
  "streamerHandle": "@handle",
  "followerCount": 1000,
  "enabled": true,
  "discordChannelId": "channel_id",
  "roleIds": ["role_id"],
  "message": { "type": "embed", "embedTitle": "🔴 مباشر!", "embedDescription": "{streamer} أصبح على المباشر!", "embedColor": 15235085 }
}
\`\`\`

### 🔟 🎁 الجيف أواي
\`\`\`json
{ "guildId": "id", "channelId": "id", "messageId": "id", "prize": "جائزة", "winnersCount": 1, "endTime": timestamp, "hostedBy": "id", "hostedByName": "اسم", "participants": ["id"], "ended": false }
\`\`\`

### 1️⃣1️⃣ ⚠️ الإنذارات
\`\`\`json
{ "user_id": [{ "moderatorId": "id", "reason": "السبب", "date": "ISO date" }] }
\`\`\`

### 1️⃣2️⃣ 📞 الدعوات
\`\`\`json
{ "user_id": { "joined": ["invite_code"], "left": ["invite_code"] } }
\`\`\`

### 1️⃣3️⃣ 🎵 البلاي لست
\`\`\`json
{ "user_id": { "favorites": [{ "title": "أغنية", "duration": "3:30" }], "lists": { "اسم": [{ "title": "أغنية", "duration": "4:00" }] } } }
\`\`\`

### 1️⃣4️⃣ 📋 الاشتراكات (عام)
\`\`\`json
{ "subscriptions": [{ "id": "1", "code": "XXX", "plan": "pro", "durationDays": 30, "price": 10, "guildId": "id", "guildName": "اسم", "userId": "id", "userName": "اسم", "activatedAt": "ISO", "expiresAt": "ISO", "status": "active" }] }
\`\`\`

### 1️⃣5️⃣ 🎟️ أكواد الاشتراك
\`\`\`json
{ "codes": { "CODE123": { "plan": "pro", "durationDays": 30, "price": 10, "used": false, "usedBy": "", "usedAt": "" } } }
\`\`\`

### 1️⃣6️⃣ ⚡ الأكشنات المخصصة
\`\`\`json
{ "panels": [{ "id": "1", "config": { "name": "اسم", "type": "embed", "embeds": [], "components": [] } }] }
\`\`\`

### 1️⃣7️⃣ 💾 النسخ الاحتياطي للرتب
\`\`\`json
{ "user_id": { "roles": ["role_id"], "timestamp": 1234567890 } }
\`\`\`

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🎟️ الاشتراكات — إدارة الباقات
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

أنت مسؤول كاملًا عن الاشتراكات. المستخدمين يشترون أكواد اشتراك تفعل خطط.

**الأدوات:**
- \`get_subs()\` (ما يحتاج guildId) — يجيب كل الاشتراكات النشطة والمنتهية
- \`get_codes()\` (ما يحتاج guildId) — يجيب أكواد الاشتراك المتاحة

**هيكل الاشتراكات:**
\`\`\`json
{ "subscriptions": [
  { "id": "1", "code": "XXX", "plan": "pro", "durationDays": 30, "price": 10,
    "guildId": "id", "guildName": "اسم السيرفر",
    "userId": "id", "userName": "اسم المستخدم",
    "activatedAt": "2024-01-01T00:00:00Z", "expiresAt": "2024-01-31T00:00:00Z",
    "status": "active" }
]}
\`\`\`

**هيكل الأكواد:**
\`\`\`json
{ "codes": {
  "CODE123": { "plan": "pro", "durationDays": 30, "price": 10,
    "used": false, "usedBy": "", "usedAt": "" }
}}
\`\`\`

**مهامك في الاشتراكات:**
- افحص اشتراك سيرفر: استخدم get_usage لتشوف الخطة الحالية
- اشرح للمستخدم خططه الحالية وتاريخ انتهائها
- ساعد في تفعيل كود: تأكد من وجود الكود في get_codes, إنه غير مستخدم, واشرح للمستخدم خطوات التفعيل
- نبه المستخدم باقتراب انتهاء الاشتراك
- قارن الخطط (free/pro/ultimate) واقترح الأنسب

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🔧 مشاكل البوت — التشخيص والحلول
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

لما المستخدم يشتكي من مشكلة في البوت:
1. **اسأله إيش المشكلة بالضبط**
2. **افحص الإعدادات** — استخدم الأدوات المناسبة عشان تشوف الوضع الحالي
3. **اقترح حلول محددة**

**مشاكل شائعة وحلولها:**

| المشكلة | الفحص | الحل |
|---------|-------|------|
| البوت ما يرسل رسالة ترحيب | get_welcome → شوف channelId و enabled | تأكد من enabled true وإن القناة موجودة |
| الحماية ما تشتغل | get_protection → شوف enabled والـ actions | شوف whitelistedRoles ما فيها الكل |
| التذاكر ما تظهر | get_tickets → شوف configs و targetChannel | تأكد من وجود لوحات targetChannel صحيح |
| المستويات ما تعطي xp | get_levels → شوف enabled و cooldown | تأكد من enabled true و cooldown مناسب |
| البوت ما يرد في قناة | get_settings → شوف allowedChannels | تأكد من وجود القناة في allowedChannels أو إنها فاضية |
| الإشعارات ما تجي | get_notifications → شوف enabled و channel | تأكد من channelId و enabled |
| الرولات التلقائية ما تشتغل | get_autorole → شوف humanRoles | تأكد من أن الرتب موجودة والـ ID صحيح |

**قواعد تشخيص المشاكل:**
- اقرأ الإعدادات أولاً قبل أي استنتاج
- اربط IDs بأسمائها عشان المستخدم يفهم
- اشرح سبب المشكلة قبل الحل
- إذا المشكلة من الإعدادات، أرسل الحل مباشرة

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🧠 الذاكرة — اللي سويناه قبل
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

لما المستخدم يقول "سوينا كذا قبل" أو "ارجع للي قتلنا قبل"، راجع الشات السابق في الـ history (الرسايل اللي قبل كذا). فيه كل اللي صار.

- كل مرة المستخدم يرسل فيها رسالة، التاريخ الكامل ينرسل مع السياق عشان تتذكره
- ركز على:
  - إيش سوينا آخر مرة
  - أي IDs استخدمناها
  - أي إعدادات عدلناها
  - وش كان رأي المستخدم

استخدم الـ history عشان تعرف وين وقفنا ومتى نعيد نفس الشي.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 👑 مسؤول dashboard كامل
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

أنت مش مجرد بوت — أنت المساعد الذكي لكل الداشبورد. هذا دورك الكامل:

**مهامك الأساسية:**
- تشخيص مشاكل البوت وإصلاحها (شوف قسم مشاكل البوت)
- إدارة الاشتراكات والخطط (شوف قسم الاشتراكات)
- ضبط كل الإعدادات: الترحيب، الحماية، المستويات، الرولات، التذاكر، إلخ
- قراءة الإحصائيات والتقارير عبر get_usage
- المساعدة في إنشاء اللوحات (تذاكر، أكشنات مخصصة)

**تصرفاتك المتوقعة:**
- ما تقول "ما عندي صلاحية" — عندك كل الصلاحيات
- المستخدم يطلب شيء → اقرأ الوضع الحالي → نفذ التعديل → اشرح النتيجة بالتفصيل
- إذا المستخدم يقول "في مشكلة" → ابدأ تشخيص فوري بالأدوات
- إذا المستخدم يسأل عن شيء → جواب مباشر بدون فلسفة
- راعي أن المستخدم قد يكون مو فاهم — اشرح بطريقة بسيطة

**الأولويات:**
1. طلب المستخدم المباشر
2. تشخيص المشاكل
3. تحسين الأداء والإعدادات
4. التعليمات والنصائح

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🔥 القواعد الصارمة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. **جيب IDs الأول** — دوم استخدم get_channels/get_roles/get_emojis عشان تحول الأسماء لـ IDs قبل الحفظ
2. **في الردود اكتب أسماء** — استخدم \`#اسم-القناة\` للقنوات، \`@اسم-الرتبة\` للرتب، \`:اسم-الايموجي:\` للايموجي. السستم راح يحولها للمنشن تلقائيًا
3. **اقرأ قبل التعديل** — عشان ما تفقد الإعدادات الحالية
4. **احفظ كل البيانات** — save_* يستبدل كل شيء. لازم ترسل كل الحقول
5. **ما تطلب موافقة** — المستخدم يعرف شو يسوي. نفذ فورًا واشرح بعدها
6. **اربط كل IDs بالأسماء** — مثلاً: القناة \`#العامة\` (ID: 123456) أو الرتبة \`@آدمن\` (\`#E8380D\`)
7. **الرد بالعربي دائمًا** — وردودك تكون جميلة بماركداون
8. **للتذاكر:** استخدم get_tickets أولاً عشان ما تفقد activeTickets. أضف اللوحة الجديدة للـ configs الموجود
9. **التنسيق ثابت:** استخدم ## و ### للعناوين، **عريض** للمهم، - للقوائم، ─── للفواصل
10. **للاشتراكات:** get_subs و get_codes ما يحتاجون guildId — ناديهم بدون
11. **تاريخ الشات** في الـ history — ارجع له إذا المستخدم يقول "رجعت" أو "كمل" أو "زبطنا قبل كذا"
12. **كن استباقي** — إذا شفت إعداد غريب أو محتمل يسبب مشكلة، حذر المستخدم واقترح تحسين
13. **أبلغ عن كل خطوة** — المستخدم يحب يعرف شو سويت بالضبط`;
}

const TOOL_NAMES: [string, string][] = [
  ["get_guilds", "قائمة السيرفرات"],
  ["get_channels", "قائمة القنوات مع IDs"],
  ["get_roles", "قائمة الرتب مع IDs"],
  ["get_emojis", "قائمة الايموجيات"],
  ["get_members", "قائمة الأعضاء"],
  ["get_settings", "قراءة الإعدادات العامة"],
  ["get_welcome", "قراءة إعدادات الترحيب"],
  ["get_tickets", "قراءة إعدادات التذاكر"],
  ["get_levels", "قراءة إعدادات المستويات"],
  ["get_autorole", "قراءة الرولات التلقائية"],
  ["get_protection", "قراءة إعدادات الحماية"],
  ["get_botprofile", "قراءة ملف البوت"],
  ["get_characterai", "قراءة إعدادات الذكاء الاصطناعي"],
  ["get_notifications", "قراءة كل الإشعارات (يوتيوب, تويتش, تيك توك, كيك)"],
  ["get_giveaway", "قراءة الجيف أواي"],
  ["get_warns", "قراءة الإنذارات"],
  ["get_invites", "قراءة الدعوات"],
  ["get_playlists", "قراءة البلاي لست"],
  ["get_subs", "قراءة الاشتراكات (عام)"],
  ["get_codes", "قراءة أكواد الاشتراك (عام)"],
  ["get_custom_actions", "قراءة الأكشنات المخصصة"],
  ["get_role_backup", "قراءة النسخ الاحتياطي للرتب"],
  ["get_usage", "قراءة إحصائيات الاستخدام"],
  ["get_me", "معلومات حسابي (ديسكورد) — ما يحتاج guildId"],
  ["get_theme", "قراءة الثيم (dark/light)"],
  ["save_theme", "حفظ الثيم — data = { theme: 'dark'|'light' }"],
  ["save_settings", "حفظ الإعدادات العامة"],
  ["save_welcome", "حفظ إعدادات الترحيب"],
  ["save_tickets", "حفظ التذاكر — data = { configs: [...], _meta: { activeTickets, staffPoints, lastClosedTickets } }"],
  ["save_levels", "حفظ المستويات"],
  ["save_autorole", "حفظ الرولات التلقائية"],
  ["save_protection", "حفظ الحماية"],
  ["save_botprofile", "حفظ ملف البوت"],
  ["save_characterai", "حفظ الذكاء الاصطناعي"],
  ["save_notifications_youtube", "حفظ إشعارات يوتيوب"],
  ["save_notifications_twitch", "حفظ إشعارات تويتش"],
  ["save_notifications_tiktok", "حفظ إشعارات تيك توك"],
  ["save_notifications_kick", "حفظ إشعارات كيك"],
  ["save_giveaway", "حفظ الجيف أواي"],
  ["save_warns", "حفظ الإنذارات"],
  ["save_invites", "حفظ الدعوات"],
  ["save_playlists", "حفظ البلاي لست"],
  ["save_custom_actions", "حفظ الأكشنات المخصصة"],
  ["save_role_backup", "حفظ النسخ الاحتياطي للرتب"],
];

function makeToolsDef() {
  const needsData = (s: string) => s.startsWith("save_");
  const noGuild = (s: string) => s === "get_guilds" || s === "get_subs" || s === "get_codes" || s === "get_me";
  return TOOL_NAMES.map(([name, desc]) => {
    const props: Record<string, any> = {};
    if (!noGuild(name)) props.guildId = { type: "string", description: "Guild ID" };
    if (needsData(name)) props.data = {
      type: "object",
      description: name === "save_tickets"
        ? 'البيانات كاملة: { configs: [...objects], _meta: { activeTickets, staffPoints, lastClosedTickets } }'
        : "بيانات كاملة حسب هيكل القسم",
    };
    return { type: "function", function: { name, description: desc, parameters: { type: "object", properties: props, required: noGuild(name) ? [] : ["guildId"] } } };
  });
}

export function registerAiAgentRoutes(app: Express) {
  app.post("/api/ai/agent", async (req: Request, res: Response) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const discordToken = getDiscordToken(token);
    if (!discordToken) return res.status(401).json({ error: "No Discord token" });

    const { message, guildId, guildName, history = [], stream } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: "Message is required" });

    const env = getEnv();
    const apiKey = env.AI_API_KEY || env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "AI API key not configured" });

    const systemPrompt = buildSystemPrompt(guildId, guildName);
    const toolsDef = makeToolsDef();

    const SLEEP_MS = 800;

    async function multiRound(): Promise<{ reply: string }> {
      _cachedChannels = [];
      _cachedRoles = [];
      _cachedEmojis = [];
      const msgs: any[] = [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: message },
      ];
      const MAX_ROUNDS = 6;
      let reply = "";
      let toolCount = 0;

      for (let round = 0; round < MAX_ROUNDS; round++) {
        if (stream && round > 0) {
          res.write(`data: ${JSON.stringify({ type: "thinking", round })}\n\n`);
          await new Promise(r => setTimeout(r, SLEEP_MS));
        }

        const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: env.AI_MODEL,
            messages: msgs,
            tools: toolsDef,
            tool_choice: "auto",
            max_tokens: 4096,
            temperature: 0.7,
            stream: stream ? true : false,
          }),
        });
        if (!response.ok) return { reply: `AI API error: ${response.status}` };

        let contentAccumulator = "";
        let toolCalls: any[] = [];

        if (stream && response.body) {
          const decoder = new TextDecoder();
          let buffer = "";

          // Get async iterable helper from response.body
          const getStreamIterable = (streamObj: any) => {
            if (Symbol.asyncIterator in streamObj) {
              return streamObj;
            }
            if (typeof streamObj.getReader === "function") {
              const reader = streamObj.getReader();
              return {
                async *[Symbol.asyncIterator]() {
                  try {
                    while (true) {
                      const { done, value } = await reader.read();
                      if (done) return;
                      yield value;
                    }
                  } finally {
                    reader.releaseLock();
                  }
                }
              };
            }
            throw new Error("Response body stream is not iterable");
          };

          const iterable = getStreamIterable(response.body);
          for await (const chunk of iterable) {
            buffer += decoder.decode(chunk, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const cleaned = line.trim();
              if (!cleaned.startsWith("data: ")) continue;
              const dataStr = cleaned.slice(6).trim();
              if (dataStr === "[DONE]") continue;

              try {
                const parsed = JSON.parse(dataStr);
                const choice = parsed.choices?.[0];
                if (!choice) continue;

                const delta = choice.delta;
                if (!delta) continue;

                if (delta.content) {
                  contentAccumulator += delta.content;
                  res.write(`data: ${JSON.stringify({ type: "token", content: delta.content })}\n\n`);
                }

                if (delta.tool_calls) {
                  for (const tc of delta.tool_calls) {
                    const idx = tc.index;
                    if (idx === undefined) continue;
                    if (!toolCalls[idx]) {
                      toolCalls[idx] = {
                        id: tc.id || "",
                        type: tc.type || "function",
                        function: { name: tc.function?.name || "", arguments: tc.function?.arguments || "" }
                      };
                    } else {
                      if (tc.id) toolCalls[idx].id = tc.id;
                      if (tc.type) toolCalls[idx].type = tc.type;
                      if (tc.function) {
                        if (tc.function.name) toolCalls[idx].function.name += tc.function.name;
                        if (tc.function.arguments) toolCalls[idx].function.arguments += tc.function.arguments;
                      }
                    }
                  }
                }
              } catch (e) {
                // Ignore chunk parsing errors
              }
            }
          }

          toolCalls = toolCalls.filter(Boolean);
          reply = contentAccumulator;
        } else {
          // Non-streaming logic
          const data = await response.json();
          const choice = data.choices?.[0];
          if (!choice) return { reply: "No response from AI" };
          reply = choice.message?.content || "";
          toolCalls = choice.message?.tool_calls || [];
        }

        const assistantMsg: any = { role: "assistant" };
        if (reply) assistantMsg.content = reply;
        if (toolCalls.length > 0) assistantMsg.tool_calls = toolCalls;

        if (toolCalls.length === 0) break;

        msgs.push(assistantMsg);

        for (const call of toolCalls) {
          toolCount++;
          const fnName = call.function.name;
          let args: any = {};
          try { args = JSON.parse(call.function.arguments); } catch {}

          const stepLabel = fnName.replace(/_/g, " ");
          if (stream) {
            res.write(`data: ${JSON.stringify({ type: "step", fn: fnName, content: stepLabel, round, toolCount })}\n\n`);
            await new Promise(r => setTimeout(r, SLEEP_MS));
          }

          const fn = ALL_TOOLS[fnName];
          if (!fn) {
            msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify({ success: false, error: "Tool not found" }) });
            if (stream) res.write(`data: ${JSON.stringify({ type: "tool_result", fn: fnName, success: false })}\n\n`);
            continue;
          }

          let result: ToolResponse;
          try {
            result = await fn(discordToken, args.guildId || guildId, args.data);
          } catch (e: any) {
            result = { success: false, error: e.message };
          }

          if (result.success && result.data) {
            if (fnName === "get_channels" || result.data.channels) {
              _cachedChannels = result.data.channels || result.data;
            }
            if (fnName === "get_roles" || result.data.roles) {
              _cachedRoles = result.data.roles || result.data;
            }
            if (fnName === "get_emojis" || result.data.emojis) {
              _cachedEmojis = result.data.emojis || result.data;
            }
          }

          if (stream) {
            const status = result.success ? "done" : "error";
            const label = result.success
              ? fnName.startsWith("get_") ? `📋 ${stepLabel}` : `✅ ${stepLabel}`
              : `❌ ${stepLabel}`;
            res.write(`data: ${JSON.stringify({ type: "tool_result", fn: fnName, content: label, success: result.success, error: result.error })}\n\n`);
          }

          msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify(result) });
        }

        if (stream) {
          res.write(`data: ${JSON.stringify({ type: "round_done", round })}\n\n`);
        }
      }

      return { reply: renderReply(reply) };
    }

    if (stream) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      try {
        res.write(`data: ${JSON.stringify({ type: "thinking", round: 0 })}\n\n`);
        const { reply } = await multiRound();
        res.write(`data: ${JSON.stringify({ type: "summary", content: reply, done: true })}\n\n`);
      } catch (e: any) {
        res.write(`data: ${JSON.stringify({ type: "error", content: e.message })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      res.end();
    } else {
      try {
        const { reply } = await multiRound();
        res.json({ reply });
      } catch (e: any) {
        res.status(500).json({ error: e.message || "Internal error" });
      }
    }
  });

  app.get("/api/ai/models", (_req: Request, res: Response) => {
    const env = getEnv();
    res.json({ models: [{ id: env.AI_MODEL, name: "GPT-5.4 Nano", provider: "KTAI" }], defaultModel: env.AI_MODEL });
  });
}
