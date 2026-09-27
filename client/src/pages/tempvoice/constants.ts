import type { ComponentsV2Message } from "@shared/config/components-v2";
export interface TVButton {
  enabled: boolean;
  label: string;
  emoji: string;
  showText?: boolean;
}

export interface TVConfig {
  enabled: boolean;
  joinToCreateChannelId: string;
  categoryId: string;
  panelChannelId: string;
  defaults: { userLimit: number; locked: boolean; bitrate: number; nameTemplate: string };
  embed: {
    title: string;
    description: string;
    color: string;
    thumbnail: string;
    banner: string;
    footer: string;
    content?: string;
    mode?: "classic" | "v2" | "image_only" | "text_only";
    authorName?: string;
    authorIconUrl?: string;
    authorUrl?: string;
    titleUrl?: string;
    fields?: any[];
    showTimestamp?: boolean;
    isComponentsV2?: boolean;
    componentsV2?: ComponentsV2Message;
  };
  buttons: Record<string, TVButton>;
  messages: { created: string; deleted: string; noPermission: string; transferred: string; limitChanged: string };
  permissions: { mode: "everyone" | "roles" | "owner"; allowedRoleIds: string[] };
}

export interface ButtonDef {
  key: string;
  labelEn: string;
  labelAr: string;
  emoji: string;
}

export const ACTION_BUTTON_ROWS: ButtonDef[][] = [
  [
    { key: "rename", labelEn: "Rename", labelAr: "تغيير الاسم", emoji: "✏️" },
    { key: "limit", labelEn: "User Limit", labelAr: "حد الأعضاء", emoji: "👤" },
    { key: "privacy", labelEn: "Privacy", labelAr: "الخصوصية", emoji: "👁️" },
    { key: "text_chat", labelEn: "Text Chat", labelAr: "شات كتابي", emoji: "💬" },
    { key: "region", labelEn: "Region", labelAr: "المنطقة", emoji: "🌐" },
  ],
  [
    { key: "bitrate", labelEn: "Bitrate", labelAr: "الجودة", emoji: "📶" },
    { key: "status", labelEn: "Status", labelAr: "الحالة", emoji: "📝" },
    { key: "nsfw", labelEn: "NSFW", labelAr: "محتوى حساس", emoji: "🔞" },
    { key: "ghost", labelEn: "Ghost", labelAr: "إخفاء", emoji: "👻" },
    { key: "lock", labelEn: "Lock", labelAr: "قفل", emoji: "🔒" },
  ],
  [
    { key: "unlock", labelEn: "Unlock", labelAr: "فتح", emoji: "🔓" },
    { key: "trust", labelEn: "Trust", labelAr: "وثوق", emoji: "🤝" },
    { key: "untrust", labelEn: "Untrust", labelAr: "إلغاء وثوق", emoji: "🙅" },
    { key: "invite", labelEn: "Invite", labelAr: "دعوة", emoji: "📨" },
    { key: "uninvite", labelEn: "Uninvite", labelAr: "إلغاء دعوة", emoji: "🚪" },
  ],
  [
    { key: "knock", labelEn: "Knock", labelAr: "استئذان", emoji: "✊" },
    { key: "kick", labelEn: "Kick", labelAr: "طرد", emoji: "👢" },
    { key: "block", labelEn: "Block", labelAr: "حظر", emoji: "🚫" },
    { key: "unblock", labelEn: "Unblock", labelAr: "إلغاء حظر", emoji: "✅" },
    { key: "claim", labelEn: "Claim", labelAr: "استلام الملكية", emoji: "👑" },
  ],
  [
    { key: "transfer", labelEn: "Transfer", labelAr: "نقل الملكية", emoji: "🔄" },
    { key: "delete", labelEn: "Delete", labelAr: "حذف", emoji: "🗑️" },
    { key: "reset", labelEn: "Reset", labelAr: "إعادة ضبط", emoji: "🧹" },
  ],
];

export const ALL_BUTTON_DEFS = ACTION_BUTTON_ROWS.flat();

export const defaultTVConfig: TVConfig = {
  enabled: true,
  joinToCreateChannelId: "",
  categoryId: "",
  panelChannelId: "",
  defaults: { userLimit: 0, locked: false, bitrate: 64000, nameTemplate: "{user}" },
  embed: {
    title: "Temp Voice Control Panel",
    description: "Use the buttons below to manage your temporary voice channel.\n\n**Available Actions:**\n• Rename your channel\n• Set user limit\n• Change privacy settings\n• Lock/Unlock channel\n• Trust/Block users\n• And more!",
    color: "#5865F2",
    thumbnail: "",
    banner: "",
    footer: "Click a button to get started",
    authorName: "",
    authorIconUrl: "",
    authorUrl: "",
    titleUrl: "",
    fields: [],
    showTimestamp: false,
    isComponentsV2: true,
  },
  buttons: ALL_BUTTON_DEFS.reduce(
    (acc, b) => ({
      ...acc,
      [b.key]: { enabled: true, label: b.labelEn, emoji: b.emoji, showText: true },
    }),
    {} as Record<string, TVButton>
  ),
  messages: { created: "", deleted: "", noPermission: "", transferred: "", limitChanged: "" },
  permissions: { mode: "everyone", allowedRoleIds: [] },
};

export function normalizeTVConfig(raw: Partial<TVConfig> | null | undefined): TVConfig {
  const r = raw ?? {};
  const buttons: Record<string, TVButton> = {};
  // Keep any server-known keys the dashboard grid doesn't display (e.g. music
  // buttons) so saving from the dashboard never silently drops them.
  Object.assign(buttons, r.buttons ?? {});
  for (const b of ALL_BUTTON_DEFS) {
    const existing = r.buttons?.[b.key];
    buttons[b.key] = {
      enabled: existing?.enabled ?? true,
      label: existing?.label ?? b.labelEn,
      emoji: existing?.emoji ?? b.emoji,
      showText: existing?.showText ?? true,
    };
  }
  return {
    enabled: r.enabled ?? true,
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

