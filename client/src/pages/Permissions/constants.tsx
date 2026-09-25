import { Award, BarChart3, Bell, Bot, Braces, Clock, Code, Cpu, FileSpreadsheet, FileText, Flame, Gift, LayoutDashboard, List, Lock, MessageSquare, Mic, Palette, Plug, RotateCcw, ScrollText, Shield, Sparkles, Star, Ticket, UserCheck, UserPlus } from "@/components/ui/glass-icons";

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
  // Pages that previously could NOT be granted (missing from the registry):
  manage_commands: { ar: "الأوامر", en: "Commands" },
  manage_suggestions: { ar: "الاقتراحات", en: "Suggestions" },
  manage_giveaways: { ar: "الجيف اواي", en: "Giveaways" },
  manage_colors: { ar: "ألوان الرتب", en: "Color Roles" },
  manage_streak: { ar: "الستريك", en: "Streak" },
  manage_adan: { ar: "القسم الإسلامي", en: "Islamic Section" },
  manage_invite_tracker: { ar: "متتبع الدعوات", en: "Invite Tracker" },
  // Was grouped but unlabeled (rendered without a name):
  manage_applications: { ar: "التقديمات", en: "Applications" },
};

export const ALL_SCOPES = Object.keys(SCOPE_LABELS);

export const LEVELS = [
  { value: "co-admin", ar: "مساعد أونر", en: "Co-Admin" },
  { value: "moderator", ar: "مشرف", en: "Moderator" },
  { value: "viewer", ar: "مشاهد", en: "Viewer" },
  { value: "custom", ar: "مخصص", en: "Custom" },
];

export const PRESET_ROLE_COLORS = [
  "#f97316", // Orange
  "#3b82f6", // Blue
  "#8b5cf6", // Purple
  "#10b981", // Emerald
  "#ec4899", // Pink
  "#eab308", // Amber
  "#06b6d4", // Cyan
  "#ef4444", // Red
  "#64748b", // Slate
];

export const SCOPE_GROUPS = [
  {
    title: { ar: "عام", en: "GENERAL" },
    scopes: [
      { id: "view_overview", icon: "LayoutDashboard" },
      { id: "manage_server_setup", icon: "Plug" },
      { id: "manage_botprofile", icon: "Bot" },
      { id: "view_usage", icon: "BarChart3" },
      { id: "manage_commands", icon: "Braces" },
      { id: "manage_permissions", icon: "Lock" },
    ],
  },
  {
    title: { ar: "الذكاء الاصطناعي", en: "AI" },
    scopes: [{ id: "manage_character", icon: "Sparkles" }],
  },
  {
    title: { ar: "الأمن والرقابة", en: "SECURITY & LOGS" },
    scopes: [
      { id: "view_logs", icon: "FileText" },
      { id: "manage_logs", icon: "List" },
      { id: "manage_protection", icon: "Shield" },
      { id: "manage_auto_systems", icon: "Cpu" },
      { id: "manage_rollback", icon: "RotateCcw" },
    ],
  },
  {
    title: { ar: "المجتمع والتفاعل", en: "COMMUNITY" },
    scopes: [
      { id: "manage_welcome", icon: "UserPlus" },
      { id: "manage_levels", icon: "Star" },
      { id: "manage_autorole", icon: "UserCheck" },
      { id: "manage_custom_messages", icon: "MessageSquare" },
      { id: "manage_suggestions", icon: "Award" },
      { id: "manage_giveaways", icon: "Gift" },
      { id: "manage_colors", icon: "Palette" },
      { id: "manage_streak", icon: "Flame" },
      { id: "manage_invite_tracker", icon: "Users" },
    ],
  },
  {
    title: { ar: "إسلامي", en: "ISLAMIC" },
    scopes: [{ id: "manage_adan", icon: "ScrollText" }],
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
    ],
  },
];

export function getScopeIcon(name: string, className?: string) {
  const props = { className: className || "w-4 h-4 shrink-0" };
  const icons: Record<string, JSX.Element> = {
    LayoutDashboard: <LayoutDashboard {...props} />,
    Plug: <Plug {...props} />,
    Bot: <Bot {...props} />,
    BarChart3: <BarChart3 {...props} />,
    Lock: <Lock {...props} />,
    Sparkles: <Sparkles {...props} />,
    FileText: <FileText {...props} />,
    List: <List {...props} />,
    Shield: <Shield {...props} />,
    Cpu: <Cpu {...props} />,
    RotateCcw: <RotateCcw {...props} />,
    UserPlus: <UserPlus {...props} />,
    Star: <Star {...props} />,
    UserCheck: <UserCheck {...props} />,
    MessageSquare: <MessageSquare {...props} />,
    Ticket: <Ticket {...props} />,
    Mic: <Mic {...props} />,
    Clock: <Clock {...props} />,
    Code: <Code {...props} />,
    FileSpreadsheet: <FileSpreadsheet {...props} />,
    Bell: <Bell {...props} />,
    Braces: <Braces {...props} />,
    Award: <Award {...props} />,
    Gift: <Gift {...props} />,
    Palette: <Palette {...props} />,
    Flame: <Flame {...props} />,
    ScrollText: <ScrollText {...props} />,
  };
  return icons[name] || <Lock {...props} />;
}
