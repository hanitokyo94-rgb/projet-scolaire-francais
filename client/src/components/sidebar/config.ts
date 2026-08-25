import {
  IconDashboard, IconSetup, IconBotProfile, IconCharacterAI, IconImageLibrary, IconUsage, IconBilling,
  IconLogs, IconServerLogs, IconProtection, IconRollback, IconPermissions,
  IconLevels, IconWelcome, IconAutoRole, IconAutoSystems, IconCustomizeMsg,
  IconTickets, IconTempVoice, IconScheduler, IconCustomActions, IconApplications,
  IconYouTube, IconTikTok, IconTwitch, IconKick, IconHome, IconMembership
} from "./icons";
import { NavEntry } from "./types";

export function useNavigationConfig(lang: string, guildId: string | null, isAdmin: boolean) {
  const rawDiscordCategories = [
    {
      category: lang === "ar" ? "عام" : "GENERAL",
      items: [
        { title: lang === "ar" ? "نظرة عامة" : "Overview", url: `/dashboard/${guildId}/overview`, icon: IconDashboard, requiredPerm: "view_overview" },
        { title: lang === "ar" ? "إعداد السيرفر" : "Server Setup", url: `/dashboard/${guildId}/server-setup`, icon: IconSetup, requiredPerm: "manage_server_setup" },
        { title: lang === "ar" ? "ملف البوت" : "Bot Profile", url: `/dashboard/${guildId}/botprofile`, icon: IconBotProfile, requiredPerm: "manage_botprofile" },
        { title: lang === "ar" ? "شخصية الذكاء" : "AI Character", url: `/dashboard/${guildId}/characterai`, icon: IconCharacterAI, requiredPerm: "manage_character" },
        { title: lang === "ar" ? "مكتبة الصور" : "Image Library", url: `/dashboard/${guildId}/image-library`, icon: IconImageLibrary, requiredPerm: "view_overview" },
        { title: lang === "ar" ? "الاستخدام" : "Usage", url: `/dashboard/${guildId}/usage`, icon: IconUsage, requiredPerm: "view_usage" },
        { title: lang === "ar" ? "الفواتير والاشتراك" : "Billing", url: `/dashboard/${guildId}/billing`, icon: IconBilling, requiredPerm: "view_overview" },
      ],
    },
    {
      category: lang === "ar" ? "الأمن والحماية" : "SECURITY",
      items: [
        { title: lang === "ar" ? "سجل لوحة التحكم" : "Dashboard Logs", url: `/dashboard/${guildId}/logs`, icon: IconLogs, requiredPerm: "view_logs" },
        {
          title: lang === "ar" ? "سجلات السيرفر" : "Server Logs",
          url: `/dashboard/${guildId}/server-logs`,
          icon: IconServerLogs,
          requiredPerm: "manage_logs",
        },
        { title: lang === "ar" ? "الحماية" : "Protection", url: `/dashboard/${guildId}/protection`, icon: IconProtection, requiredPerm: "manage_protection" },
        { title: lang === "ar" ? "نسخ احتياطي" : "Rollback", url: `/dashboard/${guildId}/rollback`, icon: IconRollback, requiredPerm: "manage_rollback" },
        { title: lang === "ar" ? "إدارة الصلاحيات" : "Permissions", url: `/dashboard/${guildId}/permissions`, icon: IconPermissions, requiredPerm: "manage_permissions" },
      ],
    },
    {
      category: lang === "ar" ? "التفاعل والأنظمة" : "ENGAGEMENT",
      items: [
        { title: lang === "ar" ? "نظام المستويات" : "Leveling", url: `/dashboard/${guildId}/levels`, icon: IconLevels, requiredPerm: "manage_levels" },
        {
          title: lang === "ar" ? "إعدادات الترحيب" : "Welcome Settings",
          url: `/dashboard/${guildId}/welcome`,
          icon: IconWelcome,
          requiredPerm: "manage_welcome",
        },
        { title: lang === "ar" ? "الرتب التلقائية" : "Auto Role", url: `/dashboard/${guildId}/autorole`, icon: IconAutoRole, requiredPerm: "manage_autorole" },
        { title: lang === "ar" ? "الأنظمة التلقائية" : "Auto Systems", url: `/dashboard/${guildId}/auto-systems`, icon: IconAutoSystems, requiredPerm: "manage_auto_systems" },
        { title: lang === "ar" ? "تخصيص الرسائل" : "Customize Messages", url: `/dashboard/${guildId}/customize-msg`, icon: IconCustomizeMsg, requiredPerm: "manage_custom_messages" },
      ],
    },
    {
      category: lang === "ar" ? "الأدوات والخدمات" : "UTILITIES",
      items: [
        { title: lang === "ar" ? "نظام التذاكر" : "Tickets", url: `/dashboard/${guildId}/tickets`, icon: IconTickets, requiredPerm: "manage_tickets" },
        { title: lang === "ar" ? "الرومات المؤقتة" : "Temp Voice", url: `/dashboard/${guildId}/tempvoice`, icon: IconTempVoice, requiredPerm: "manage_tempvoice" },
        { title: lang === "ar" ? "جدولة المهام" : "Task Scheduler", url: `/dashboard/${guildId}/scheduler`, icon: IconScheduler, requiredPerm: "manage_scheduler" },
        { title: lang === "ar" ? "الإجراءات المخصصة" : "Custom Actions", url: `/dashboard/${guildId}/custom-actions`, icon: IconCustomActions, requiredPerm: "manage_custom_actions" },
        { title: lang === "ar" ? "نظام التقديمات" : "Applications", url: `/dashboard/${guildId}/applications`, icon: IconApplications, requiredPerm: "manage_applications" },
      ],
    },
    {
      category: lang === "ar" ? "ستريمنغ" : "STREAMING",
      items: [
        { title: "YouTube", url: `/dashboard/${guildId}/youtube`, icon: IconYouTube, requiredPerm: "manage_notifications" },
        { title: "TikTok", url: `/dashboard/${guildId}/tiktok`, icon: IconTikTok, requiredPerm: "manage_notifications" },
        { title: "Twitch", url: `/dashboard/${guildId}/twitch`, icon: IconTwitch, requiredPerm: "manage_notifications" },
        { title: "Kick", url: `/dashboard/${guildId}/kick`, icon: IconKick, requiredPerm: "manage_notifications" },
      ],
    },
  ];

  const personalCategories = [
    {
      category: lang === "ar" ? "الرئيسية" : "MAIN",
      items: [
        { title: lang === "ar" ? "الرئيسية" : "Dashboard", url: "/dashboard", icon: IconHome },
        { title: lang === "ar" ? "عضوية السيرفر" : "Membership", url: "/dashboard/membership", icon: IconMembership },
      ],
    },
    ...(isAdmin ? [{
      category: lang === "ar" ? "النظام" : "SYSTEM",
      items: [
        {
          title: lang === "ar" ? "🔐 لوحة الأدمن" : "🔐 Admin Panel",
          url: "/admin",
          icon: IconProtection,
        },
      ],
    }] : []),
  ];

  return { rawDiscordCategories, personalCategories };
}
