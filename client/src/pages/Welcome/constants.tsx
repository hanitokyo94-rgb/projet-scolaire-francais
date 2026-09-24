import { ImageIcon, MessageSquare, Settings2, Zap } from "@/components/ui/glass-icons";

export const O = "#8E8E93";
export const RED = "#ED4245";
export const GREEN = "#57F287";
export const BP = "#FF73FA";

export const TABS = [
  { id: "settings", la: "الإعدادات", le: "Settings", icon: Settings2 },
  { id: "message", la: "الرسالة", le: "Message", icon: MessageSquare },
  { id: "image", la: "الصورة", le: "Image", icon: ImageIcon },
  { id: "boost", la: "الشكر 🚀", le: "Boost 🚀", icon: Zap },
];

export interface Msg {
  enabled: boolean; channelId: string; type: "text" | "embed"; content: string;
  embedColor: string; embedTitle: string; embedDescription: string;
}
export interface BMsg {
  enabled: boolean; channelId: string; type: "text" | "embed";
  content: string; embedColor: string; embedTitle: string; embedDescription: string;
  embedThumbnail: string; embedFooter: string; reactions: string[];
}
export interface WS {
  enabled: boolean; channelId: string; welcomeMsg: Msg; goodbyeMsg: Msg; boostMsg: BMsg;
  greet: { enabled: boolean; channelId: string; message: string; duration: number };
  image: {
    enabled: boolean; useDefault: boolean; backgroundPath: string;
    avatarPos: { x: number; y: number }; namePos: { x: number; y: number }; textPos: { x: number; y: number };
    avatarSize: number; nameFontSize: number; textFontSize: number;
    welcomeText: string; avatarShape: "circle" | "square";
  };
}
export const DEF: WS = {
  enabled: false, channelId: "",
  welcomeMsg: { enabled: false, channelId: "", type: "text", content: "مرحباً {user} في {server}! 🎉", embedColor: O, embedTitle: "مرحباً بك! 👋", embedDescription: "أهلاً بك في {server}، نتمنى لك وقتاً ممتعاً!" },
  goodbyeMsg: { enabled: false, channelId: "", type: "text", content: "وداعاً {user}! نتمنى أن تعود قريباً 👋", embedColor: RED, embedTitle: "وداعاً! 👋", embedDescription: "غادر {user} السيرفر" },
  boostMsg: { enabled: false, channelId: "", type: "embed", content: "شكراً {user} على دعم {server}! 🚀💜", embedColor: BP, embedTitle: "شكراً على الـ Boost! 🚀", embedDescription: "شكراً جزيلاً {user} على دعم {server}!\nأنت رائع 💜", embedThumbnail: "", embedFooter: "", reactions: ["🚀", "💜", "⭐"] },
  greet: { enabled: false, channelId: "", message: "أهلاً {user}! مرحباً في {server} 🎉", duration: 30 },
  image: { enabled: false, useDefault: true, backgroundPath: "", avatarPos: { x: 50, y: 32 }, namePos: { x: 50, y: 60 }, textPos: { x: 50, y: 76 }, avatarSize: 80, nameFontSize: 22, textFontSize: 15, welcomeText: "Welcome to the server!", avatarShape: "circle" },
};

// Merge a server payload onto DEF so every nested subsection is always present.
// The legacy top-level `channelId` seeds welcome/goodbye channels when those
// subsections don't carry their own — preserving the old load behavior.
export function normalizeWS(raw: Partial<WS> | null | undefined): WS {
  if (!raw) return JSON.parse(JSON.stringify(DEF));
  // The server may return the storage envelope (PgWelcomeRepo row:
  // {guildId, enabled, ..., config: <settings>}) — unwrap it so saved
  // settings survive refreshes instead of falling back to defaults.
  const envelope = raw as Record<string, unknown>;
  const inner = envelope.config;
  const src =
    inner && typeof inner === "object" && Object.keys(inner as object).length > 0
      ? (inner as Partial<WS>)
      : raw;
  const legacyChannel = (src as Partial<WS>).channelId || (raw as Record<string, unknown>).channelId || "";
  return {
    ...DEF,
    ...src,
    welcomeMsg: { ...DEF.welcomeMsg, channelId: src.welcomeMsg?.channelId || legacyChannel, ...(src.welcomeMsg || {}) },
    goodbyeMsg: { ...DEF.goodbyeMsg, channelId: src.goodbyeMsg?.channelId || legacyChannel, ...(src.goodbyeMsg || {}) },
    boostMsg: {
      ...DEF.boostMsg,
      ...(src.boostMsg || {}),
      // Stored payloads may carry `reactions: null` (legacy saves) — a spread
      // alone would drop the default array and crash `.map/.filter/.length`.
      reactions: Array.isArray(src.boostMsg?.reactions) ? src.boostMsg.reactions : DEF.boostMsg.reactions,
    },
    greet: { ...DEF.greet, ...(src.greet || {}) },
    image: { ...DEF.image, ...(src.image || {}) },
  };
}

export type DK = "avatar" | "name" | "text";

export const WELCOME_PLACEHOLDERS = [
  { value: "{user}", descAr: "منشن العضو الجديد", descEn: "Mentions the new member" },
  { value: "{server}", descAr: "اسم السيرفر", descEn: "Server name" },
  { value: "{tag}", descAr: "اسم العضو بالكامل", descEn: "User full tag/name" },
  { value: "{count}", descAr: "عدد أعضاء السيرفر", descEn: "Server member count" },
];