// ─── Config shape ───────────────────────────────────────────────────────
export interface LogConfig {
  enabled: boolean;
  webhookMode: boolean;
  ignoreBots: boolean;
  embedStyle: string;
  verbosity: string;
  timeFormat: string;
  locale: string;
  showAdvancedChannels: boolean;
  channels: Record<string, string | null>;
  events: Record<string, boolean>;
  ignoredChannels: string[];
  ignoredRoles: string[];
}

// Per-category default channel targets (basic mapping mode).
export const CHANNEL_CATEGORY_KEYS = ["members", "messages", "voice", "server", "automod"] as const;

// Every individual event that can be toggled / channel-overridden.
export const EVENT_KEYS = [
  "memberJoin", "memberLeave", "memberUpdate", "memberBan", "memberUnban", "memberTimeout", "memberBoost", "avatarChange",
  "messageDelete", "messageEdit", "messageDeleteBulk", "attachmentLog",
  "voiceJoin", "voiceLeave", "voiceMove", "voiceMuteDeafen", "voiceStreaming",
  "channelCreate", "channelDelete", "channelUpdate",
  "roleCreate", "roleDelete", "roleUpdate",
  "emojiUpdate", "inviteLog", "webhookLog", "guildUpdate", "automodLog", "applicationLog",
] as const;

// Text/announcement/thread/forum channel types this page targets.
export const SERVERLOGS_CHANNEL_TYPES = [0, 5, 10, 11, 12, 15];

export const defaultLogConfig: LogConfig = {
  enabled: false,
  webhookMode: false,
  ignoreBots: true,
  embedStyle: "modern",
  verbosity: "standard",
  timeFormat: "12h",
  locale: "ar",
  showAdvancedChannels: false,
  channels: {},
  events: Object.fromEntries(EVENT_KEYS.map((k) => [k, true])),
  ignoredChannels: [],
  ignoredRoles: [],
};

// Coerce a stored (possibly legacy/partial) payload into a fully-populated
// config so the render layer never guards with `|| []` / `|| {}`.
export function normalizeLogConfig(raw: Partial<LogConfig> | null | undefined): LogConfig {
  const arr = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);
  return {
    ...defaultLogConfig,
    ...raw,
    channels: { ...(raw?.channels ?? {}) },
    events: { ...defaultLogConfig.events, ...(raw?.events ?? {}) },
    ignoredChannels: arr(raw?.ignoredChannels),
    ignoredRoles: arr(raw?.ignoredRoles),
  };
}

// ─── Presets ─────────────────────────────────────────────────────────────
export interface LogPreset {
  key: string;
  apply: (config: LogConfig) => LogConfig;
}

export const LOG_PRESETS: LogPreset[] = [
  {
    key: "gaming",
    apply: (c) => ({
      ...c, ignoreBots: true, webhookMode: false, embedStyle: "modern", verbosity: "standard",
      events: { ...c.events, memberJoin: true, memberLeave: true, memberBan: true, memberTimeout: true, voiceJoin: true, voiceLeave: true, voiceMove: true, automodLog: true, messageDelete: false, messageEdit: false },
    }),
  },
  {
    key: "community",
    apply: (c) => ({
      ...c, ignoreBots: true, webhookMode: true, embedStyle: "modern", verbosity: "standard",
      events: { ...c.events, memberJoin: true, memberLeave: true, memberBan: true, memberUnban: true, memberTimeout: true, messageDelete: true, messageEdit: true, messageDeleteBulk: true, voiceJoin: true, voiceLeave: true, voiceMove: true, automodLog: true },
    }),
  },
  {
    key: "support",
    apply: (c) => ({
      ...c, ignoreBots: true, webhookMode: false, embedStyle: "modern", verbosity: "verbose",
      events: { ...c.events, messageDelete: true, messageEdit: true, messageDeleteBulk: true, attachmentLog: true, roleUpdate: true, channelUpdate: true, memberTimeout: true },
    }),
  },
  {
    key: "minimal",
    apply: (c) => ({
      ...c, ignoreBots: true, webhookMode: false, embedStyle: "compact", verbosity: "minimal",
      events: { ...Object.fromEntries(EVENT_KEYS.map((k) => [k, false])), memberBan: true, memberJoin: true, memberLeave: true, memberTimeout: true, messageDelete: true },
    }),
  },
];

export const EMBED_STYLE_OPTIONS = [
  { value: "modern", label: "Modern (Default)" },
  { value: "compact", label: "Compact" },
  { value: "classic", label: "Classic" },
  { value: "minimal", label: "Minimal" },
];
export const VERBOSITY_OPTIONS = [
  { value: "minimal", label: "Minimal" },
  { value: "standard", label: "Standard (Default)" },
  { value: "verbose", label: "Verbose (All details)" },
];
export const TIME_FORMAT_OPTIONS = [
  { value: "12h", label: "12-Hour format (AM/PM)" },
  { value: "24h", label: "24-Hour format" },
  { value: "relative", label: "Relative to now" },
];
export const LOCALE_OPTIONS = [
  { value: "ar", label: "العربية (Arabic)" },
  { value: "en", label: "English (US)" },
  { value: "fr", label: "Français (French)" },
];

// ─── i18n dictionary (lifted out of the component) ────────────────────────
export const SERVERLOGS_I18N = {
  ar: {
    title: "سجلات السيرفر (Discord Logger)",
    desc: "سجل متكامل لأحداث السيرفر (دخول/خروج الأعضاء، حذف وتعديل الرسائل، الصوتيات، وتعديلات الرتب والقنوات) يرسل مباشرة لقنوات ديسكورد محددة.",
    saveSuccess: "تم حفظ إعدادات السجلات بنجاح!",
    loadFailed: "فشل تحميل إعدادات السجلات",
    testSuccess: "تم إرسال لوج تجريبي بنجاح! تحقق من قنوات ديسكورد المحددة.",
    testFailed: "فشل إرسال اللوج التجريبي.",
    masterToggle: "تفعيل نظام السجلات",
    masterToggleDesc: "تشغيل أو إيقاف السجلات في السيرفر بالكامل.",
    tabs: { general: "الإعدادات العامة", channels: "تحديد القنوات", events: "الأحداث واللوجات", ignores: "الاستثناءات", presets: "القوالب الجاهزة", health: "حالة النظام" },
    general: { ignoreBots: "تجاهل البوتات (Ignore Bots)", ignoreBotsDesc: "عدم تسجيل أي إجراءات تتم بواسطة بوتات أو تستهدف بوتات.", webhookMode: "إرسال عبر الويب هوك (Webhook Mode)", webhookModeDesc: "استخدام الويب هوك بدلاً من البوت العادي لإرسال الرسائل لسرعة أكبر وشكل مخصص.", embedStyle: "شكل الرسالة (Embed Style)", verbosity: "مستوى التفاصيل (Verbosity)", locale: "لغة اللوج (Log Language)", timeFormat: "تنسيق الوقت", dateFormat: "تنسيق التاريخ" },
    channels: { desc: "حدد القناة المناسبة لكل فئة من اللوجات.", members: "لوج الأعضاء", membersDesc: "دخول وخروج الأعضاء، تغيير الاسم المستعار، وتعديلات الرتب الخاصة بالعضو.", messages: "لوج الرسائل", messagesDesc: "تعديل وحذف الرسائل، وحذف الرسائل الجماعي (Bulk Delete).", voice: "لوج الصوتيات (Voice)", voiceDesc: "دخول وخروج والتنقل بين الرومات الصوتية، ومدة الإقامة بالروم.", server: "لوج تعديلات السيرفر", serverDesc: "إنشاء وحذف وتعديل القنوات والرتب، وتحديثات سيرفر ديسكورد.", automod: "لوج الحماية والتأديب", automodDesc: "التايم أوت (Timeout)، وتنبيهات الـ AutoMod والويب هوكس." },
    events: { desc: "اختر الأحداث الفردية التي ترغب في تسجيلها.", memberJoin: "دخول عضو جديد", memberLeave: "خروج عضو", memberUpdate: "تغيير الاسم المستعار ورتب العضو", memberBan: "حظر عضو (Ban)", memberUnban: "فك حظر عضو", memberTimeout: "إعطاء تايم أوت / إزالته", memberBoost: "دعم السيرفر (Boost) بداية/توقف", avatarChange: "تغيير الصورة الشخصية (Avatar)", messageDelete: "حذف رسالة", messageEdit: "تعديل رسالة", messageDeleteBulk: "حذف رسائل جماعي", attachmentLog: "تسجيل المرفقات والصور", voiceJoin: "دخول روم صوتي", voiceLeave: "خروج من روم صوتي", voiceMove: "التنقل بين الرومات", voiceMuteDeafen: "ميوت / ديفن من السيرفر", voiceStreaming: "البث التلفزيوني أو الكاميرا", channelCreate: "إنشاء قناة", channelDelete: "حذف قناة", channelUpdate: "تعديل قناة (الاسم، صلاحيات)", roleCreate: "إنشاء رتبة", roleDelete: "حذف رتبة", roleUpdate: "تعديل رتبة (صلاحيات، لون)", emojiUpdate: "الإيموجي والملصقات (إضافة، حذف، تعديل)", inviteLog: "إنشاء وحذف روابط الدعوة", webhookLog: "إنشاء وحذف الويب هوك", guildUpdate: "إعدادات السيرفر (الاسم، الصورة، الفانيتي، البوست)", automodLog: "تنفيذ قواعد AutoMod", applicationLog: "قرارات التقديمات (قبول/رفض)" },
    ignores: { channels: "القنوات المتجاهلة", channelsDesc: "لن يتم تسجيل أي عمليات حذف أو تعديل للرسائل داخل هذه القنوات.", roles: "الرتب المتجاهلة", rolesDesc: "أي عضو يمتلك إحدى هذه الرتب لن يتم تسجيل أي إجراءات أو لوجات تخصه.", addChannel: "إضافة قناة للاستثناء", addRole: "إضافة رتبة للاستثناء" },
    presets: { desc: "اختر قالباً جاهزاً لضبط الإعدادات بضغطة زر واحدة لتناسب طبيعة سيرفرك.", gaming: "سيرفر ألعاب (Gaming)", gamingDesc: "يركز على الرومات الصوتية وحالات البوتات والـ AutoMod ويتجاهل تعديلات الرسائل الكثيفة.", community: "سيرفر مجتمعي (Community)", communityDesc: "لوج متكامل وشامل يغطي دخول الأعضاء وحذف الرسائل والويب هوكس.", support: "سيرفر دعم فني (Support)", supportDesc: "لوج دقيق يركز على تعديل وحذف الرسائل وتغييرات الرتب لحماية وتتبع المحادثات.", minimal: "موجز وبسيط (Minimal)", minimalDesc: "يسجل فقط البان والدخول والخروج وحذف الرسائل الأساسية بدون أي إزعاج.", apply: "تطبيق القالب" },
    health: { desc: "مؤشرات أداء نظام السجلات وحالته الحالية في السيرفر.", sendTest: "إرسال لوج تجريبي", sendTestDesc: "إرسال رسالة لوج تجريبية إلى قنوات ديسكورد التي قمت بتحديدها للتحقق من الاتصال والصلاحيات.", export: "تصدير الإعدادات", exportDesc: "تنزيل إعدادات السجل الحالية كملف JSON لنقلها لسيرفر آخر.", import: "استيراد الإعدادات", importDesc: "رفع ملف إعدادات JSON لتطبيق الإعدادات فوراً.", statusOk: "النظام مستقر ومتصل", statusWarning: "تنبيهات النظام", warnings: "تحذيرات نشطة:" },
  },
  en: {
    title: "Discord Server Logs",
    desc: "A professional Discord logger. Automatically logs joins/leaves, message edits/deletions, voice activities, and server config updates directly to target channels.",
    saveSuccess: "Log settings updated successfully!",
    loadFailed: "Failed to load log settings",
    testSuccess: "Test log dispatched successfully! Check your Discord channels.",
    testFailed: "Failed to dispatch test log.",
    masterToggle: "Enable Logging System",
    masterToggleDesc: "Turn server logging features on or off entirely.",
    tabs: { general: "General Settings", channels: "Channels Mapping", events: "Log Events", ignores: "Ignore Lists", presets: "Presets", health: "Diagnostics" },
    general: { ignoreBots: "Ignore Bots", ignoreBotsDesc: "Do not log actions performed by bots or targeting bots.", webhookMode: "Webhook Mode", webhookModeDesc: "Use custom Discord Webhooks instead of the bot user for faster delivery and beautiful look.", embedStyle: "Embed Style", verbosity: "Verbosity Level", locale: "Logs Language", timeFormat: "Time Format", dateFormat: "Date Format" },
    channels: { desc: "Route each log category to the appropriate Discord channel.", members: "Member Logs", membersDesc: "Logs joins, leaves, nickname changes, avatar changes, and member role updates.", messages: "Message Logs", messagesDesc: "Logs message deletions, message edits, and bulk message deletes.", voice: "Voice Logs", voiceDesc: "Logs voice channel joins, moves, leaves, and time spent in voice.", server: "Server Logs", serverDesc: "Logs channel creations/deletions, role updates, and general guild settings edits.", automod: "Protection & Moderation", automodDesc: "Logs timeouts, AutoMod rules execution, and webhook adjustments." },
    events: { desc: "Choose individual events you wish to record.", memberJoin: "Member Join", memberLeave: "Member Leave/Kick", memberUpdate: "Nickname & Member Roles", memberBan: "Member Ban", memberUnban: "Member Unban", memberTimeout: "Member Timeout (Mute)", memberBoost: "Server Boost Start/Stop", avatarChange: "Avatar Update", messageDelete: "Message Delete", messageEdit: "Message Edit", messageDeleteBulk: "Bulk Message Delete", attachmentLog: "Log Attachments & Images", voiceJoin: "Voice Join", voiceLeave: "Voice Leave", voiceMove: "Voice Move", voiceMuteDeafen: "Server Mute/Deafen", voiceStreaming: "Video/Streaming Status", channelCreate: "Channel Create", channelDelete: "Channel Delete", channelUpdate: "Channel Edit", roleCreate: "Role Create", roleDelete: "Role Delete", roleUpdate: "Role Edit", emojiUpdate: "Emoji & Sticker Updates", inviteLog: "Invite Logs", webhookLog: "Webhook Create/Delete", guildUpdate: "Guild Settings (Name, Icon, Vanity, Boosts)", automodLog: "AutoMod Triggers", applicationLog: "Application Decisions" },
    ignores: { channels: "Ignored Channels", channelsDesc: "No message deletes or edits will be logged from these channels.", roles: "Ignored Roles", rolesDesc: "Logs and actions triggered by members holding these roles will be skipped.", addChannel: "Add Ignored Channel", addRole: "Add Ignored Role" },
    presets: { desc: "Instantly apply pre-configured logging templates tailored for your guild.", gaming: "Gaming Profile", gamingDesc: "Focuses on Voice Activities, AutoMod blocks, and keeps chat logs quiet.", community: "Community Profile", communityDesc: "Comprehensive logging covering joins, bans, webhooks, and deleted content.", support: "Technical Support", supportDesc: "Heavy focus on message edits, deletions, and role permissions auditing.", minimal: "Minimalist", minimalDesc: "Logs bans, timeouts, joins, and leaves only. Absolutely no spam.", apply: "Apply Profile" },
    health: { desc: "System metrics and connection health parameters.", sendTest: "Send Test Log", sendTestDesc: "Dispatches a mock log embed to your Discord server to confirm permissions.", export: "Export Configuration", exportDesc: "Download active settings as a JSON file to backup or move to another server.", import: "Import Configuration", importDesc: "Upload a JSON settings file to overwrite current configurations.", statusOk: "System Operational", statusWarning: "System Warning Flags", warnings: "Active Alerts:" },
  },
  fr: {
    title: "Journaux du Serveur",
    desc: "Audits de serveur complets. Enregistre automatiquement les arrivées, départs, messages modifiés/supprimés, activités vocales et modifications de rôles.",
    saveSuccess: "Paramètres des journaux enregistrés avec succès!",
    loadFailed: "Échec du chargement des paramètres",
    testSuccess: "Log de test envoyé avec succès! Vérifiez vos salons Discord.",
    testFailed: "Échec de l'envoi du log de test.",
    masterToggle: "Activer le système de journaux",
    masterToggleDesc: "Activer ou désactiver entièrement les journaux du serveur.",
    tabs: { general: "Paramètres généraux", channels: "Salons", events: "Événements", ignores: "Exceptions", presets: "Profils", health: "Diagnostics" },
    general: { ignoreBots: "Ignorer les bots", ignoreBotsDesc: "Ne pas enregistrer les actions effectuées par ou sur des bots.", webhookMode: "Mode Webhook", webhookModeDesc: "Utiliser des webhooks Discord au lieu du bot pour plus de rapidité et un meilleur rendu.", embedStyle: "Style d'embed", verbosity: "Niveau de détail", locale: "Langue des logs", timeFormat: "Format de l'heure", dateFormat: "Format de date" },
    channels: { desc: "Attribuez chaque catégorie de log au salon approprié.", members: "Logs des membres", membersDesc: "Arrivées, départs, changements de pseudo et de rôles des membres.", messages: "Logs des messages", messagesDesc: "Suppressions, modifications et purges de messages.", voice: "Logs vocaux", voiceDesc: "Connexions, déplacements et déconnexions vocales.", server: "Logs du serveur", serverDesc: "Créations/suppressions de salons, mises à jour de rôles et du serveur.", automod: "Protection & Modération", automodDesc: "Timeouts, exécution des règles AutoMod et ajustements de webhooks." },
    events: { desc: "Choisissez individuellement les événements à enregistrer.", memberJoin: "Arrivée d'un membre", memberLeave: "Départ/Expulsion", memberUpdate: "Pseudo & rôles du membre", memberBan: "Bannissement", memberUnban: "Débannissement", memberTimeout: "Timeout appliqué/retiré", memberBoost: "Boost du serveur début/fin", avatarChange: "Mise à jour d'avatar", messageDelete: "Message supprimé", messageEdit: "Message modifié", messageDeleteBulk: "Purges de salon", attachmentLog: "Log des pièces jointes", voiceJoin: "Connexion vocale", voiceLeave: "Déconnexion vocale", voiceMove: "Déplacement vocal", voiceMuteDeafen: "Mute/Deaf par modérateur", voiceStreaming: "Partage d'écran/Caméra", channelCreate: "Salon créé", channelDelete: "Salon supprimé", channelUpdate: "Salon modifié", roleCreate: "Rôle créé", roleDelete: "Rôle supprimé", roleUpdate: "Rôle modifié", emojiUpdate: "Emojis & Stickers", inviteLog: "Invitations créées/supprimées", webhookLog: "Webhooks créés/supprimés", guildUpdate: "Paramètres du serveur (nom, icône, boosts)", automodLog: "Déclencheurs AutoMod", applicationLog: "Décisions de candidature" },
    ignores: { channels: "Salons ignorés", channelsDesc: "Aucun log d'édition ou suppression de message ne sera généré dans ces salons.", roles: "Rôles ignorés", rolesDesc: "Les actions déclenchées par les membres ayant ces rôles seront ignorées.", addChannel: "Ignorer un salon", addRole: "Ignorer un rôle" },
    presets: { desc: "Appliquez instantanément des configurations prédéfinies adaptées à votre serveur.", gaming: "Profil Gaming", gamingDesc: "Se concentre sur le vocal et l'AutoMod et ignore les logs de messages volumineux.", community: "Profil Communauté", communityDesc: "Logs complets couvrant les arrivées, bans, purges et modifications.", support: "Assistance technique", supportDesc: "Accent mis sur les éditions et suppressions de messages pour la sécurité.", minimal: "Minimaliste", minimalDesc: "Enregistre uniquement les bans, timeouts, arrivées et départs.", apply: "Appliquer le profil" },
    health: { desc: "Indicateurs d'état et diagnostics du système de logs.", sendTest: "Envoyer un log test", sendTestDesc: "Envoie un log de test pour vérifier la connexion et les permissions du bot.", export: "Exporter", exportDesc: "Télécharger les paramètres sous forme de fichier JSON.", import: "Importer", importDesc: "Charger un fichier JSON pour écraser les paramètres existants.", statusOk: "Système Opérationnel", statusWarning: "Alerte de configuration", warnings: "Alertes actives:" },
  },
};

export type ServerLogsLang = keyof typeof SERVERLOGS_I18N;
