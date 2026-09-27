// Default Temp Voice (Join-to-Create) config — shared by server, bot, and dashboard
// so all three agree on shape and defaults.
import type { ComponentsV2Message } from "./components-v2";

export interface TempVoiceButton {
  enabled: boolean;
  label: string;
  emoji: string; // unicode emoji or custom "<:name:id>" / "<a:name:id>"
  showText?: boolean; // false = emoji-only button (no label). Defaults to true.
}

export interface TempVoiceConfig {
  enabled: boolean;
  joinToCreateChannelId: string; // voice channel that triggers creation
  categoryId: string; // category temp rooms are created under
  panelChannelId: string; // text channel where the info/create panel is posted
  panelMessageId: string; // bot-managed
  panelPostedChannelId: string; // bot-managed
  defaults: {
    userLimit: number; // 0 = unlimited
    locked: boolean;
    bitrate: number; // bits/sec
    nameTemplate: string; // {user} placeholder
  };
  embed: {
    title: string;
    description: string;
    color: string; // hex
    thumbnail: string; // small image url
    banner: string; // large image url (maps to embed image)
    footer: string;
    isComponentsV2?: boolean;
    componentsV2?: ComponentsV2Message;
  };
  buttons: Record<string, TempVoiceButton>;
  messages: {
    created: string;
    deleted: string;
    noPermission: string;
    transferred: string;
    limitChanged: string;
  };
  permissions: {
    mode: "everyone" | "roles" | "owner";
    allowedRoleIds: string[];
  };
  updatedAt?: string;
}

// Control buttons in EXACT dashboard display order (client ACTION_BUTTON_ROWS
// in client/src/pages/tempvoice/constants.ts) so the sent Discord panel rows
// match the dashboard preview grid row-for-row (5 per row).
export const TEMP_VOICE_CONTROL_BUTTONS = [
  "rename",
  "limit",
  "privacy",
  "text_chat",
  "region",
  "bitrate",
  "status",
  "nsfw",
  "ghost",
  "lock",
  "unlock",
  "trust",
  "untrust",
  "invite",
  "uninvite",
  "knock",
  "kick",
  "block",
  "unblock",
  "claim",
  "transfer",
  "delete",
  "reset",
] as const;

export const TEMP_VOICE_MUSIC_BUTTONS = [
  "music_play",
  "music_pause",
  "music_skip",
  "vol_up",
  "vol_down",
] as const;

export const TEMP_VOICE_BUTTON_KEYS = [
  ...TEMP_VOICE_CONTROL_BUTTONS,
  ...TEMP_VOICE_MUSIC_BUTTONS,
] as const;

export type TempVoiceButtonKey = (typeof TEMP_VOICE_BUTTON_KEYS)[number];

const MUSIC_KEYS = new Set<string>([...TEMP_VOICE_MUSIC_BUTTONS]);

export const BUTTON_DEFAULTS: Record<TempVoiceButtonKey, { label: string; emoji: string }> = {
  rename: { label: "تغيير الاسم", emoji: "✏️" },
  limit: { label: "حد الأعضاء", emoji: "👤" },
  privacy: { label: "الخصوصية", emoji: "👁️" },
  text_chat: { label: "شات كتابي", emoji: "💬" },
  region: { label: "المنطقة", emoji: "🌐" },
  bitrate: { label: "الجودة", emoji: "📶" },
  status: { label: "الحالة", emoji: "📝" },
  nsfw: { label: "محتوى حساس", emoji: "🔞" },
  ghost: { label: "إخفاء", emoji: "👻" },
  lock: { label: "قفل", emoji: "🔒" },
  unlock: { label: "فتح", emoji: "🔓" },
  trust: { label: "وثوق", emoji: "🤝" },
  untrust: { label: "إلغاء وثوق", emoji: "🙅" },
  invite: { label: "دعوة", emoji: "📨" },
  uninvite: { label: "إلغاء دعوة", emoji: "🚪" },
  knock: { label: "استئذان", emoji: "✊" },
  kick: { label: "طرد", emoji: "👢" },
  block: { label: "حظر", emoji: "🚫" },
  unblock: { label: "إلغاء حظر", emoji: "✅" },
  claim: { label: "استلام الملكية", emoji: "👑" },
  transfer: { label: "نقل الملكية", emoji: "🔄" },
  delete: { label: "حذف", emoji: "🗑️" },
  reset: { label: "إعادة ضبط", emoji: "🧹" },
  music_play: { label: "تشغيل", emoji: "🎵" },
  music_pause: { label: "إيقاف", emoji: "⏸️" },
  music_skip: { label: "تخطي", emoji: "⏭️" },
  vol_up: { label: "رفع الصوت", emoji: "🔈" },
  vol_down: { label: "خفض الصوت", emoji: "🔉" },
};

export function defaultTempVoiceConfig(): TempVoiceConfig {
  const buttons: Record<string, TempVoiceButton> = {};
  for (const key of TEMP_VOICE_BUTTON_KEYS) {
    const d = BUTTON_DEFAULTS[key];
    buttons[key] = {
      enabled: !MUSIC_KEYS.has(key), // music buttons disabled by default
      label: d.label,
      emoji: d.emoji,
      showText: true,
    };
  }

  return {
    enabled: false,
    joinToCreateChannelId: "",
    categoryId: "",
    panelChannelId: "",
    panelMessageId: "",
    panelPostedChannelId: "",
    defaults: {
      userLimit: 0,
      locked: false,
      bitrate: 64000,
      nameTemplate: "روم {user}",
    },
    embed: {
      title: "🎤 الرومات الصوتية المؤقتة",
      description: "ادخل القناة الصوتية لإنشاء روم خاص بك، ثم تحكم به من اللوحة بالأسفل.",
      color: "#5865F2",
      thumbnail: "",
      banner: "",
      footer: "",
    },
    buttons,
    messages: {
      created: "✅ تم إنشاء رومك الخاص!",
      deleted: "🗑️ تم حذف الروم.",
      noPermission: "❌ لا تملك صلاحية للقيام بهذا الإجراء.",
      transferred: "👑 تم نقل ملكية الروم.",
      limitChanged: "👥 تم تحديث الحد الأقصى للأعضاء.",
    },
    permissions: {
      mode: "everyone",
      allowedRoleIds: [],
    },
  };
}

// Deep-merge a stored (possibly partial / legacy) config onto the defaults so
// new fields always exist. Keeps stored values where present.
export function mergeTempVoiceConfig(stored: unknown): TempVoiceConfig {
  const base = defaultTempVoiceConfig();
  if (!stored || typeof stored !== "object") return base;
  const s = stored as Record<string, any>;

  const buttons: Record<string, TempVoiceButton> = { ...base.buttons };
  if (s.buttons && typeof s.buttons === "object") {
    for (const key of Object.keys(buttons)) {
      if (s.buttons[key] && typeof s.buttons[key] === "object") {
        buttons[key] = { ...buttons[key], ...s.buttons[key] };
      }
    }
  }

  return {
    ...base,
    ...s,
    defaults: { ...base.defaults, ...(s.defaults || {}) },
    embed: { ...base.embed, ...(s.embed || {}) },
    messages: { ...base.messages, ...(s.messages || {}) },
    permissions: { ...base.permissions, ...(s.permissions || {}) },
    buttons,
  };
}
