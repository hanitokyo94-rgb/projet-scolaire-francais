export interface TVButton {
  enabled: boolean;
  label: string;
  emoji: string;
}

export interface TVConfig {
  enabled: boolean;
  joinToCreateChannelId: string;
  categoryId: string;
  panelChannelId: string;
  defaults: { userLimit: number; locked: boolean; bitrate: number; nameTemplate: string };
  embed: { title: string; description: string; color: string; thumbnail: string; banner: string; footer: string };
  buttons: Record<string, TVButton>;
  messages: { created: string; deleted: string; noPermission: string; transferred: string; limitChanged: string };
  permissions: { mode: "everyone" | "roles" | "owner"; allowedRoleIds: string[] };
}

export const CONTROL_BTN_KEYS = ["lock", "unlock", "limit", "rename", "transfer", "invite", "kick", "delete"] as const;
export const MUSIC_BTN_KEYS = ["music_play", "music_pause", "music_skip", "vol_up", "vol_down"] as const;

export const BTN_LABELS_AR: Record<string, string> = {
  lock: "قفل الروم", unlock: "فتح الروم", limit: "الحد الأقصى", rename: "تغيير الاسم",
  transfer: "نقل الملكية", invite: "دعوة عضو", kick: "طرد عضو", delete: "حذف الروم",
  music_play: "تشغيل الموسيقى", music_pause: "إيقاف", music_skip: "تخطي", vol_up: "رفع الصوت", vol_down: "خفض الصوت",
};

const defaultButton = (key: string): TVButton => ({ enabled: true, label: BTN_LABELS_AR[key] || key, emoji: "" });

export const defaultTVConfig: TVConfig = {
  enabled: false,
  joinToCreateChannelId: "",
  categoryId: "",
  panelChannelId: "",
  defaults: { userLimit: 0, locked: false, bitrate: 64000, nameTemplate: "{user}" },
  embed: { title: "", description: "", color: "#E8380D", thumbnail: "", banner: "", footer: "" },
  buttons: [...CONTROL_BTN_KEYS, ...MUSIC_BTN_KEYS].reduce(
    (acc, k) => ({ ...acc, [k]: defaultButton(k) }),
    {} as Record<string, TVButton>,
  ),
  messages: { created: "", deleted: "", noPermission: "", transferred: "", limitChanged: "" },
  permissions: { mode: "everyone", allowedRoleIds: [] },
};

export function normalizeTVConfig(raw: Partial<TVConfig> | null | undefined): TVConfig {
  const r = raw ?? {};
  const buttons: Record<string, TVButton> = {};
  for (const k of [...CONTROL_BTN_KEYS, ...MUSIC_BTN_KEYS]) {
    buttons[k] = { ...defaultButton(k), ...(r.buttons?.[k] ?? {}) };
  }
  return {
    enabled: Boolean(r.enabled),
    joinToCreateChannelId: r.joinToCreateChannelId ?? "",
    categoryId: r.categoryId ?? "",
    panelChannelId: r.panelChannelId ?? "",
    defaults: { ...defaultTVConfig.defaults, ...(r.defaults ?? {}) },
    embed: { ...defaultTVConfig.embed, ...(r.embed ?? {}) },
    buttons,
    messages: { ...defaultTVConfig.messages, ...(r.messages ?? {}) },
    permissions: { ...defaultTVConfig.permissions, ...(r.permissions ?? {}) },
  };
}
