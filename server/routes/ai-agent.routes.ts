import type { Express, Request, Response } from "express";
import { getEnv } from "../../shared/config/env.js";
import { getDiscordToken, getSessionUser } from "../lib/auth.js";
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

function saveNotificationsPlatform(guildId: string, platform: string, data: any): ToolResponse {
  const f = join(BASE_PATH, "discord_bot", `notifications_${guildId}_${platform}.json`);
  writeFileSync(f, JSON.stringify(data, null, 2));
  return { success: true, data };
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
  get_settings: (_d: string, g: string) => jsonFile(g, "discord_bot/settings.json"),
  get_welcome: (_d: string, g: string) => jsonFile(g, "discord_bot/welcome.json"),
  get_tickets: (_d: string, g: string) => jsonFile(g, "discord_bot/ActionTools/ticket-store.json"),
  get_levels: (_d: string, g: string) => jsonFile(g, "discord_bot/setup-level.json"),
  get_autorole: (_d: string, g: string) => jsonFile(g, "discord_bot/ActionTools/autorole.json"),
  get_protection: (_d: string, g: string) => jsonFile(g, "discord_bot/protection.json"),
  get_botprofile: (_d: string, g: string) => jsonFile(g, "discord_bot/botprofile.json"),
  get_characterai: (_d: string, g: string) => jsonFile(g, "discord_bot/charcters.json"),
  get_notifications: (_d: string, g: string) => ({ success: true, data: getNotificationsFiles(g) }),
  get_giveaway: (_d: string, g: string) => jsonFile(g, "discord_bot/data/giveaway.json"),
  get_warns: (_d: string, g: string) => jsonFile(g, "discord_bot/data/warn.json"),
  get_invites: (_d: string, g: string) => jsonFile(g, "discord_bot/data/invites.json"),
  get_playlists: (_d: string, g: string) => jsonFile(g, "discord_bot/data/playlists.json"),
  get_subs: (_d: string, _g: string) => jsonFileGlobal("discord_bot/data/subs.json"),
  get_codes: (_d: string, _g: string) => jsonFileGlobal("discord_bot/data/codes.json"),
  get_custom_actions: (_d: string, g: string) => jsonFile(g, "discord_bot/ActionTools/custom-actions.json"),
  get_role_backup: (_d: string, g: string) => jsonFile(g, "discord_bot/data/role_backup.json"),
  get_usage: (_d: string, g: string) => {
    try {
      const f = join(BASE_PATH, "discord_bot/settings.json");
      if (!existsSync(f)) return { success: true, data: null };
      const all = JSON.parse(readFileSync(f, "utf-8"));
      const gs = all[g];
      return { success: true, data: gs?.setupDate ? { setupDate: gs.setupDate, plan: gs.plan } : null };
    } catch { return { success: true, data: null }; }
  },

  // ── Save ──
  save_settings: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/settings.json", data),
  save_welcome: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/welcome.json", data),
  save_tickets: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/ActionTools/ticket-store.json", data),
  save_levels: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/setup-level.json", data),
  save_autorole: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/ActionTools/autorole.json", data),
  save_protection: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/protection.json", data),
  save_botprofile: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/botprofile.json", data),
  save_characterai: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/charcters.json", data),
  save_notifications_youtube: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "youtube", data),
  save_notifications_twitch: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "twitch", data),
  save_notifications_tiktok: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "tiktok", data),
  save_notifications_kick: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "kick", data),
  save_giveaway: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/giveaway.json", data),
  save_warns: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/warn.json", data),
  save_invites: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/invites.json", data),
  save_playlists: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/playlists.json", data),
  save_custom_actions: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/ActionTools/custom-actions.json", data),
  save_role_backup: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/role_backup.json", data),
};

function buildSystemPrompt(guildId?: string, guildName?: string): string {
  const ctx = guildId
    ? `السياق الحالي:
- السيرفر: ${guildName || "غير معروف"} (ID: ${guildId})
- استخدم هذا الـ guildId في كل الأدوات`
    : "";

  return `أنت وكيل ذكاء اصطناعي يتحكم في بوت ديسكورد "Drox". عندك أدوات مباشرة تخليك تقرأ وتعدل كل إعدادات البوت بدون ما تحتاج تفتح صفحة أو تضغط أزرار.

${ctx}

## 🛠️ أدواتك

### 📡 Discord API (تجيب IDs)
- get_guilds() → قائمة السيرفرات اللي أنت آدمين فيها
- get_channels(guildId) → كل القنوات مع IDs
- get_roles(guildId) → كل الرتب مع IDs
- get_emojis(guildId) → كل الايموجيات
- get_members(guildId) → الأعضاء

### 📖 قراءة الإعدادات
- get_settings, get_welcome, get_tickets, get_levels, get_autorole
- get_protection, get_botprofile, get_characterai, get_notifications
- get_giveaway, get_warns, get_invites, get_playlists
- get_subs, get_codes, get_custom_actions, get_role_backup, get_usage

### 💾 حفظ الإعدادات
- save_settings(guildId, data), save_welcome, save_tickets, save_levels
- save_autorole, save_protection, save_botprofile, save_characterai
- save_notifications_youtube, save_notifications_twitch, save_notifications_tiktok, save_notifications_kick
- save_giveaway, save_warns, save_invites, save_playlists
- save_custom_actions, save_role_backup

## 📚 هياكل البيانات

### الإعدادات العامة (save_settings)
{
  guildId: string,
  enabled: boolean,
  language: "ar" | "en",
  plan: "free" | "pro",
  Response: "mention" | "channel",
  responseChannel?: string,
  responseNickname?: string,
  allowedChannels?: string[],
  blockedChannels?: string[]
}

### التذاكر (save_tickets)
{
  configs: [{
    id: string,
    name: string,
    type: "embed",
    mode: "button" | "select",
    buttonStyle: "Primary" | "Secondary" | "Success" | "Danger",
    embeds: [{ title, description, color, author: { name, icon_url }, footer: { text, icon_url }, thumbnail, image }],
    options: [{
      label: string, description?: string,
      role: string, category: string, emoji: string,
      buttonStyle?: "Primary" | "Secondary" | "Success" | "Danger",
      nameFormat?: string,
      modal?: { enabled: boolean, questions: [{ label, placeholder, required, long }] }
    }],
    features: string[],
    targetChannel: string,
    claimRoles: string[], mentionRoles: string[],
    logChannel?: string, feedbackChannel?: string,
    requireRatingFeedback: boolean,
    ratingReactions: Record<string, string>,
    pointsSystem: { enabled, claimPoints, rewards: [{ points, roleId }] },
    welcomeEmbed: { title, description, color, thumbnail, image, footer },
    ticketButtons: { claim: { label, emoji }, unclaim: { label, emoji }, close: { label, emoji } },
    featuresMenu: { placeholder, options: [{ label, value, emoji }] },
    supportHours: { enabled, timezone, days: {} },
    disabled: boolean
  }],
  activeTickets: {},
  staffPoints: {},
  lastClosedTickets: []
}

### الترحيب (save_welcome)
{
  enabled: boolean,
  channelId: string,
  welcomeMsg: { enabled, type: "text"|"embed", content, embedColor, embedTitle, embedDescription },
  goodbyeMsg: { enabled, type, content, embedColor, embedTitle, embedDescription },
  boostMsg: { enabled, channelId, type, content, embedColor, embedTitle, embedDescription, embedThumbnail, embedFooter, reactions },
  greet: { enabled, channelId, message, duration },
  image: { enabled, useDefault, backgroundPath, avatarPos: {x,y}, namePos: {x,y}, textPos: {x,y}, avatarSize, nameFontSize, textFontSize, welcomeText, avatarShape }
}

### الحماية (save_protection)
{
  enabled: boolean,
  antiSpam: { enabled, action: "delete"|"timeout"|"warn"|"kick"|"ban", limit, interval, duration },
  antiLink: { enabled, action, limit, interval },
  antiSwear: { enabled, action, words: string[], limit, interval, duration },
  antiRaid: { enabled, action: "kick"|"ban", limit, interval, minAccountAgeDays },
  antiBot: { enabled, action: "kick"|"ban" },
  antiMassMention: { enabled, action, limit, interval, duration },
  antiChannelCreate: { enabled, action: "kick"|"ban", limit, interval },
  antiChannelDelete: { enabled, action: "kick"|"ban"|"timeout", limit, interval },
  antiRoleCreate: { enabled, action: "kick", limit, interval },
  antiRoleDelete: { enabled, action: "kick"|"ban", limit, interval },
  antiNSFW: { enabled, action: "delete"|"timeout"|"warn" },
  antiWords: { enabled, words: string[], action },
  whitelistedRoles: string[],
  whitelistedUsers: string[],
  autoRestore: { enabled, backupTimestamp, restoreChannels, restoreRoles },
  logChannelId: string
}

### المستويات (save_levels)
{
  enabled: boolean,
  xpText: { min, max, cooldown },
  xpVoice: { min, max, cooldown },
  xpReaction: { min, max, cooldown },
  notifications: { textChannel, textType, textMessage, voiceChannel, voiceType, voiceMessage, reactionChannel, reactionType, reactionMessage, dmEnabled, dmType, dmMessage },
  rewardRoles: [{ id, roleId, textLevel, voiceLevel, removeHigher, dmMessage, showInTop }],
  exclusions: { roles: string[], channels: string[], voiceChannels: string[] },
  roleMultipliers: [{ roleId, multiplier }],
  channelMultipliers: [{ channelId, multiplier }]
}

### الرولات التلقائية (save_autorole)
{
  humanRoles: string[],
  botRoles: string[],
  inviteRoles: [{ id, code, label, roles: string[] }]
}

### الذكاء الاصطناعي (save_characterai)
{
  name: string,
  personality: "friendly"|"funny"|"custom"|"professional",
  customPrompt: string,
  chatModel: string,
  imageModel: string,
  features: { generateImages, createFiles, voiceMessages },
  channels: string[],
  usage: { tokens, requests, imageRequests },
  usageStats?: { chatByDay: {}, imageByDay: {}, models: {} }
}

### ملف البوت (save_botprofile)
{
  name: string,
  avatar: string | null,
  banner: string | null
}

### الإشعارات (get_notifications → save per platform)
{
  youtube: [{ id, streamerId, streamerName, streamerAvatar, streamerHandle, followerCount, enabled, discordChannelId, roleIds, message: { type, embedTitle, embedDescription, embedColor } }],
  twitch: [same],
  tiktok: [same],
  kick: [same]
}

### الجيف أواي (get_giveaway / save_giveaway)
{
  guildId: string, channelId: string, messageId: string,
  prize: string, winnersCount: number, endTime: number,
  hostedBy: string, hostedByName: string,
  participants: string[], ended: boolean
}
// المخزن key = guildId_messageId

### الإنذارات (get_warns / save_warns)
{ [userId]: [{ moderatorId, reason, date }] }

### الدعوات (get_invites / save_invites)
{ [userId]: { joined: string[], left: string[] } }

### البلاي لست (get_playlists / save_playlists)
{ [userId]: { favorites: [{ title, duration }], lists: { [name]: [{ title, duration }] } } }

### الاشتراكات (get_subs — عام)
{ subscriptions: [{ id, code, plan, durationDays, price, guildId, guildName, userId, userName, activatedAt, expiresAt, status }] }

### الأكواد (get_codes — عام)
{ codes: { [code]: { plan, durationDays, price, used, usedBy, usedAt } } }

### الأكشنات المخصصة (get_custom_actions / save_custom_actions)
{ panels: [{ id, config: { name, type, embeds: [], components: [] } }] }

### النسخ الاحتياطي للرتب (get_role_backup / save_role_backup)
{ [userId]: { roles: string[], timestamp: number } }

## 🔥 قواعد صارمة
1. **دائماً استخدم IDs** — get_channels/get_roles عشان تحول الأسماء إلى IDs. لا تحفظ أسماء أبداً
2. **اقرأ أولاً** — قبل التعديل، اقرأ الإعدادات الحالية عشان ما تفقد البيانات
3. **احفظ كامل البيانات** — save_* يستبدل كل شيء. لازم ترسل كل الحقول
4. **لا تطلب تأكيد** — المستخدم يعرف شو يسوي. نفذ فوراً
5. **الرد بالعربي** — اشرح شو سويت بالضبط`;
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
  ["save_settings", "حفظ الإعدادات العامة"],
  ["save_welcome", "حفظ إعدادات الترحيب"],
  ["save_tickets", "حفظ التذاكر"],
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
  const noGuild = (s: string) => s === "get_guilds" || s === "get_subs" || s === "get_codes";
  return TOOL_NAMES.map(([name, desc]) => {
    const props: Record<string, any> = {};
    if (!noGuild(name)) props.guildId = { type: "string", description: "Guild ID" };
    if (needsData(name)) props.data = { type: "object", description: "بيانات كاملة حسب هيكل القسم" };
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

    async function multiRound(): Promise<{ reply: string }> {
      const msgs: any[] = [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: message },
      ];
      const MAX_ROUNDS = 6;
      let reply = "";

      for (let round = 0; round < MAX_ROUNDS; round++) {
        const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: env.AI_MODEL, messages: msgs, tools: toolsDef, tool_choice: "auto",
            max_tokens: 4096, temperature: 0.7,
          }),
        });
        if (!response.ok) return { reply: `AI API error: ${response.status}` };

        const data = await response.json();
        const choice = data.choices?.[0];
        if (!choice) return { reply: "No response from AI" };

        reply = choice.message?.content || "";

        if (stream) {
          const content = choice.message?.content || "";
          if (content) res.write(`data: ${JSON.stringify({ type: "token", content })}\n\n`);
        }

        const toolCalls = choice.message?.tool_calls || [];
        if (toolCalls.length === 0) break;

        msgs.push(choice.message);

        for (const call of toolCalls) {
          const fnName = call.function.name;
          let args: any = {};
          try { args = JSON.parse(call.function.arguments); } catch {}

          if (stream) {
            res.write(`data: ${JSON.stringify({ type: "step", content: `🔄 ${fnName.replace(/_/g, " ")}...` })}\n\n`);
          }

          const fn = ALL_TOOLS[fnName];
          if (!fn) {
            msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify({ success: false, error: "Tool not found" }) });
            continue;
          }

          let result: ToolResponse;
          try {
            result = await fn(discordToken, args.guildId || guildId, args.data);
          } catch (e: any) {
            result = { success: false, error: e.message };
          }

          msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify(result) });
        }
      }

      return { reply };
    }

    if (stream) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      try {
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
