import React from "react";
import { BarChart2, Bot, CheckCircle, Crown, FileCode, Gift, Globe, Hash, MessageSquare, RefreshCw, Settings, Shield, Sparkles, Star, Ticket, UserCheck, Users, Volume2, Zap } from "@/components/ui/glass-icons";

/* ── Theme tokens ────────────────────────────────────────────────
   Mintlify-style two-theme docs. The exported "colors" are CSS custom
   property references — the docs root (<DocsPage>) writes the concrete
   values for the active theme onto its container, so every consumer
   (sections included) reacts to light/dark with zero prop drilling.
   Keep the same export names: sections import them for inline styles. */
export const ORANGE = "var(--docs-accent)";
export const BG = "var(--docs-bg)";
export const DARK = "var(--docs-text)";
export const DARK_CARD = "var(--docs-card)";
export const PEACH = "var(--docs-accent-soft)";
export const GRAY_CARD = "var(--docs-card)";

export interface DocsPalette {
  bg: string;
  text: string;
  sub: string;
  border: string;
  card: string;
  hover: string;
  accent: string;
  accentSoft: string;
  headerBg: string;
  codeBg: string;
  codeHeader: string;
  codeText: string;
}

export const DOCS_LIGHT: DocsPalette = {
  bg: "#FFFFFF",
  text: "#1B1D22",
  sub: "#6D7280",
  border: "#E9EAEE",
  card: "#F7F8FA",
  hover: "rgba(0,0,0,0.045)",
  accent: "#DB2777",
  accentSoft: "rgba(219,39,119,0.09)",
  headerBg: "rgba(255,255,255,0.86)",
  codeBg: "#0D1117",
  codeHeader: "#161B22",
  codeText: "#D5D9DE",
};

export const DOCS_DARK: DocsPalette = {
  bg: "#0B0D12",
  text: "#E9EAEE",
  sub: "#9BA1AB",
  border: "rgba(255,255,255,0.08)",
  card: "#12151C",
  hover: "rgba(255,255,255,0.05)",
  accent: "#FD86DB",
  accentSoft: "rgba(253,134,219,0.12)",
  headerBg: "rgba(11,13,18,0.82)",
  codeBg: "#0D1117",
  codeHeader: "#161B22",
  codeText: "#D5D9DE",
};

export function paletteVars(p: DocsPalette): React.CSSProperties {
  return {
    "--docs-bg": p.bg,
    "--docs-text": p.text,
    "--docs-sub": p.sub,
    "--docs-border": p.border,
    "--docs-card": p.card,
    "--docs-hover": p.hover,
    "--docs-accent": p.accent,
    "--docs-accent-soft": p.accentSoft,
    "--docs-header-bg": p.headerBg,
    "--docs-code-bg": p.codeBg,
    "--docs-code-header": p.codeHeader,
    "--docs-code-text": p.codeText,
  } as React.CSSProperties;
}

export interface DocSection {
  id: string;
  title: string;
  icon: any;
  color?: string;
}

export interface DocCategory {
  label: string;
  sections: DocSection[];
}

export const NAV: DocCategory[] = [
  {
    label: "البداية",
    sections: [
      { id: "intro", title: "ما هو Drox؟", icon: Sparkles },
      { id: "add-bot", title: "إضافة البوت", icon: Bot },
      { id: "first-setup", title: "الإعداد الأول", icon: Settings },
    ],
  },
  {
    label: "Drox Agent",
    sections: [
      { id: "agent-overview", title: "نظرة عامة", icon: Zap, color: ORANGE },
      { id: "channels", title: "القنوات والفئات", icon: Hash },
      { id: "roles", title: "الأدوار والصلاحيات", icon: Crown },
      { id: "members", title: "إدارة الأعضاء", icon: Users },
      { id: "messages", title: "الرسائل والإيمبدات", icon: MessageSquare },
      { id: "music", title: "الموسيقى والصوت", icon: Volume2 },
      { id: "levels", title: "نظام المستويات", icon: BarChart2 },
    ],
  },
  {
    label: "لوحة التحكم",
    sections: [
      { id: "server-setup", title: "إعدادات السيرفر", icon: Settings },
      { id: "protection", title: "نظام الحماية", icon: Shield, color: "#E53E3E" },
      { id: "welcome", title: "رسائل الترحيب", icon: Gift },
      { id: "tickets", title: "نظام التذاكر", icon: Ticket },
      { id: "autorole", title: "الأدوار التلقائية", icon: UserCheck },
      { id: "levelspage", title: "إعدادات المستويات", icon: BarChart2 },
      { id: "rollback", title: "استرجاع السيرفر", icon: RefreshCw, color: "#8B5CF6" },
    ],
  },
  {
    label: "Drox Codex",
    sections: [
      { id: "codex-overview", title: "ما هو Drox Codex؟", icon: Globe, color: ORANGE },
      { id: "codex-build", title: "بناء المشاريع", icon: Zap },
    ],
  },
  {
    label: "الاشتراكات",
    sections: [
      { id: "plans", title: "الخطط والأسعار", icon: Star, color: "#F59E0B" },
      { id: "activate-pro", title: "تفعيل PRO", icon: CheckCircle },
    ],
  },
  {
    label: "القانونية",
    sections: [
      { id: "privacy", title: "سياسة الخصوصية", icon: Shield, color: "#6366F1" },
      { id: "terms", title: "شروط الاستخدام", icon: FileCode, color: "#6366F1" },
    ],
  },
];

export const ALL_SECTIONS = NAV.flatMap(c => c.sections);
