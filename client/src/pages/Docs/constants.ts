import { Bot, Zap, Shield, Settings, Star, Users, Hash, Volume2, MessageSquare, Gift, BarChart2, RefreshCw, Ticket, UserCheck, Globe, CheckCircle, Crown, Sparkles, FileCode } from "lucide-react";

export const ORANGE = "#ffffff";
export const BG = "#F0EBE3";
export const DARK = "#1A1A1A";
export const DARK_CARD = "#2A2A2A";
export const PEACH = "#F5C4AF";
export const GRAY_CARD = "#E2DDD8";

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
