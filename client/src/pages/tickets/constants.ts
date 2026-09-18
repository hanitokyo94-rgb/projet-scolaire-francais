import type { EmbedData } from "@/components/embed-editor/EmbedEditor";

import type { ComponentsV2Message } from "@shared/config/components-v2";

// ─── Types ─────────────────────────────────────────────────────────────
export interface TicketEmbed {
  author: { name: string; icon_url: string };
  title: string;
  description: string;
  thumbnail: string;
  image: string;
  footer: { text: string; icon_url: string };
  color: string;
  isComponentsV2?: boolean;
  componentsV2?: ComponentsV2Message;
  mode?: "classic" | "v2" | "image_only" | "text_only";
  content?: string;
}

export interface TicketQuestion {
  label: string;
  placeholder: string;
  required: boolean;
  long: boolean;
}

export interface TicketOptionWelcome {
  title: string;
  description: string;
  color: string;
  image: string;
  thumbnail: string;
  footer: string;
  footerIconUrl: string;
  isComponentsV2?: boolean;
  componentsV2?: ComponentsV2Message;
  mode?: "classic" | "v2" | "image_only" | "text_only";
  content?: string;
}

export interface TicketOption {
  label: string;
  description: string;
  role: string;
  category: string;
  emoji: string;
  buttonStyle: string;
  nameFormat: string;
  welcomeEmbed: TicketOptionWelcome;
  modal: {
    enabled: boolean;
    title?: string;
    description?: string;
    questions: TicketQuestion[];
  };
}

export interface TicketButton {
  label: string;
  emoji: string;
  style: string;
}

export interface SupportDay {
  active: boolean;
  start: string;
  end: string;
}

export type DayKey = "Sun" | "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";

export interface TicketConfig {
  id?: string;
  name: string;
  type: "embed" | "image" | "text";
  buttonStyle: string;
  embeds: TicketEmbed[];
  mode: "button" | "select";
  options: TicketOption[];
  features: string[];
  targetChannel: string;
  claimRoles: string[];
  mentionRoles: string[];
  feedbackChannel: string;
  requireRatingFeedback: boolean;
  ratingReactions: Record<string, string>;
  pointsSystem: { enabled: boolean; claimPoints: number; rewards: { points: number; roleId: string }[] };
  welcomeEmbed: TicketOptionWelcome;
  ticketButtons: { claim: TicketButton; unclaim: TicketButton; close: TicketButton };
  featuresMenu: { placeholder: string; options: { label: string; value: string; emoji: string; description?: string }[] };
  logChannel: string;
  disabled: boolean;
  supportHours: { enabled: boolean; timezone: string; days: Record<DayKey, SupportDay> };
  imageUrl?: string;
  content?: string;
}

// ─── Metadata ──────────────────────────────────────────────────────────
export const STEPS = [
  { id: 1, ar: "المظهر", en: "Appearance" },
  { id: 2, ar: "الخيارات", en: "Options" },
  { id: 3, ar: "الصلاحيات", en: "Permissions" },
  { id: 4, ar: "النقاط", en: "Points" },
  { id: 5, ar: "المميزات", en: "Features" },
  { id: 6, ar: "الوجهة", en: "Destination" },
] as const;

export const DAYS: { key: DayKey; ar: string; en: string }[] = [
  { key: "Sun", ar: "الأحد", en: "Sunday" },
  { key: "Mon", ar: "الاثنين", en: "Monday" },
  { key: "Tue", ar: "الثلاثاء", en: "Tuesday" },
  { key: "Wed", ar: "الأربعاء", en: "Wednesday" },
  { key: "Thu", ar: "الخميس", en: "Thursday" },
  { key: "Fri", ar: "الجمعة", en: "Friday" },
  { key: "Sat", ar: "السبت", en: "Saturday" },
];

export const BUTTON_STYLES: { id: string; hex: string }[] = [
  { id: "Primary", hex: "#5865f2" },
  { id: "Secondary", hex: "#4e5058" },
  { id: "Success", hex: "#248046" },
  { id: "Danger", hex: "#da373c" },
];

export const DEFAULT_FEATURE_OPTS = [
  { label: "إضافة عضو", value: "add_member", emoji: "👤" },
  { label: "إزالة عضو", value: "remove_member", emoji: "❌" },
  { label: "إغلاق التذكرة", value: "close_ticket", emoji: "🔒" },
  { label: "ترانسكريبت", value: "transcript", emoji: "📄" },
  { label: "نداء عضو (Come)", value: "come", emoji: "📣" },
];

// ─── Default / normalize ─────────────────────────────────────────────────
export function defaultTicketConfig(panelCount = 0): TicketConfig {
  return {
    name: `Ticket Panel #${panelCount + 1}`,
    type: "embed",
    buttonStyle: "Primary",
    embeds: [{ author: { name: "", icon_url: "" }, title: "Contact Support", description: "Click below to open a ticket", thumbnail: "", image: "", footer: { text: "", icon_url: "" }, color: "" }],
    mode: "button",
    options: [],
    features: ["transcript", "member_manage"],
    targetChannel: "",
    claimRoles: [],
    mentionRoles: [],
    feedbackChannel: "",
    requireRatingFeedback: false,
    ratingReactions: { 1: "😔", 2: "😐", 3: "🙂", 4: "😄", 5: "🌟" },
    pointsSystem: { enabled: false, claimPoints: 1, rewards: [] },
    welcomeEmbed: { title: "", description: "", color: "#5865f2", thumbnail: "", image: "", footer: "", footerIconUrl: "" },
    ticketButtons: {
      claim: { label: "استلام", emoji: "🙋‍♂️", style: "Success" },
      unclaim: { label: "إلغاء الاستلام", emoji: "↩️", style: "Secondary" },
      close: { label: "إغلاق", emoji: "🔒", style: "Danger" },
    },
    featuresMenu: { placeholder: "⚙️ Features", options: [...DEFAULT_FEATURE_OPTS] },
    logChannel: "",
    disabled: false,
    supportHours: {
      enabled: false,
      timezone: "Asia/Riyadh",
      days: {
        Sun: { active: false, start: "09:00", end: "22:00" },
        Mon: { active: true, start: "09:00", end: "22:00" },
        Tue: { active: true, start: "09:00", end: "22:00" },
        Wed: { active: true, start: "09:00", end: "22:00" },
        Thu: { active: true, start: "09:00", end: "22:00" },
        Fri: { active: false, start: "09:00", end: "22:00" },
        Sat: { active: false, start: "09:00", end: "22:00" },
      },
    },
  };
}

// Merge a stored panel onto the defaults so every nested block is present.
// Mirrors the original edit-load merge (index.tsx onEditPanel) exactly.
export function normalizeTicketConfig(panel: Partial<TicketConfig> | null | undefined, panelCount = 0): TicketConfig {
  const def = defaultTicketConfig(panelCount);
  if (!panel) return def;
  return {
    ...def,
    ...panel,
    welcomeEmbed: panel.welcomeEmbed || def.welcomeEmbed,
    ticketButtons: panel.ticketButtons || def.ticketButtons,
    featuresMenu: panel.featuresMenu || def.featuresMenu,
    disabled: panel.disabled ?? def.disabled,
    supportHours: panel.supportHours || def.supportHours,
    logChannel: panel.logChannel || def.logChannel,
    ratingReactions: panel.ratingReactions || def.ratingReactions,
    pointsSystem: panel.pointsSystem || def.pointsSystem,
    claimRoles: panel.claimRoles || def.claimRoles,
    mentionRoles: panel.mentionRoles || def.mentionRoles,
    features: panel.features || def.features,
    options: panel.options || def.options,
    embeds: panel.embeds || def.embeds,
  };
}

// ─── Embed adapters (config embed shape <-> EmbedEditor's EmbedData) ─────
export const ticketEmbedToEmbed = (emb: Partial<TicketEmbed> | undefined): EmbedData => ({
  content: emb?.content || "",
  title: emb?.title || "",
  description: emb?.description || "",
  color: emb?.color || "#5865f2",
  authorName: emb?.author?.name || "",
  authorIconUrl: emb?.author?.icon_url || "",
  footerText: emb?.footer?.text || "",
  footerIconUrl: emb?.footer?.icon_url || "",
  imageUrl: emb?.image || "",
  thumbnailUrl: emb?.thumbnail || "",
  fields: [],
  isComponentsV2: emb?.isComponentsV2 !== false,
  componentsV2: emb?.componentsV2,
  mode: emb?.mode,
});

export const applyEmbedToTicketEmbed = (emb: TicketEmbed, embed: EmbedData): TicketEmbed => ({
  ...emb,
  content: embed.content || "",
  title: embed.title || "",
  description: embed.description || "",
  color: embed.color || "#5865f2",
  author: { name: embed.authorName || "", icon_url: embed.authorIconUrl || "" },
  footer: { text: embed.footerText || "", icon_url: embed.footerIconUrl || "" },
  image: embed.imageUrl || "",
  thumbnail: embed.thumbnailUrl || "",
  isComponentsV2: embed.isComponentsV2 !== false,
  componentsV2: embed.componentsV2,
  mode: embed.mode,
});

export const welcomeEmbedToEmbed = (emb: TicketConfig["welcomeEmbed"] | undefined): EmbedData => ({
  content: emb?.content || "",
  title: emb?.title || "",
  description: emb?.description || "",
  color: emb?.color || "#5865f2",
  thumbnailUrl: emb?.thumbnail || "",
  imageUrl: emb?.image || "",
  footerText: emb?.footer || "",
  footerIconUrl: emb?.footerIconUrl || "",
  fields: [],
  isComponentsV2: emb?.isComponentsV2 !== false,
  componentsV2: emb?.componentsV2,
  mode: emb?.mode,
});

export const applyEmbedToWelcomeEmbed = (emb: TicketConfig["welcomeEmbed"], embed: EmbedData): TicketConfig["welcomeEmbed"] => ({
  ...emb,
  content: embed.content || "",
  title: embed.title || "",
  description: embed.description || "",
  color: embed.color || "#5865f2",
  thumbnail: embed.thumbnailUrl || "",
  image: embed.imageUrl || "",
  footer: embed.footerText || "",
  footerIconUrl: embed.footerIconUrl || "",
  isComponentsV2: embed.isComponentsV2 !== false,
  componentsV2: embed.componentsV2,
  mode: embed.mode,
});
