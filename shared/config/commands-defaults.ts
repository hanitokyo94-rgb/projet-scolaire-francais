// Commands system — shared typed catalog + defaults + deep merge.
// A per-guild slash-command management layer: each command ships with a
// default entry (category, description, aliases) and every guild can
// override enabled state, aliases, role/channel gates, auto-delete
// behavior, cooldown and the extra Discord permission required.
// Stored as one jsonb document per guild (key "commands_settings") —
// same pattern as streak_settings / color_roles_settings.

export type CommandCategory =
  | "moderation"
  | "utility"
  | "leveling"
  | "music"
  | "islamic";

export interface CommandAutoDelete {
  deleteInvoker: boolean;
  deleteOriginal: boolean;
  deleteReply: boolean;
  deleteReplyAfterSeconds: number;
}

export interface QuranCommandSettings {
  embedColor: string;
  defaultSurah: number;
  showTafsirButton: boolean;
  showReciterButton: boolean;
  maxAyahsPerMessage: number;
  discordAudioMode: "link" | "voice";
}

export interface CommandSettingsEntry {
  id: string;
  name: string;
  description: string;
  descriptionAr: string;
  category: CommandCategory;
  enabled: boolean;
  aliases: string[];
  disabledRoles: string[];
  enabledRoles: string[];
  disabledChannels: string[];
  enabledChannels: string[];
  autoDelete: CommandAutoDelete;
  cooldownSeconds: number;
  requiredPermission: string; // "" = none
  // Chat-triggered runs (alias / prefix paths): when true the bot's response is
  // a Discord reply to the invoking message; when false it is sent standalone.
  // Slash responses always reference the interaction (Discord native).
  replyToInvocation: boolean;
  usage7d: number;
  usage30d: number;
  islamicSettings?: QuranCommandSettings;
}

export interface CommandsSettings {
  updatedAt?: string;
  commands: CommandSettingsEntry[];
}

const DEFAULT_COMMANDS: Array<
  Pick<CommandSettingsEntry, "id" | "name" | "description" | "descriptionAr" | "category"> & {
    defaultAliases?: string[];
  }
> = [
  { id: "ban", name: "ban", description: "Ban a member from the server", descriptionAr: "حظر عضو من السيرفر", category: "moderation" },
  { id: "kick", name: "kick", description: "Kick a member from the server", descriptionAr: "طرد عضو من السيرفر", category: "moderation" },
  { id: "timeout", name: "timeout", description: "Temporarily mute a member", descriptionAr: "كتم عضو مؤقتاً", category: "moderation" },
  { id: "warn", name: "warn", description: "Warn a member with a reason", descriptionAr: "تحذير عضو مع السبب", category: "moderation" },
  { id: "purge", name: "purge", description: "Bulk delete messages in a channel", descriptionAr: "حذف الرسائل بالجملة من قناة", category: "moderation" },
  { id: "clear", name: "clear", description: "Clear messages in a channel", descriptionAr: "مسح الرسائل من القناة", category: "moderation" },
  { id: "slowmode", name: "slowmode", description: "Set channel slowmode delay", descriptionAr: "ضبط وضع البطء للقناة", category: "moderation" },
  { id: "server", name: "server", description: "Show server information", descriptionAr: "عرض معلومات السيرفر", category: "utility" },
  { id: "user", name: "user", description: "Show member information", descriptionAr: "عرض معلومات العضو", category: "utility" },
  { id: "avatar", name: "avatar", description: "Show a member's avatar", descriptionAr: "عرض صورة العضو", category: "utility" },
  { id: "poll", name: "poll", description: "Create a reaction poll", descriptionAr: "إنشاء تصويت بالتفاعلات", category: "utility" },
  { id: "remind", name: "remind", description: "Set a personal reminder", descriptionAr: "تعيين تذكير شخصي", category: "utility" },
  { id: "embed", name: "embed", description: "Send a custom embed message", descriptionAr: "إرسال رسالة مدمجة مخصصة", category: "utility" },
  { id: "rank", name: "rank", description: "Show your level card", descriptionAr: "عرض بطاقة المستوى", category: "leveling" },
  { id: "leaderboard", name: "leaderboard", description: "Show the server leaderboard", descriptionAr: "عرض لوحة صدارة السيرفر", category: "leveling" },
  { id: "profile", name: "profile", description: "Render a canvas-drawn profile (rank) card as PNG", descriptionAr: "بطاقة بروفايل (Rank Card) مرسومة بالكامل", category: "leveling", defaultAliases: ["بروفايل", "بروفايلي", "بروفيل", "profilecard", "profile-card"] },
  { id: "play", name: "play", description: "Play a track or playlist", descriptionAr: "تشغيل مقطع أو قائمة تشغيل", category: "music" },
  { id: "skip", name: "skip", description: "Skip the current track", descriptionAr: "تخطي المقطع الحالي", category: "music" },
  { id: "queue", name: "queue", description: "Show the music queue", descriptionAr: "عرض قائمة الموسيقى", category: "music" },
  { id: "unban", name: "unban", description: "Unban a user by their ID", descriptionAr: "رفع الحظر عن مستخدم بالمعرف", category: "moderation" },
  { id: "untimeout", name: "untimeout", description: "Remove a member's timeout", descriptionAr: "إزالة الكتم المؤقت عن عضو", category: "moderation" },
  { id: "lock", name: "lock", description: "Lock the current channel", descriptionAr: "قفل القناة الحالية", category: "moderation" },
  { id: "unlock", name: "unlock", description: "Unlock the current channel", descriptionAr: "فتح القناة المقفولة", category: "moderation" },
  { id: "addrole", name: "addrole", description: "Add a role to a member", descriptionAr: "إضافة رتبة لعضو", category: "moderation" },
  { id: "removerole", name: "removerole", description: "Remove a role from a member", descriptionAr: "سحب رتبة من عضو", category: "moderation" },
  { id: "nick", name: "nick", description: "Change the bot's nickname", descriptionAr: "تغيير اسم البوت المستعار", category: "moderation" },
  { id: "say", name: "say", description: "Send a message as the bot", descriptionAr: "إرسال رسالة بوصف البوت", category: "utility" },
  { id: "botinfo", name: "botinfo", description: "Show bot information", descriptionAr: "عرض معلومات البوت", category: "utility" },
  { id: "help", name: "help", description: "List available commands", descriptionAr: "عرض الأوامر المتاحة", category: "utility" },
  { id: "open", name: "open", description: "Open a support ticket", descriptionAr: "فتح تذكرة دعم", category: "utility" },
  { id: "quran", name: "quran", description: "Read and listen to the Holy Quran with navigation, audio, tafsir and bookmarks", descriptionAr: "قراءة واستماع للقرآن الكريم مع التفسير والتنقل بين السور", category: "islamic" },
  { id: "invite", name: "invite", description: "Show your or another member's invite statistics", descriptionAr: "عرض إحصائيات دعواتك أو دعوات عضو آخر", category: "utility", defaultAliases: ["invites", "دعوات", "دعواتي", "انفايت"] },
  { id: "invites-leaderboard", name: "invites-leaderboard", description: "Show the top inviters leaderboard in the server", descriptionAr: "عرض لوحة صدارة متصدري الدعوات في السيرفر", category: "utility", defaultAliases: ["invite-leaderboard", "invite-leadrobord", "invites-lb", "top-invites", "متصدري-الدعوات", "توب-دعوات", "توب-انفايت"] },
];

export const DEFAULT_PERMISSION_OPTIONS = [
  "",
  "Administrator",
  "ManageGuild",
  "ManageRoles",
  "ManageChannels",
  "ManageMessages",
  "ModerateMembers",
  "KickMembers",
  "BanMembers",
  "MuteMembers",
];

export function defaultCommandsSettings(): CommandsSettings {
  return {
    commands: DEFAULT_COMMANDS.map((c) => ({
      ...c,
      enabled: true,
      aliases: c.defaultAliases ? [...c.defaultAliases] : [],
      disabledRoles: [],
      enabledRoles: [],
      disabledChannels: [],
      enabledChannels: [],
      autoDelete: {
        deleteInvoker: false,
        deleteOriginal: false,
        deleteReply: false,
        deleteReplyAfterSeconds: 10,
      },
      cooldownSeconds: 3,
      requiredPermission: "",
      replyToInvocation: true,
      usage7d: 0,
      usage30d: 0,
      // Islamic command extra settings (only relevant for id === "quran")
      islamicSettings: c.category === "islamic" ? {
        embedColor: "#10b981",
        defaultSurah: 1,
        showTafsirButton: true,
        showReciterButton: true,
        maxAyahsPerMessage: 5,
        discordAudioMode: "link" as "link" | "voice",
      } : undefined,
    })),
  };
}

const CATEGORY_SET = new Set([
  "moderation", "utility", "leveling", "music",
]);

/** Merge stored overrides over the built-in catalog (order/name stable). */
export function mergeCommandsSettings(stored: any): CommandsSettings {
  const base = defaultCommandsSettings();
  const storedList: any[] = Array.isArray(stored?.commands) ? stored.commands : [];
  const byId = new Map(storedList.map((c: any) => [String(c?.id), c]));
  const commands = base.commands.map((def) => {
    const over = byId.get(def.id);
    if (!over || typeof over !== "object") return def;
    return {
      ...def,
      enabled: typeof over.enabled === "boolean" ? over.enabled : def.enabled,
      aliases: Array.isArray(over.aliases) && over.aliases.length > 0
        ? over.aliases.filter((a: any) => typeof a === "string").slice(0, 20)
        : (def.aliases || []),
      disabledRoles: Array.isArray(over.disabledRoles) ? over.disabledRoles.slice(0, 50) : [],
      enabledRoles: Array.isArray(over.enabledRoles) ? over.enabledRoles.slice(0, 50) : [],
      disabledChannels: Array.isArray(over.disabledChannels) ? over.disabledChannels.slice(0, 100) : [],
      enabledChannels: Array.isArray(over.enabledChannels) ? over.enabledChannels.slice(0, 100) : [],
      autoDelete: {
        deleteInvoker: !!over.autoDelete?.deleteInvoker,
        deleteOriginal: !!over.autoDelete?.deleteOriginal,
        deleteReply: !!over.autoDelete?.deleteReply,
        deleteReplyAfterSeconds: Math.max(1, Math.min(3600, Number(over.autoDelete?.deleteReplyAfterSeconds) || 10)),
      },
      cooldownSeconds: Math.max(0, Math.min(3600, Number(over.cooldownSeconds ?? 3))),
      requiredPermission: typeof over.requiredPermission === "string" && (CATEGORY_SET.has(over.requiredPermission) ? "" : over.requiredPermission) || "",
      replyToInvocation: typeof over.replyToInvocation === "boolean" ? over.replyToInvocation : true,
      usage7d: Math.max(0, Number(over.usage7d) || 0),
      usage30d: Math.max(0, Number(over.usage30d) || 0),
      islamicSettings: def.islamicSettings ? {
        embedColor: typeof over.islamicSettings?.embedColor === "string" ? over.islamicSettings.embedColor : def.islamicSettings.embedColor,
        defaultSurah: Number(over.islamicSettings?.defaultSurah) || def.islamicSettings.defaultSurah,
        showTafsirButton: typeof over.islamicSettings?.showTafsirButton === "boolean" ? over.islamicSettings.showTafsirButton : def.islamicSettings.showTafsirButton,
        showReciterButton: typeof over.islamicSettings?.showReciterButton === "boolean" ? over.islamicSettings.showReciterButton : def.islamicSettings.showReciterButton,
        maxAyahsPerMessage: Number(over.islamicSettings?.maxAyahsPerMessage) || def.islamicSettings.maxAyahsPerMessage,
        discordAudioMode: (over.islamicSettings?.discordAudioMode === "voice" ? "voice" : "link") as "link" | "voice",
      } : undefined,
    };
  });
  return { updatedAt: stored?.updatedAt, commands };
}
