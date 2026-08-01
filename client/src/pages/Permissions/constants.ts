import React from "react";
import { LayoutDashboard, Plug, Bot, BarChart3, Lock, Sparkles, FileText, List, Shield, Cpu, RotateCcw, UserPlus, Star, UserCheck, MessageSquare, Ticket, Mic, Clock, Code, FileSpreadsheet, Bell } from "lucide-react";

export const SCOPE_LABELS: Record<string, { ar: string; en: string }> = {
  manage_permissions: { ar: "إدارة الصلاحيات", en: "Manage Permissions" },
  manage_protection: { ar: "الحماية", en: "Protection" },
  manage_welcome: { ar: "الترحيب", en: "Welcome" },
  manage_levels: { ar: "المستويات", en: "Leveling" },
  manage_tickets: { ar: "التذاكر", en: "Tickets" },
  manage_tempvoice: { ar: "الرومات المؤقتة", en: "Temp Voice" },
  manage_scheduler: { ar: "جدولة المهام", en: "Task Scheduler" },
  manage_autorole: { ar: "الرتب التلقائية", en: "Auto Role" },
  manage_botprofile: { ar: "ملف البوت", en: "Bot Profile" },
  manage_character: { ar: "شخصية الذكاء", en: "AI Character" },
  manage_custom_actions: { ar: "الإجراءات المخصصة", en: "Custom Actions" },
  manage_rollback: { ar: "النسخ الاحتياطي", en: "Rollback" },
  manage_notifications: { ar: "الإشعارات", en: "Notifications" },
  manage_server_setup: { ar: "إعداد السيرفر", en: "Server Setup" },
  manage_logs: { ar: "سجلات السيرفر", en: "Server Logs" },
  manage_auto_systems: { ar: "الأنظمة التلقائية", en: "Auto Systems" },
  manage_custom_messages: { ar: "تخصيص الرسائل", en: "Customize Messages" },
  view_logs: { ar: "عرض السجلات", en: "View Logs" },
  view_usage: { ar: "عرض الاستخدام", en: "View Usage" },
  view_overview: { ar: "عرض النظرة العامة", en: "View Overview" },
};

export const LEVELS = [
  { value: "co-admin", ar: "مساعد أونر", en: "Co-Admin" },
  { value: "moderator", ar: "مشرف", en: "Moderator" },
  { value: "viewer", ar: "مشاهد", en: "Viewer" },
  { value: "custom", ar: "مخصص", en: "Custom" },
];

export const SCOPE_GROUPS = [
  {
    title: { ar: "عام", en: "GENERAL" },
    scopes: [
      { id: "view_overview", icon: "LayoutDashboard" },
      { id: "manage_server_setup", icon: "Plug" },
      { id: "manage_botprofile", icon: "Bot" },
      { id: "view_usage", icon: "BarChart3" },
      { id: "manage_permissions", icon: "Lock" },
    ]
  },
  {
    title: { ar: "الذكاء الاصطناعي", en: "AI" },
    scopes: [
      { id: "manage_character", icon: "Sparkles" },
    ]
  },
  {
    title: { ar: "الأمن والرقابة", en: "SECURITY & LOGS" },
    scopes: [
      { id: "view_logs", icon: "FileText" },
      { id: "manage_logs", icon: "List" },
      { id: "manage_protection", icon: "Shield" },
      { id: "manage_auto_systems", icon: "Cpu" },
      { id: "manage_rollback", icon: "RotateCcw" },
    ]
  },
  {
    title: { ar: "المجتمع والتفاعل", en: "COMMUNITY" },
    scopes: [
      { id: "manage_welcome", icon: "UserPlus" },
      { id: "manage_levels", icon: "Star" },
      { id: "manage_autorole", icon: "UserCheck" },
      { id: "manage_custom_messages", icon: "MessageSquare" },
    ]
  },
  {
    title: { ar: "الأدوات والخدمات", en: "UTILITIES" },
    scopes: [
      { id: "manage_tickets", icon: "Ticket" },
      { id: "manage_tempvoice", icon: "Mic" },
      { id: "manage_scheduler", icon: "Clock" },
      { id: "manage_custom_actions", icon: "Code" },
      { id: "manage_applications", icon: "FileSpreadsheet" },
      { id: "manage_notifications", icon: "Bell" },
    ]
  }
];

export function getScopeIcon(name: string, className?: string) {
  const props = { className: className || "w-4 h-4 shrink-0" };
  const icons: Record<string, any> = {
    LayoutDashboard: React.createElement(LayoutDashboard, props),
    Plug: React.createElement(Plug, props),
    Bot: React.createElement(Bot, props),
    BarChart3: React.createElement(BarChart3, props),
    Lock: React.createElement(Lock, props),
    Sparkles: React.createElement(Sparkles, props),
    FileText: React.createElement(FileText, props),
    List: React.createElement(List, props),
    Shield: React.createElement(Shield, props),
    Cpu: React.createElement(Cpu, props),
    RotateCcw: React.createElement(RotateCcw, props),
    UserPlus: React.createElement(UserPlus, props),
    Star: React.createElement(Star, props),
    UserCheck: React.createElement(UserCheck, props),
    MessageSquare: React.createElement(MessageSquare, props),
    Ticket: React.createElement(Ticket, props),
    Mic: React.createElement(Mic, props),
    Clock: React.createElement(Clock, props),
    Code: React.createElement(Code, props),
    FileSpreadsheet: React.createElement(FileSpreadsheet, props),
    Bell: React.createElement(Bell, props),
  };
  return icons[name] || React.createElement(Lock, props);
}
