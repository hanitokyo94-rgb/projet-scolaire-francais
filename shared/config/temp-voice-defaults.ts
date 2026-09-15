// Default Temp Voice (Join-to-Create) config — shared by server, bot, and dashboard
// so all three agree on shape and defaults.
import type { ComponentsV2Message } from "./components-v2";

export interface TempVoiceButton {
  enabled: boolean;
  label: string;
  emoji: string; // unicode emoji or custom "<:name:id>" / "<a:name:id>"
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

export const TEMP_VOICE_BUTTON_KEYS = [
  "lock",
  "unlock",
  "limit",
  "rename",
  "transfer",
  "invite",
  "kick",
  "delete",
  "music_play",
  "music_pause",
  "music_skip",
  "vol_up",
  "vol_down",
] as const;

export type TempVoiceButtonKey = (typeof TEMP_VOICE_BUTTON_KEYS)[number];

const MUSIC_KEYS = new Set(["music_play", "music_pause", "music_skip", "vol_up", "vol_down"]);

const BUTTON_DEFAULTS: Record<TempVoiceButtonKey, { label: string; emoji: string }> = {
  lock: { label: "قفل", emoji: "🔒" },
  unlock: { label: "فتح", emoji: "🔓" },
  limit: { label: "الحد الأقصى", emoji: "👥" },
  rename: { label: "تغيير الاسم", emoji: "✏️" },
  transfer: { label: "نقل الملكية", emoji: "👑" },
  invite: { label: "دعوة", emoji: "➕" },
  kick: { label: "طرد", emoji: "➖" },
  delete: { label: "حذف الروم", emoji: "🗑️" },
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
