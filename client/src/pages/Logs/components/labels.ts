// User-facing label dictionary for audit log fields.
// Designed so end users (not developers) can read what changed.
// Falls back gracefully to a humanized version of the key.

export type Lang = "en" | "ar";

interface KeyLabels {
  en: string;
  ar: string;
}

const KEY_LABELS: Record<string, KeyLabels> = {
  // Leveling
  xpRate: { en: "XP per message", ar: "نقاط الخبرة لكل رسالة" },
  cooldown: { en: "Cooldown (seconds)", ar: "فترة الانتظار (ثواني)" },
  levelUpMessage: { en: "Level-up message", ar: "رسالة الترقية" },
  levelUpChannel: { en: "Level-up channel", ar: "قناة الترقية" },
  stackRoles: { en: "Stack reward roles", ar: "تراكم رتب المكافآت" },
  noXpChannels: { en: "No-XP channels", ar: "قنوات بدون نقاط" },
  noXpRoles: { en: "No-XP roles", ar: "رتب بدون نقاط" },
  levelSetup: { en: "Leveling setup", ar: "إعدادات الترقية" },
  announceLevel: { en: "Announce level-ups", ar: "الإعلان عن الترقيات" },
  rewardRoles: { en: "Reward roles", ar: "رتب المكافآت" },
  dmEmbed: { en: "DM embed", ar: "رسالة خاصة" },
  // Character / persona
  personality: { en: "Personality", ar: "الشخصية" },
  chatModel: { en: "Chat model", ar: "نموذج المحادثة" },
  imageModel: { en: "Image model", ar: "نموذج الصور" },
  // Bot profile
  botName: { en: "Bot name", ar: "اسم البوت" },
  botAvatar: { en: "Bot avatar", ar: "صورة البوت" },
  // Notifications
  platform: { en: "Platform", ar: "المنصة" },
  channelId: { en: "Channel", ar: "القناة" },
  username: { en: "Username", ar: "اسم المستخدم" },
  message: { en: "Message", ar: "الرسالة" },
  enabled: { en: "Enabled", ar: "مفعّل" },
  // Permissions
  roleName: { en: "Role name", ar: "اسم الرتبة" },
  roleLevel: { en: "Role level", ar: "مستوى الرتبة" },
  permissions: { en: "Permissions", ar: "الصلاحيات" },
  // Welcome
  welcomeChannel: { en: "Welcome channel", ar: "قناة الترحيب" },
  welcomeMessage: { en: "Welcome message", ar: "رسالة الترحيب" },
  // Protection
  antiSpam: { en: "Anti-spam", ar: "مضاد السبام" },
  antiRaid: { en: "Anti-raid", ar: "مضاد الغارات" },
  antiLink: { en: "Anti-link", ar: "مضاد الروابط" },
  // Tickets
  ticketCategory: { en: "Ticket category", ar: "قسم التذاكر" },
  // General
  id: { en: "Identifier", ar: "المعرّف" },
  entryId: { en: "Entry", ar: "العنصر" },
  name: { en: "Name", ar: "الاسم" },
  description: { en: "Description", ar: "الوصف" },
  status: { en: "Status", ar: "الحالة" },
  type: { en: "Type", ar: "النوع" },
  value: { en: "Value", ar: "القيمة" },
  active: { en: "Active", ar: "نشط" },
  disabled: { en: "Disabled", ar: "معطّل" },
  action: { en: "Action", ar: "الإجراء" },
  trigger: { en: "Trigger", ar: "المُحفّز" },
  response: { en: "Response", ar: "الاستجابة" },
  config: { en: "Configuration", ar: "الإعدادات" },
  level: { en: "Level", ar: "المستوى" },
  xp: { en: "XP", ar: "نقاط الخبرة" },
  role: { en: "Role", ar: "الرتبة" },
  user: { en: "User", ar: "المستخدم" },
  guild: { en: "Server", ar: "السيرفر" },
  channel: { en: "Channel", ar: "القناة" },
  mode: { en: "Mode", ar: "الوضع" },
  language: { en: "Language", ar: "اللغة" },
  prefix: { en: "Prefix", ar: "البادئة" },
};

export function labelForKey(rawKey: string, lang: Lang): string {
  const k = rawKey.toLowerCase();
  // Direct hit
  if (KEY_LABELS[rawKey]) return KEY_LABELS[rawKey][lang];
  if (KEY_LABELS[k]) return KEY_LABELS[k][lang];
  // Sub-key (e.g. "levelSetup.xpRate" → "Leveling setup > XP per message")
  if (k.includes(".")) {
    const [parent, child] = k.split(".", 2);
    const parentLabel = labelForKey(parent, lang);
    const childLabel = labelForKey(child, lang);
    return `${parentLabel} › ${childLabel}`;
  }
  // CamelCase / snake_case → "Pretty Label"
  return rawKey
    .replace(/[_-]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => (lang === "ar" ? c : c.toUpperCase()));
}

const TRUE_WORDS: Record<Lang, string> = { en: "Enabled", ar: "مفعّل" };
const FALSE_WORDS: Record<Lang, string> = { en: "Disabled", ar: "معطّل" };

export function humanizeValue(v: any, lang: Lang): string {
  if (v === null || v === undefined) {
    return lang === "ar" ? "فارغ" : "Empty";
  }
  if (typeof v === "boolean") {
    return v ? TRUE_WORDS[lang] : FALSE_WORDS[lang];
  }
  if (typeof v === "number") {
    return v.toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
  }
  if (typeof v === "string") {
    return v;
  }
  if (Array.isArray(v)) {
    if (v.length === 0) return lang === "ar" ? "لا شيء" : "None";
    if (v.every((x) => typeof x !== "object" || x === null)) {
      return v
        .map((x) => humanizeValue(x, lang))
        .join(lang === "ar" ? "، " : ", ");
    }
    return lang === "ar"
      ? `${v.length} عنصر`
      : `${v.length} item${v.length === 1 ? "" : "s"}`;
  }
  if (v instanceof Date) {
    return v.toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
  }
  if (typeof v === "object") {
    const entries = Object.entries(v);
    if (entries.length === 0) return lang === "ar" ? "فارغ" : "Empty";
    return lang === "ar"
      ? `${entries.length} إعداد`
      : `${entries.length} setting${entries.length === 1 ? "" : "s"}`;
  }
  return String(v);
}
