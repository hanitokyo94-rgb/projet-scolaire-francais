import React from "react";
import {
  Sparkles, Bot, Settings, Coins, Brain, BarChart3, Star, Lock, CreditCard,
  BadgeCheck, Settings2, ShieldCheck, Gift, Ticket, ClipboardList, UserCheck,
  Trophy, Workflow, Mic, Timer, MousePointerClick, Radio, Key,
  ScrollText, RotateCcw, Crown, HelpCircle, Shield, FileText, AlertTriangle,
} from "@/components/ui/glass-icons";

/* ── Theme tokens ────────────────────────────────────────────────
   Mintlify-style two-theme docs with a strictly ACHROMATIC identity:
   dark mode is pure black / white / neutral gray (user requirement),
   light mode is paper white / ink black. The accent exists only to
   drive emphasis via brightness — never via hue. Sections import the
   exported aliases for inline styles; the docs root writes the real
   values as CSS custom properties, so light/dark reacts with zero
   prop drilling. */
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
  /** Emphasis foreground (headings, active items). Neutral in both themes. */
  accent: string;
  /** Readable color to place ON TOP of the accent (button label). */
  accentContrast: string;
  accentSoft: string;
  headerBg: string;
  codeBg: string;
  codeHeader: string;
  codeText: string;
}

export const DOCS_LIGHT: DocsPalette = {
  bg: "#FFFFFF",
  text: "#18181B",
  sub: "#71717A",
  border: "#E4E4E7",
  card: "#FAFAFA",
  hover: "rgba(0,0,0,0.045)",
  accent: "#18181B",
  accentContrast: "#FFFFFF",
  accentSoft: "rgba(0,0,0,0.05)",
  headerBg: "rgba(255,255,255,0.86)",
  codeBg: "#111113",
  codeHeader: "#1C1C1F",
  codeText: "#D4D4D8",
};

export const DOCS_DARK: DocsPalette = {
  bg: "#0A0A0B",
  text: "#F4F4F5",
  sub: "#A1A1AA",
  border: "rgba(255,255,255,0.09)",
  card: "#131315",
  hover: "rgba(255,255,255,0.05)",
  accent: "#FAFAFA",
  accentContrast: "#0A0A0B",
  accentSoft: "rgba(255,255,255,0.08)",
  headerBg: "rgba(10,10,11,0.82)",
  codeBg: "#0D0D0F",
  codeHeader: "#17171A",
  codeText: "#D4D4D8",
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
    "--docs-accent-contrast": p.accentContrast,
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

/* ── Docs map — mirrors the REAL dashboard 1:1 ───────────────────
   Every sidebar group/feature of the Drox dashboard has a page here.
   No Drox Codex (removed by user request). All icons are the same
   Nucleo frosted-glass set the dashboard uses. */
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
    label: "الذكاء والرصيد",
    sections: [
      { id: "ai-credits", title: "نظام الرصيد والاستهلاك", icon: Coins },
      { id: "models", title: "مودالات الذكاء", icon: Brain },
      { id: "usage", title: "صفحة الاستخدام", icon: BarChart3 },
    ],
  },
  {
    label: "الباقات والفوترة",
    sections: [
      { id: "plans", title: "الباقات والأسعار", icon: Star },
      { id: "limits", title: "نظام الحدود والأقفال", icon: Lock },
      { id: "membership", title: "العضوية والفوترة", icon: CreditCard },
      { id: "activate", title: "التفعيل وأكواد الرصيد", icon: BadgeCheck },
    ],
  },
  {
    label: "إدارة السيرفر",
    sections: [
      { id: "server-setup", title: "إعدادات السيرفر", icon: Settings2 },
      { id: "protection", title: "نظام الحماية", icon: ShieldCheck },
      { id: "welcome", title: "الترحيب والمغادرة", icon: Gift },
      { id: "tickets", title: "نظام التذاكر", icon: Ticket },
      { id: "applications", title: "نظام الطلبات", icon: ClipboardList },
      { id: "autorole", title: "الرتب التلقائية", icon: UserCheck },
      { id: "levels", title: "نظام المستويات", icon: Trophy },
      { id: "autosystems", title: "الأنظمة التلقائية", icon: Workflow },
      { id: "tempvoice", title: "الرومات الصوتية المؤقتة", icon: Mic },
      { id: "scheduler", title: "جدولة المهام", icon: Timer },
      { id: "custom-actions", title: "الإجراءات المخصصة", icon: MousePointerClick },
      { id: "notifications", title: "إشعارات المنصات", icon: Radio },
      { id: "permissions", title: "إدارة الصلاحيات", icon: Key },
      { id: "logs", title: "سجلات السيرفر", icon: ScrollText },
      { id: "rollback", title: "النسخ الاحتياطي والاسترجاع", icon: RotateCcw },
      { id: "max-features", title: "مزايا MAX الحصرية", icon: Crown },
    ],
  },
  {
    label: "المساعدة",
    sections: [
      { id: "errors", title: "الأخطاء والمشاكل", icon: AlertTriangle },
      { id: "faq", title: "الأسئلة الشائعة", icon: HelpCircle },
    ],
  },
  {
    label: "القانونية",
    sections: [
      { id: "privacy", title: "سياسة الخصوصية", icon: Shield },
      { id: "terms", title: "شروط الاستخدام", icon: FileText },
    ],
  },
];

export const ALL_SECTIONS = NAV.flatMap(c => c.sections);
