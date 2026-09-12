// navData.tsx — DATA layer for the dashboard sidebar.
// Icon system: real glassmorphism SVGs fetched from nucleoapp.com/svg-glass-icons
// (generated into sidebar/nucleoIcons.tsx), iOS-style brand app icons for the
// streaming platforms and the logout glyph. Presentation lives in
// sidebar/TreeNavigation.tsx; permissions filtering is data-driven below.
import React from "react";
import { nuc } from "./nucleoIcons";
import { listAgentChats } from "@/pages/AdminPanel/agent-chats";
import {
  BrandX, BrandInstagram, BrandFacebook, BrandThreads, BrandReddit,
  BrandSpotify, BrandSoundCloud, BrandTelegram, BrandRumble, BrandVimeo,
  BrandGitHub, BrandSteam, BrandBilibili, BrandVK,
  BrandBluesky, BrandApplePodcasts, BrandRoblox,
  type BrandIconProps,
} from "@/components/brand-icons";

// A single sidebar entry. A leaf is a plain link; an entry with `children`
// renders as a nested collapsible group (each child is itself a NavEntry).
type NavIcon = (p: { active?: boolean }) => React.ReactNode;
export type { NavIcon };
interface NavEntry {
  title: string;
  url: string;
  icon: NavIcon;
  disabled?: boolean;
  requiredPerm?: string;
  /**
   * Marks a leaf whose siblings share one pathname and differ only by `?tab=`.
   * Such leaves are matched with `isSectionActive` instead of `isLeafActive`,
   * which would otherwise highlight the default entry on every sub-page.
   */
  section?: boolean;
  /**
   * Draws the classic branching roots (├─ ├─ ╰─) under this nested group.
   * Groups without the flag render as a plain list (indent, no lines).
   * Only the four rooted groups use it: Welcome Settings, Tickets,
   * APPLICATIONS and NOTIFICATIONS. Such groups also start expanded.
   */
  treeLines?: boolean;
  children?: NavEntry[];
  /** Small glass badge rendered after the label (e.g. "MAX"). */
  badge?: string;
  /**
   * Gated entry: clicking it NEVER opens the page for non-MAX users —
   * the sidebar blocks the navigation and floats the upgrade frame above
   * the current screen instead. The gated pages themselves also bounce
   * (direct URL access) via the same global frame.
   */
  requiresMax?: boolean;
  /**
   * Compact expander (used by NOTIFICATIONS): renders as a bare thin-text
   * "+ More" row (no glass tile, no background, no border) that collapses
   * the secondary `children` platforms so the category stays short. Opens
   * automatically whenever one of the hidden children is the active page.
   */
  moreGroup?: boolean;
}
// Brand color as CSS variable — use in inline styles (div backgrounds, borders, text)
const BRAND = "hsl(var(--brand))";
// Keep ORANGE pointing to BRAND for all non-SVG inline style uses
const ORANGE = BRAND;

// wouter's `location` is the pathname only; nested section links carry a
// `?tab=` query. This resolves active state against both.
function tabOf(qs: string): string | null {
  return qs ? new URLSearchParams(qs.replace(/^\?/, "")).get("tab") : null;
}
function isLeafActive(url: string, location: string): boolean {
  const [urlPath] = url.split("?");
  const normalizedUrl = urlPath.length > 1 ? urlPath.replace(/\/$/, "") : urlPath;
  const normalizedLocation = location.length > 1 ? location.replace(/\/$/, "") : location;

  // Sidebar leaves represent concrete destinations. Match the complete
  // pathname only, so Dashboard cannot remain active on Membership.
  return normalizedLocation === normalizedUrl;
}
// Section children of a nested group all share one pathname and differ only by
// `?tab=`. The default section (url without a tab) is active when no tab is set.
function isSectionActive(url: string, location: string, search: string): boolean {
  const [path, urlQs] = url.split("?");
  if (location !== path) return false;
  const urlParams = new URLSearchParams(urlQs ?? "");
  const searchParams = new URLSearchParams(search.replace(/^\?/, ""));
  if ((urlParams.get("tab") ?? null) !== (searchParams.get("tab") ?? null)) return false;
  // Agent-admin conversation rows carry ?chat=<id>. A row matches only its
  // own conversation; the generic tab entry ("New chat") stays idle while a
  // specific conversation is open. Entries without a chat param behave
  // exactly as before (tab-only match).
  return (urlParams.get("chat") ?? null) === (searchParams.get("chat") ?? null);
}

// IconLogout — glass logout glyph for the sidebar footer
// Nucleo glass glyph — custom "logout" (door + exit arrow, hand-designed in
// glassCustom.tsx to match the frosted-glass set) — same frosted-glass
// shading as every other dashboard icon.
const IconLogout = nuc("logout");

/* ── Streaming platform marks — real brand designs, iOS app-icon style ──
   Each mark is an iOS squircle (rounded square + top gloss + hairline rim
   + soft drop shadow) filled with the platform's true brand colors and its
   real logo, so the notifications group reads like a home-screen folder.  */
const TIKTOK_NOTE = "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";
const TWITCH_GLITCH = "M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z";
const KICK_K = "M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z";

// Bare brand marks — NO squircle background (user: the colored squares under
// these icons distorted the sidebar's look). Each logo renders as a bare
// glyph in its brand color so it sits naturally next to the glass glyphs.
const BrandMark = ({
  children,
  shadow = "rgba(0,0,0,0.35)",
}: {
  children: React.ReactNode;
  shadow?: string;
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className="w-[18px] h-[18px]"
    aria-hidden="true"
    style={{ filter: `drop-shadow(0 1px 2px ${shadow})` }}
  >
    {children}
  </svg>
);

const IconYouTube = () => (
  <BrandMark>
    {/* rounded-rect play badge outline + play mark, brand red */}
    <rect x="2" y="5.5" width="20" height="13" rx="4" fill="#FF0033" opacity="0.92" />
    <path d="M10.3 9.2 L15.6 12 L10.3 14.8 Z" fill="#ffffff" />
  </BrandMark>
);
const IconTikTok = () => (
  <BrandMark shadow="rgba(37,244,238,0.25)">
    <g transform="translate(4.2 3.6) scale(0.65)">
      <path d={TIKTOK_NOTE} fill="#25F4EE" opacity="0.9" />
    </g>
    <g transform="translate(5.7 5.2) scale(0.65)">
      <path d={TIKTOK_NOTE} fill="#FE2C55" opacity="0.9" />
    </g>
    <g transform="translate(4.95 4.4) scale(0.65)">
      <path d={TIKTOK_NOTE} fill="#ffffff" />
    </g>
  </BrandMark>
);
const IconTwitch = () => (
  <BrandMark shadow="rgba(164,91,255,0.3)">
    <g transform="translate(3.2 2.6) scale(0.72)"><path d={TWITCH_GLITCH} fill="#A45BFF" /></g>
  </BrandMark>
);
const IconKick = () => (
  <BrandMark shadow="rgba(104,255,56,0.28)">
    <g transform="translate(4.2 3.2) scale(0.66)"><path d={KICK_K} fill="#53FC18" /></g>
  </BrandMark>
);

/* ── additional platform brand icons (official simple-icons marks) ── */
const sidebarBrand = (Brand: (p: BrandIconProps) => React.ReactElement, color: string, shadow?: string) =>
  () => <Brand className="w-[18px] h-[18px]" color={color} style={{ filter: shadow ? `drop-shadow(0 1px 2px ${shadow})` : undefined }} />;
const IconXBrand = sidebarBrand(BrandX, "#1D9BF0", "rgba(29,155,240,0.28)");
const IconInstagramBrand = sidebarBrand(BrandInstagram, "#E4405F", "rgba(228,64,95,0.28)");
const IconFacebookBrand = sidebarBrand(BrandFacebook, "#1877F2", "rgba(24,119,242,0.28)");
const IconThreadsBrand = sidebarBrand(BrandThreads, "#8E8E93", "rgba(142,142,147,0.24)");
const IconRedditBrand = sidebarBrand(BrandReddit, "#FF4500", "rgba(255,69,0,0.28)");
const IconSpotifyBrand = sidebarBrand(BrandSpotify, "#1DB954", "rgba(29,185,84,0.28)");
const IconSoundCloudBrand = sidebarBrand(BrandSoundCloud, "#FF5500", "rgba(255,85,0,0.28)");
const IconTelegramBrand = sidebarBrand(BrandTelegram, "#229ED9", "rgba(34,158,217,0.28)");
const IconRumbleBrand = sidebarBrand(BrandRumble, "#85C742", "rgba(133,199,66,0.28)");
const IconVimeoBrand = sidebarBrand(BrandVimeo, "#1AB7EA", "rgba(26,183,234,0.28)");
const IconGitHubBrand = sidebarBrand(BrandGitHub, "#8B5CF6", "rgba(139,92,246,0.28)");
const IconSteamBrand = sidebarBrand(BrandSteam, "#66C0F4", "rgba(102,192,244,0.28)");
const IconBilibiliBrand = sidebarBrand(BrandBilibili, "#00A1D6", "rgba(0,161,214,0.28)");
const IconVKBrand = sidebarBrand(BrandVK, "#0077FF", "rgba(0,119,255,0.28)");
const IconBlueskyBrand = sidebarBrand(BrandBluesky, "#0285FF", "rgba(2,133,255,0.28)");
const IconPodcastsBrand = sidebarBrand(BrandApplePodcasts, "#9933CC", "rgba(153,51,204,0.28)");
const IconRobloxBrand = sidebarBrand(BrandRoblox, "#E2231A", "rgba(226,35,26,0.28)");

/* ── Nucleo glass icon mapping (one glyph per sidebar destination) ─── */
const IconDashboard = nuc("grid-2");            // Overview
const IconAdminAgent = nuc("magic-wand-sparkle"); // Admin Agent
const IconSetup = nuc("nut");                   // Server Setup / Model Registry
const IconUsage = nuc("gauge");                 // Usage
const IconSettings = nuc("gear");               // user personal settings
const IconSuggestions = nuc("thumbs-up");       // Suggestions system (new section)
const IconColors = nuc("color-palette");        // Color Roles system (new section)
const IconCommands = nuc("button");             // Commands manager (new section)
const IconStreak = nuc("flame");               // Streak & points economy (new section)
const IconBilling = nuc("circle-coin");         // Admin Pricing
const IconProtection = nuc("crosshairs");       // Protection / AI Providers
const IconRollback = nuc("tree");               // Rollback
const IconTickets = nuc("ticket");            // Tickets / Discount Codes
const IconTempVoice = nuc("headphones");        // Temp Voice / Lavalink Nodes
const IconScheduler = nuc("calendar");          // Task Scheduler
const IconLevels = nuc("star");                 // Leveling / Plans
const IconHome = nuc("house");                  // Dashboard / Billing Config
const IconMembership = nuc("credit-cards");     // Membership
const IconAutoRole = nuc("users");              // Auto Role
const IconBotProfile = nuc("user");             // Bot Profile
const IconCharacterAI = nuc("magic-wand-sparkle"); // AI Character
const IconCustomActions = nuc("button");        // Custom Actions
const IconWelcome = nuc("handwave");           // Welcome Settings — waving-hand glass glyph (custom)
const IconPermissions = nuc("tasks");           // Permissions
const IconLogs = nuc("file");                   // Dashboard Logs (guild audit) / Admin Audit Logs
const IconServerLogs = nuc("files");            // Server Logs
const IconAutoSystems = nuc("toggle");          // Auto Systems
const IconCustomizeMsg = nuc("pen");            // Customize Messages
const IconAppPanels = nuc("rect-layout-grid");  // Applications Panels
const IconAppSubmissions = nuc("inbox");        // Applications Submissions
const IconAppAnalytics = nuc("square-chart-line"); // Applications Analytics
// Welcome Settings children
const IconWelcomeMember = nuc("heart");
const IconWelcomeImage = nuc("image");
const IconWelcomeGoodbye = nuc("circle-arrow-right");
const IconWelcomeGreet = nuc("msgs");
const IconWelcomeBoost = nuc("rocket");
// Categories
const IconCategoryGeneral = nuc("grid");
const IconCategorySecurity = nuc("lock");
const IconCategoryEngagement = nuc("sparkle");
const IconCategoryUtilities = nuc("gear");
const IconCategoryApplications = nuc("clipboard-check");
const IconCategoryNotifications = nuc("bell");
const IconCategoryAdmin = nuc("gauge");
const IconCategoryMain = nuc("app-stack");
// Admin-panel-only glyphs (avoid duplicate icons inside one section)
const IconGuilds = nuc("sitemap");
const IconSubCodes = nuc("duplicate-plus");
const IconAdminUsers = nuc("users");
const IconBans = nuc("triangle-warning");
const IconModelStatus = nuc("circle-chart-line");
const IconBotConfig = nuc("gear");
// Agent Admin conversation rows (own sidebar category)
const IconAgentNewChat = nuc("duplicate-plus");
const IconAgentChat = nuc("msgs");

/* ── Public data API ───────────────────────────────────────────── */

export interface NavCategory {
  category: string;
  icon?: NavIcon;
  /** Categories start expanded unless they opt out (tree-view groups). */
  defaultOpen?: boolean;
  /** Draws the branching roots (├─ ├─ ╰─) under this category header.
   *  Only the four rooted groups use it; other categories render plain. */
  treeLines?: boolean;
  items: NavEntry[];
}

export interface NavPerms {
  isFullAccess: boolean;
  permsLoading: boolean;
  canView: (perm?: string) => boolean;
  canManage: (perm?: string) => boolean;
}

export interface BuildNavDataOpts {
  lang: string;
  guildId: string | null;
  isAdminMode: boolean;
  isAdmin: boolean;
  adminCheckDone: boolean;
}

// Builds the full (unfiltered) navigation tree for both dashboard modes.
export function buildNavData(opts: BuildNavDataOpts): {
  discordCategories: NavCategory[];
  personalCategories: NavCategory[];
} {
  const { lang, guildId, isAdminMode, isAdmin, adminCheckDone } = opts;
    const rawDiscordCategories = [
      {
        category: lang === "ar" ? "عام" : "GENERAL",
        icon: IconCategoryGeneral,
        items: [
          { title: lang === "ar" ? "نظرة عامة" : "Overview",         url: `/dashboard/${guildId}/overview`,    icon: IconDashboard, requiredPerm: "view_overview" },
          { title: lang === "ar" ? "إعداد السيرفر" : "Server Setup", url: `/dashboard/${guildId}/server-setup`, icon: IconSetup, requiredPerm: "manage_server_setup" },
          { title: lang === "ar" ? "ملف البوت" : "Bot Profile",           url: `/dashboard/${guildId}/botprofile`,  icon: IconBotProfile, requiredPerm: "manage_botprofile", badge: "MAX", requiresMax: true },
          { title: lang === "ar" ? "الاستخدام" : "Usage",              url: `/dashboard/${guildId}/usage`,       icon: IconUsage, requiredPerm: "view_usage" },
          { title: lang === "ar" ? "الأوامر" : "Commands",             url: `/dashboard/${guildId}/commands`,    icon: IconCommands, requiredPerm: "manage_commands", badge: "New" },
        ],
      },
      {
        category: lang === "ar" ? "الأمن والحماية" : "SECURITY",
        icon: IconCategorySecurity,
        items: [
          // Restored from the old sidebar config: the guild's management audit
          // log (سجل لوحة التحكم) — who changed what on the dashboard.
          { title: lang === "ar" ? "سجل لوحة التحكم" : "Dashboard Logs", url: `/dashboard/${guildId}/logs`, icon: IconLogs, requiredPerm: "view_logs" },
          // Single, flat log entry — the page itself provides the tab navigation
          // (General / Channels / Events / Ignores / Presets / Diagnostics).
          { title: lang === "ar" ? "سجلات السيرفر" : "Server Logs", url: `/dashboard/${guildId}/server-logs`, icon: IconServerLogs, requiredPerm: "manage_logs" },
          { title: lang === "ar" ? "الحماية" : "Protection",                  url: `/dashboard/${guildId}/protection`,      icon: IconProtection, requiredPerm: "manage_protection" },
          { title: lang === "ar" ? "نسخ احتياطي" : "Rollback",               url: `/dashboard/${guildId}/rollback`,         icon: IconRollback, requiredPerm: "manage_rollback" },
          { title: lang === "ar" ? "إدارة الصلاحيات" : "Permissions",       url: `/dashboard/${guildId}/permissions`,      icon: IconPermissions, requiredPerm: "manage_permissions" },
        ],
      },
      {
        category: lang === "ar" ? "التفاعل والأنظمة" : "ENGAGEMENT",
        icon: IconCategoryEngagement,
        items: [
          { title: lang === "ar" ? "نظام المستويات" : "Leveling",             url: `/dashboard/${guildId}/levels`,           icon: IconLevels, requiredPerm: "manage_levels" },
          {
            title: lang === "ar" ? "إعدادات الترحيب" : "Welcome Settings",
            url: `/dashboard/${guildId}/welcome`,
            icon: IconWelcome,
            requiredPerm: "manage_welcome",
            // Rooted group (├─ ├─ ╰─): one of the four tree-lined groups,
            // and it starts expanded (the user collapses it if wanted).
            treeLines: true,
            children: [
              { title: lang === "ar" ? "الترحيب" : "Welcome",   url: `/dashboard/${guildId}/welcome`,               icon: IconWelcomeMember,  section: true, requiredPerm: "manage_welcome" },
              { title: lang === "ar" ? "الصورة" : "Image",       url: `/dashboard/${guildId}/welcome?tab=image`,    icon: IconWelcomeImage, section: true, requiredPerm: "manage_welcome" },
              { title: lang === "ar" ? "المغادرة" : "Goodbye",   url: `/dashboard/${guildId}/welcome?tab=goodbye`,  icon: IconWelcomeGoodbye,    section: true, requiredPerm: "manage_welcome" },
              { title: "Greet",                                   url: `/dashboard/${guildId}/welcome?tab=greet`,    icon: IconWelcomeGreet,      section: true, requiredPerm: "manage_welcome" },
              { title: "Boost",                                   url: `/dashboard/${guildId}/welcome?tab=boost`,    icon: IconWelcomeBoost,       section: true, requiredPerm: "manage_welcome" },
            ],
          },
          { title: lang === "ar" ? "الرتب التلقائية" : "Auto Role",          url: `/dashboard/${guildId}/autorole`,         icon: IconAutoRole, requiredPerm: "manage_autorole" },
          { title: lang === "ar" ? "الأنظمة التلقائية" : "Auto Systems",    url: `/dashboard/${guildId}/auto-systems`,     icon: IconAutoSystems,   requiredPerm: "manage_auto_systems" },
          { title: lang === "ar" ? "تخصيص الرسائل" : "Customize Messages", url: `/dashboard/${guildId}/customize-msg`,    icon: IconCustomizeMsg,  requiredPerm: "manage_custom_messages" },
          // Suggestions system — rooted section (الإحصائيات + الإعدادات) with
          // the "New" glass badge; route is /suggestion (renamed from /settings).
          {
            title: lang === "ar" ? "الاقتراحات" : "Suggestions",
            url: `/dashboard/${guildId}/suggestion`,
            icon: IconSuggestions,
            requiredPerm: "manage_suggestions",
            badge: "New",
            treeLines: true,
            children: [
              { title: lang === "ar" ? "الإحصائيات" : "Statistics", url: `/dashboard/${guildId}/suggestion?tab=overview`, icon: nuc("square-chart-line"), section: true, requiredPerm: "manage_suggestions" },
              { title: lang === "ar" ? "الإعدادات" : "Settings", url: `/dashboard/${guildId}/suggestion?tab=settings`, icon: nuc("gear"), section: true, requiredPerm: "manage_suggestions" },
            ],
          },
          // Color Roles — brand-new /colors section (dark card style).
          { title: lang === "ar" ? "ألوان الرتب" : "Color Roles",       url: `/dashboard/${guildId}/colors`,      icon: IconColors, requiredPerm: "manage_colors", badge: "New" },
          // Streak & points economy — brand-new /streak section (same dark card style).
          { title: lang === "ar" ? "الستريك" : "Streak",                 url: `/dashboard/${guildId}/streak`,      icon: IconStreak, requiredPerm: "manage_streak", badge: "New" },
        ],
      },
      {
        category: lang === "ar" ? "الأدوات والخدمات" : "UTILITIES",
        icon: IconCategoryUtilities,
        items: [
          {
            title: lang === "ar" ? "نظام التذاكر" : "Tickets",
            url: `/dashboard/${guildId}/tickets`,
            icon: IconTickets,
            requiredPerm: "manage_tickets",
            // Rooted group (├─ ├─ ╰─): one of the four tree-lined groups.
            // Overview = stats deep-link, Setup = panel management (the
            // page's default list view).
            treeLines: true,
            children: [
              { title: lang === "ar" ? "نظرة عامة" : "Overview", url: `/dashboard/${guildId}/tickets?tab=overview`, icon: nuc("square-chart-line"), section: true, requiredPerm: "manage_tickets" },
              { title: lang === "ar" ? "الإعداد" : "Setup",       url: `/dashboard/${guildId}/tickets`,               icon: nuc("gear"), section: true, requiredPerm: "manage_tickets" },
            ],
          },
          { title: lang === "ar" ? "الرومات المؤقتة" : "Temp Voice",          url: `/dashboard/${guildId}/tempvoice`,        icon: IconTempVoice, requiredPerm: "manage_tempvoice" },
          { title: lang === "ar" ? "جدولة المهام" : "Task Scheduler",         url: `/dashboard/${guildId}/scheduler`,        icon: IconScheduler, requiredPerm: "manage_scheduler" },
          { title: lang === "ar" ? "الإجراءات المخصصة" : "Custom Actions",  url: `/dashboard/${guildId}/custom-actions`,   icon: IconCustomActions, requiredPerm: "manage_custom_actions" },
          { title: lang === "ar" ? "شخصية الذكاء" : "AI Character",    url: `/dashboard/${guildId}/characterai`, icon: IconCharacterAI, requiredPerm: "manage_character", badge: "MAX", requiresMax: true },
        ],
      },
      // Applications is its own top-level category: one page, three sub-pages
      // addressed by `?tab=`. `section: true` makes each leaf match on the tab
      // param, so exactly one of the three highlights at a time.
      {
        category: lang === "ar" ? "التقديمات" : "APPLICATIONS",
        icon: IconCategoryApplications,
        // Rooted group (├─ ├─ ╰─): starts expanded — the user collapses it
        // if wanted. Auto-opens whenever one of its sub-pages is active.
        defaultOpen: true,
        treeLines: true,
        items: [
          { title: lang === "ar" ? "اللوحات" : "Panels",           url: `/dashboard/${guildId}/applications`,                   icon: IconAppPanels,      section: true, requiredPerm: "manage_applications" },
          { title: lang === "ar" ? "الطلبات" : "Submissions",      url: `/dashboard/${guildId}/applications?tab=submissions`,   icon: IconAppSubmissions, section: true, requiredPerm: "manage_applications" },
          { title: lang === "ar" ? "الإحصائيات" : "Analytics",     url: `/dashboard/${guildId}/applications?tab=analytics`,     icon: IconAppAnalytics,   section: true, requiredPerm: "manage_applications" },
        ],
      },
      // Social-media notifications hub — every major platform you can link
      // and get posted-content alerts from (21 platforms). The nine headline
      // platforms stay pinned; the rest fold into a bare "+ More" expander so
      // the category reads short (only group in the sidebar using moreGroup).
      {
        category: lang === "ar" ? "الإشعارات" : "NOTIFICATIONS",
        icon: IconCategoryNotifications,
        // Rooted group (├─ ├─ ╰─): starts expanded — the user collapses it
        // if wanted. Auto-opens whenever one of its sub-pages is active.
        defaultOpen: true,
        treeLines: true,
        items: [
          { title: "YouTube",    url: `/dashboard/${guildId}/youtube`,    icon: IconYouTube,        requiredPerm: "manage_notifications" },
          { title: "Kick",       url: `/dashboard/${guildId}/kick`,       icon: IconKick,           requiredPerm: "manage_notifications" },
          { title: "TikTok",     url: `/dashboard/${guildId}/tiktok`,     icon: IconTikTok,         requiredPerm: "manage_notifications" },
          { title: "Twitch",     url: `/dashboard/${guildId}/twitch`,     icon: IconTwitch,         requiredPerm: "manage_notifications" },
          { title: "Reddit",     url: `/dashboard/${guildId}/reddit`,     icon: IconRedditBrand,    requiredPerm: "manage_notifications" },
          { title: "Bluesky",    url: `/dashboard/${guildId}/bluesky`,    icon: IconBlueskyBrand,   requiredPerm: "manage_notifications" },
          { title: "Steam",      url: `/dashboard/${guildId}/steam`,      icon: IconSteamBrand,     requiredPerm: "manage_notifications" },
          { title: "Podcasts",   url: `/dashboard/${guildId}/podcasts`,   icon: IconPodcastsBrand,  requiredPerm: "manage_notifications" },
          { title: "Roblox",     url: `/dashboard/${guildId}/roblox`,     icon: IconRobloxBrand,    requiredPerm: "manage_notifications" },
          {
            // Bare thin-text expander — no tile, no background, no border.
            // The 12 secondary platforms live inside; it auto-opens when one
            // of them is the page you're on.
            title: lang === "ar" ? "المزيد" : "More",
            url: "",
            icon: () => null,
            moreGroup: true,
            children: [
              { title: "X (Twitter)",url: `/dashboard/${guildId}/x`,          icon: IconXBrand,         requiredPerm: "manage_notifications" },
              { title: "Instagram",  url: `/dashboard/${guildId}/instagram`,  icon: IconInstagramBrand, requiredPerm: "manage_notifications" },
              { title: "Facebook",   url: `/dashboard/${guildId}/facebook`,   icon: IconFacebookBrand,  requiredPerm: "manage_notifications" },
              { title: "Threads",    url: `/dashboard/${guildId}/threads`,    icon: IconThreadsBrand,   requiredPerm: "manage_notifications" },
              { title: "Spotify",    url: `/dashboard/${guildId}/spotify`,    icon: IconSpotifyBrand,   requiredPerm: "manage_notifications" },
              { title: "SoundCloud", url: `/dashboard/${guildId}/soundcloud`, icon: IconSoundCloudBrand,requiredPerm: "manage_notifications" },
              { title: "Telegram",   url: `/dashboard/${guildId}/telegram`,   icon: IconTelegramBrand,  requiredPerm: "manage_notifications" },
              { title: "Rumble",     url: `/dashboard/${guildId}/rumble`,     icon: IconRumbleBrand,    requiredPerm: "manage_notifications" },
              { title: "Vimeo",      url: `/dashboard/${guildId}/vimeo`,      icon: IconVimeoBrand,     requiredPerm: "manage_notifications" },
              { title: "GitHub",     url: `/dashboard/${guildId}/github`,     icon: IconGitHubBrand,    requiredPerm: "manage_notifications" },
              { title: "Bilibili",   url: `/dashboard/${guildId}/bilibili`,   icon: IconBilibiliBrand,  requiredPerm: "manage_notifications" },
              { title: "VK",         url: `/dashboard/${guildId}/vk`,         icon: IconVKBrand,        requiredPerm: "manage_notifications" },
            ],
          },
        ],
      },
    ];
  return {
    discordCategories: rawDiscordCategories,
    personalCategories: buildPersonalCategories(opts),
  };
}

export function buildPersonalCategories(opts: BuildNavDataOpts): NavCategory[] {
  const { lang, isAdminMode, isAdmin, adminCheckDone } = opts;
    const personalCategories = [
      // MAIN (Dashboard / Membership) is a personal-space category — in admin
      // mode the sidebar lists only AGENT ADMIN + ADMIN PANEL, so the admin
      // panel never mixes the user-facing entries. Switching back happens via
      // the account switcher at the top of the sidebar.
      ...(isAdminMode ? [] : [{
        category: lang === "ar" ? "الرئيسية" : "MAIN",
        icon: IconCategoryMain,
        items: [
          { title: lang === "ar" ? "الرئيسية" : "Dashboard",        url: "/dashboard",            icon: IconHome },
          { title: lang === "ar" ? "عضوية السيرفر" : "Membership",  url: "/dashboard/membership", icon: IconMembership },
        ],
      }]),
      // Agent Admin gets its own category: a "New chat" entry plus every
      // saved conversation listed by its chat name (newest first). Each chat
      // links to /admin?tab=agent&chat=<id>.
      ...(isAdminMode && isAdmin && adminCheckDone ? [{
        category: lang === "ar" ? "وكيل الأدمن" : "AGENT ADMIN",
        icon: IconAdminAgent,
        items: [
          { title: lang === "ar" ? "محادثة جديدة" : "New chat", url: "/admin?tab=agent", icon: IconAgentNewChat, section: true },
          ...listAgentChats().map((chat) => ({
            title: chat.title,
            url: `/admin?tab=agent&chat=${chat.id}`,
            icon: IconAgentChat,
            section: true,
          })),
        ],
      }] : []),
      // Admin Panel nav items are only shown when the user has explicitly
      // switched to admin mode via the sidebar's Switch Account dropdown.
      ...(isAdminMode && isAdmin && adminCheckDone ? [{
        category: lang === "ar" ? "لوحة الأدمن" : "ADMIN PANEL",
        icon: IconCategoryAdmin,
        items: [
          // (Admin Agent moved to its own AGENT ADMIN category above)
          { title: lang === "ar" ? "الإحصائيات" : "Statistics",     url: "/admin?tab=overview",        icon: IconDashboard,    section: true },
          { title: lang === "ar" ? "حالة النماذج" : "Model Status",  url: "/admin?tab=models",         icon: IconModelStatus,  section: true },
          { title: lang === "ar" ? "سجل النماذج" : "Model Registry", url: "/admin?tab=registry",       icon: IconSetup,        section: true },
          { title: lang === "ar" ? "المزودون" : "AI Providers",      url: "/admin?tab=providers",      icon: IconProtection,   section: true },
          { title: lang === "ar" ? "عقد لافالين" : "Lavalink Nodes",url: "/admin?tab=lavalink",       icon: IconTempVoice,    section: true },
          { title: lang === "ar" ? "الخطط والحدود" : "Plans",       url: "/admin?tab=plans",          icon: IconLevels,       section: true },
          { title: lang === "ar" ? "التسعير" : "Pricing",            url: "/admin?tab=pricing",        icon: IconBilling,      section: true },
          { title: lang === "ar" ? "أكواد الخصم" : "Discount Codes",url: "/admin?tab=discounts",      icon: IconTickets,      section: true },
          { title: lang === "ar" ? "تكوين الفوترة" : "Billing Config",url: "/admin?tab=billing-config", icon: IconHome,         section: true },
          { title: lang === "ar" ? "السيرفرات" : "Guilds",          url: "/admin?tab=guilds",         icon: IconGuilds,       section: true },
          { title: lang === "ar" ? "أكواد الاشتراكات" : "Sub Codes",url: "/admin?tab=codes",          icon: IconSubCodes,     section: true },
          { title: lang === "ar" ? "المستخدمين" : "Users",          url: "/admin?tab=users",          icon: IconAdminUsers,   section: true },
          { title: lang === "ar" ? "قائمة الحظر" : "Bans",          url: "/admin?tab=bans",           icon: IconBans,         section: true },
          { title: lang === "ar" ? "سجل الرقابة" : "Audit Logs",    url: "/admin?tab=logs",           icon: IconLogs,         section: true },
          { title: lang === "ar" ? "إعدادات البوت" : "Bot Config",  url: "/admin?tab=config",         icon: IconBotConfig,    section: true },
        ],
      }] : []),
  ];
  return personalCategories;
}

// Filters any nav tree by the user's permissions. Full-access users (owner /
// Discord admin) see everything. While permissions load we optimistically show
// all items to avoid a flash of an empty sidebar. Groups filter their children
// recursively and drop out when every child is hidden.
export function filterNavByPermissions(
  cats: NavCategory[],
  perms: NavPerms,
): NavCategory[] {
  const canSee = (perm?: string) =>
    perms.isFullAccess || perms.permsLoading || perms.canView(perm) || perms.canManage(perm);
  const filterEntries = (entries: NavEntry[]): NavEntry[] =>
    entries.reduce<NavEntry[]>((acc, item) => {
      if (item.children && item.children.length > 0) {
        const kids = filterEntries(item.children);
        if (kids.length > 0) acc.push({ ...item, children: kids });
      } else if (canSee(item.requiredPerm)) {
        acc.push(item);
      }
      return acc;
    }, []);
  return cats
    .map((cat) => ({ ...cat, items: filterEntries(cat.items) }))
    .filter((cat) => cat.items.length > 0);
}

export { BRAND, ORANGE, IconLogout };
// Brand platform marks are re-used by the toast/SaveBar section-icon resolver.
export { IconYouTube, IconTikTok, IconTwitch, IconKick };
export { isLeafActive, isSectionActive, tabOf };
export type { NavEntry };
