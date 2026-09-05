// User-facing narrations for audit log changes.
// Each entry turns (key, before, after) into plain-language sentences
// so end users understand exactly what changed without reading code.

export type Lang = "en" | "ar";

type Narrator = (b: any, a: any, lang: Lang) => string[] | null;

const NARRATORS: Record<string, Narrator> = {
  enabled: (b, a, lang) => {
    if (typeof a !== "boolean" && typeof b !== "boolean") return null;
    if (a === true && b === false)
      return [lang === "ar" ? "تم تفعيل الإعداد" : "Setting was enabled"];
    if (a === false && b === true)
      return [lang === "ar" ? "تم تعطيل الإعداد" : "Setting was disabled"];
    return null;
  },
  xpRate: (b, a, lang) => {
    if (typeof a !== "number") return null;
    const from = typeof b === "number" ? b : null;
    return [
      from === null
        ? lang === "ar"
          ? `نقاط الخبرة لكل رسالة أصبحت ${a}`
          : `XP per message is now ${a}`
        : lang === "ar"
        ? `نقاط الخبرة لكل رسالة تغيرت من ${from} إلى ${a}`
        : `XP per message changed from ${from} to ${a}`,
    ];
  },
  cooldown: (b, a, lang) => {
    if (typeof a !== "number") return null;
    const from = typeof b === "number" ? b : null;
    return [
      from === null
        ? lang === "ar"
          ? `فترة الانتظار أصبحت ${a} ثانية`
          : `Cooldown is now ${a} seconds`
        : lang === "ar"
        ? `فترة الانتظار تغيرت من ${from} ثانية إلى ${a} ثانية`
        : `Cooldown changed from ${from}s to ${a}s`,
    ];
  },
  levelUpMessage: (b, a, lang) => {
    if (typeof a !== "string") return null;
    const preview = a.length > 60 ? a.slice(0, 60) + "…" : a;
    return [
      lang === "ar"
        ? `رسالة الترقية أصبحت: «${preview}»`
        : `Level-up message is now: "${preview}"`,
    ];
  },
  levelUpChannel: (b, a, lang) => {
    if (typeof a !== "string" && typeof b !== "string") return null;
    if (typeof a === "string" && (!b || b === null))
      return [
        lang === "ar" ? "تم اختيار قناة الترقية" : "Level-up channel was set",
      ];
    return [
      lang === "ar"
        ? `قناة الترقية تغيرت من ${b ?? "—"} إلى ${a}`
        : `Level-up channel changed from ${b ?? "—"} to ${a}`,
    ];
  },
  announceLevel: (b, a, lang) => {
    if (typeof a !== "boolean") return null;
    return [
      a
        ? lang === "ar"
          ? "تم تفعيل الإعلان عن الترقيات"
          : "Level-up announcements were enabled"
        : lang === "ar"
        ? "تم تعطيل الإعلان عن الترقيات"
        : "Level-up announcements were disabled",
    ];
  },
  rewardRoles: (b, a, lang) => {
    if (!Array.isArray(a)) return null;
    if (a.length === 0)
      return [lang === "ar" ? "تم حذف كل رتب المكافآت" : "All reward roles were removed"];
    return [
      lang === "ar"
        ? `تم تحديث رتب المكافآت (${a.length} رتبة)`
        : `Reward roles updated (${a.length} role${a.length === 1 ? "" : "s"})`,
    ];
  },
  noXpChannels: (b, a, lang) => {
    if (!Array.isArray(a)) return null;
    if (a.length === 0)
      return [lang === "ar" ? "لم تعد هناك قنوات محظورة من الخبرة" : "No-XP channel list is now empty"];
    return [
      lang === "ar"
        ? `القنوات المحظورة من الخبرة: ${a.length} قناة`
        : `Channels blocked from earning XP: ${a.length}`,
    ];
  },
  noXpRoles: (b, a, lang) => {
    if (!Array.isArray(a)) return null;
    if (a.length === 0)
      return [lang === "ar" ? "لم تعد هناك رتب محظورة من الخبرة" : "No-XP role list is now empty"];
    return [
      lang === "ar"
        ? `الرتب المحظورة من الخبرة: ${a.length} رتبة`
        : `Roles blocked from earning XP: ${a.length}`,
    ];
  },
  botName: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [
      lang === "ar"
        ? `اسم البوت أصبح «${a}»`
        : `Bot name is now "${a}"`,
    ];
  },
  botAvatar: (b, a, lang) => {
    if (typeof a !== "string" && typeof a !== "object") return null;
    return [lang === "ar" ? "تم تحديث صورة البوت" : "Bot avatar was updated"];
  },
  personality: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? "تم تحديث شخصية البوت" : "Bot personality was updated"];
  },
  chatModel: (b, a, lang) => {
    if (typeof a !== "string") return null;
    const from = typeof b === "string" ? b : null;
    return [
      from
        ? lang === "ar"
          ? `نموذج المحادثة تغير من ${from} إلى ${a}`
          : `Chat model changed from ${from} to ${a}`
        : lang === "ar"
        ? `نموذج المحادثة: ${a}`
        : `Chat model: ${a}`,
    ];
  },
  imageModel: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? `نموذج توليد الصور: ${a}` : `Image model: ${a}`];
  },
  platform: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? `المنصة: ${a}` : `Platform: ${a}`];
  },
  channelId: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? `القناة: ${a}` : `Channel: ${a}`];
  },
  message: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? `الرسالة: «${a}»` : `Message: "${a}"`];
  },
  roleName: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? `اسم الرتبة: ${a}` : `Role name: ${a}`];
  },
  roleLevel: (b, a, lang) => {
    if (typeof a !== "number") return null;
    return [lang === "ar" ? `مستوى الرتبة: ${a}` : `Role level: ${a}`];
  },
  permissions: (b, a, lang) => {
    if (!Array.isArray(a)) return null;
    if (a.length === 0)
      return [lang === "ar" ? "تم إزالة كل الصلاحيات" : "All permissions were removed"];
    return [
      lang === "ar"
        ? `الصلاحيات: ${a.length} صلاحية`
        : `Permissions: ${a.length} granted`,
    ];
  },
  welcomeChannel: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? `قناة الترحيب: ${a}` : `Welcome channel: ${a}`];
  },
  welcomeMessage: (b, a, lang) => {
    if (typeof a !== "string") return null;
    return [lang === "ar" ? "تم تحديث رسالة الترحيب" : "Welcome message was updated"];
  },
  antiSpam: (b, a, lang) => {
    if (typeof a === "boolean")
      return [
        a
          ? lang === "ar"
            ? "تم تفعيل مضاد السبام"
            : "Anti-spam was enabled"
          : lang === "ar"
          ? "تم تعطيل مضاد السبام"
          : "Anti-spam was disabled",
      ];
    return [lang === "ar" ? "تم تحديث إعدادات مضاد السبام" : "Anti-spam settings updated"];
  },
  antiRaid: (b, a, lang) => {
    if (typeof a === "boolean")
      return [
        a
          ? lang === "ar"
            ? "تم تفعيل مضاد الغارات"
            : "Anti-raid was enabled"
          : lang === "ar"
          ? "تم تعطيل مضاد الغارات"
          : "Anti-raid was disabled",
      ];
    return [lang === "ar" ? "تم تحديث إعدادات مضاد الغارات" : "Anti-raid settings updated"];
  },
  antiLink: (b, a, lang) => {
    if (typeof a === "boolean")
      return [
        a
          ? lang === "ar"
            ? "تم تفعيل مضاد الروابط"
            : "Anti-link was enabled"
          : lang === "ar"
          ? "تم تعطيل مضاد الروابط"
          : "Anti-link was disabled",
      ];
    return [lang === "ar" ? "تم تحديث إعدادات مضاد الروابط" : "Anti-link settings updated"];
  },
  ticketCategory: (b, a, lang) => {
    if (typeof a === "string" || typeof a === "number")
      return [lang === "ar" ? `قسم التذاكر: ${a}` : `Ticket category: ${a}`];
    return [lang === "ar" ? "تم تحديث إعدادات التذاكر" : "Ticket settings updated"];
  },
};

const KEY_LABELS: Record<string, { en: string; ar: string }> = {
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
  personality: { en: "Personality", ar: "الشخصية" },
  chatModel: { en: "Chat model", ar: "نموذج المحادثة" },
  imageModel: { en: "Image model", ar: "نموذج الصور" },
  botName: { en: "Bot name", ar: "اسم البوت" },
  botAvatar: { en: "Bot avatar", ar: "صورة البوت" },
  platform: { en: "Platform", ar: "المنصة" },
  channelId: { en: "Channel", ar: "القناة" },
  username: { en: "Username", ar: "اسم المستخدم" },
  message: { en: "Message", ar: "الرسالة" },
  enabled: { en: "Enabled", ar: "مفعّل" },
  roleName: { en: "Role name", ar: "اسم الرتبة" },
  roleLevel: { en: "Role level", ar: "مستوى الرتبة" },
  permissions: { en: "Permissions", ar: "الصلاحيات" },
  welcomeChannel: { en: "Welcome channel", ar: "قناة الترحيب" },
  welcomeMessage: { en: "Welcome message", ar: "رسالة الترحيب" },
  antiSpam: { en: "Anti-spam", ar: "مضاد السبام" },
  antiRaid: { en: "Anti-raid", ar: "مضاد الغارات" },
  antiLink: { en: "Anti-link", ar: "مضاد الروابط" },
  ticketCategory: { en: "Ticket category", ar: "قسم التذاكر" },
  id: { en: "Identifier", ar: "المعرّف" },
  entryId: { en: "Entry", ar: "العنصر" },
  name: { en: "Name", ar: "الاسم" },
  description: { en: "Description", ar: "الوصف" },
  status: { en: "Status", ar: "الحالة" },
  type: { en: "Type", ar: "النوع" },
  value: { en: "Value", ar: "القيمة" },
  active: { en: "Active", ar: "نشط" },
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
  if (KEY_LABELS[rawKey]) return KEY_LABELS[rawKey][lang];
  const k = rawKey.toLowerCase();
  if (KEY_LABELS[k]) return KEY_LABELS[k][lang];
  if (k.includes(".")) {
    const [parent, child] = k.split(".", 2);
    return `${labelForKey(parent, lang)} › ${labelForKey(child, lang)}`;
  }
  const pretty = rawKey
    .replace(/[_-]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c);
  return pretty;
}

export function narrateChange(
  rawKey: string,
  before: any,
  after: any,
  lang: Lang
): string[] | null {
  const fn = NARRATORS[rawKey] || NARRATORS[rawKey.toLowerCase()];
  if (fn) {
    const out = fn(before, after, lang);
    if (out && out.length) return out;
  }
  // Generic fallback: describe type-aware change
  if (before === undefined || before === null) {
    if (after === undefined || after === null) return null;
    return [
      lang === "ar"
        ? `تم تعيين ${labelForKey(rawKey, lang)} إلى ${formatValue(after, lang)}`
        : `${labelForKey(rawKey, lang)} was set to ${formatValue(after, lang)}`,
    ];
  }
  if (after === undefined || after === null) {
    return [
      lang === "ar"
        ? `تم مسح ${labelForKey(rawKey, lang)}`
        : `${labelForKey(rawKey, lang)} was cleared`,
    ];
  }
  if (JSON.stringify(before) === JSON.stringify(after)) {
    return [
      lang === "ar"
        ? `${labelForKey(rawKey, lang)} بدون تغيير`
        : `${labelForKey(rawKey, lang)} unchanged`,
    ];
  }
  return [
    lang === "ar"
      ? `${labelForKey(rawKey, lang)} تغير من «${formatValue(before, lang)}» إلى «${formatValue(after, lang)}»`
      : `${labelForKey(rawKey, lang)} changed from "${formatValue(before, lang)}" to "${formatValue(after, lang)}"`,
  ];
}

// Group narrators — turn a whole config object into one short sentence
// listing only the things that actually changed, so the popover stays compact.
const GROUP_NARRATORS: Record<string, (b: any, a: any, lang: Lang) => string[] | null> = {
  levelSetup: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Leveling settings updated",
    ar: "تم تحديث إعدادات الترقية",
  }),
  config: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Configuration updated",
    ar: "تم تحديث الإعدادات",
  }),
  settings: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Settings updated",
    ar: "تم تحديث الإعدادات",
  }),
  applications: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Applications updated",
    ar: "تم تحديث الإعدادات",
  }),
  customMessages: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Custom messages updated",
    ar: "تم تحديث الرسائل المخصصة",
  }),
  scheduler: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Scheduler updated",
    ar: "تم تحديث المهام المجدولة",
  }),
  autoSystems: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Auto-systems updated",
    ar: "تم تحديث الأنظمة التلقائية",
  }),
  protection: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Protection updated",
    ar: "تم تحديث إعدادات الحماية",
  }),
  logs: (b, a, lang) => summarizeConfig(b, a, lang, {
    en: "Logging updated",
    ar: "تم تحديث إعدادات السجلات",
  }),
};

function summarizeConfig(
  before: any,
  after: any,
  lang: Lang,
  fallback: { en: string; ar: string }
): string[] | null {
  if (!after || typeof after !== "object") return null;
  const b = before && typeof before === "object" ? before : null;
  const changedKeys: string[] = [];
  if (b) {
    for (const k of Object.keys(after)) {
      if (JSON.stringify(b[k]) !== JSON.stringify(after[k])) {
        changedKeys.push(labelForKey(k, lang));
      }
    }
  }
  const header = lang === "ar" ? fallback.ar : fallback.en;
  if (!b) {
    return [header];
  }
  if (changedKeys.length === 0) {
    return [lang === "ar" ? "لم تتغير أي قيمة" : "Nothing actually changed"];
  }
  if (changedKeys.length <= 3) {
    return [
      lang === "ar"
        ? `${header}: ${changedKeys.join("، ")}`
        : `${header}: ${changedKeys.join(", ")}`,
    ];
  }
  return [
    lang === "ar"
      ? `${header}: ${changedKeys.length} إعداد تغير`
      : `${header}: ${changedKeys.length} setting${changedKeys.length === 1 ? "" : "s"} changed`,
  ];
}

export function narrateGroup(
  rawKey: string,
  before: any,
  after: any,
  lang: Lang
): string[] | null {
  const fn = GROUP_NARRATORS[rawKey] || GROUP_NARRATORS[rawKey.toLowerCase()];
  if (fn) return fn(before, after, lang);
  return null;
}

const MAX_INLINE = 60;
function formatValue(v: any, lang: Lang): string {
  if (v === null || v === undefined) return lang === "ar" ? "فارغ" : "empty";
  if (typeof v === "boolean") return v ? (lang === "ar" ? "مفعّل" : "enabled") : (lang === "ar" ? "معطّل" : "disabled");
  if (typeof v === "number") return String(v);
  if (typeof v === "string") {
    return v.length > MAX_INLINE ? v.slice(0, MAX_INLINE) + "…" : v;
  }
  if (Array.isArray(v)) {
    return lang === "ar" ? `${v.length} عنصر` : `${v.length} item${v.length === 1 ? "" : "s"}`;
  }
  if (v instanceof Date) return v.toLocaleDateString();
  return lang === "ar" ? "إعداد" : "setting";
}
