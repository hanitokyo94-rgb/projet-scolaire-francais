// navData.tsx — DATA layer for the dashboard sidebar.
// Icon system: real glassmorphism SVGs fetched from nucleoapp.com/svg-glass-icons
// (generated into sidebar/nucleoIcons.tsx), iOS-style brand app icons for the
// streaming platforms and the logout glyph. Presentation lives in
// sidebar/TreeNavigation.tsx; permissions filtering is data-driven below.
import React from "react";
import { nuc } from "./nucleoIcons";
import { listAgentChats } from "@/pages/AdminPanel/agent-chats";
import {
  listUserAgentChats,
  USER_AGENT_DISCORD_IDS,
} from "@/pages/Agent/user-agent-chats";
import {
  BRAND_PATHS,
  PODCASTS_GLYPH,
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

/* ── NOTIFICATIONS platform marks — iOS 26 app icons ────────────────────
   Each mark is a true iOS squircle tile: continuous-corner superellipse
   filled with a top-lit brand gradient, a soft gloss on the upper half, a
   hairline light rim and a floating drop shadow — with the platform's real
   logo knocked out in white at the center. The group reads like a
   home-screen folder of the actual apps. */

// Continuous-corner squircle (superellipse n≈5) — the iOS app-icon shape.
const IOS_SQUIRCLE =
  "M12 0C3.667 0 0 3.667 0 12s3.667 12 12 12 12-3.667 12-12S20.333 0 12 0Z";

let iosTileSeq = 0;

const IosAppIcon = ({
  from,
  to,
  shadow,
  children,
}: {
  /** Gradient top color (lit edge). */
  from: string;
  /** Gradient bottom color (brand base). */
  to: string;
  /** Drop-shadow tint below the tile. */
  shadow: string;
  /** White glyph drawn in tile coordinates (already scaled + centered). */
  children: React.ReactNode;
}) => {
  // Unique gradient id per tile instance — avoids SVG id collisions across
  // the many icons rendered at once in the tree.
  const gid = React.useMemo(() => `ios-tile-${(iosTileSeq++).toString(36)}`, []);
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5"
      fill="none"
      aria-hidden="true"
      style={{ filter: `drop-shadow(0 1.5px 3px ${shadow})` }}
    >
      <defs>
        <linearGradient id={`${gid}-bg`} x1="0" y1="0" x2="0" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <linearGradient id={`${gid}-gloss`} x1="0" y1="0" x2="0" y2="13" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${gid}-clip`}>
          <path d={IOS_SQUIRCLE} />
        </clipPath>
      </defs>
      {/* brand gradient body */}
      <path d={IOS_SQUIRCLE} fill={`url(#${gid}-bg)`} />
      {/* iOS gloss — upper half sheen, clipped to the squircle */}
      <g clipPath={`url(#${gid}-clip)`}>
        <rect x="0" y="0" width="24" height="13" fill={`url(#${gid}-gloss)`} />
        {/* inner bottom shade for depth (Liquid-Glass feel) */}
        <rect x="0" y="17" width="24" height="7" fill="#000000" opacity="0.10" />
      </g>
      {/* hairline rim */}
      <path
        d={IOS_SQUIRCLE}
        stroke="#ffffff"
        strokeOpacity="0.28"
        strokeWidth="0.7"
        fill="none"
      />
      {children}
    </svg>
  );
};

// Helper: white brand glyph scaled into the tile's safe area.
const glyph = (path: string, scale: number, dx: number, dy: number, extra?: React.ReactNode) => (
  <g transform={`translate(${dx} ${dy}) scale(${scale})`} fill="#ffffff">
    <path d={path} />
    {extra}
  </g>
);

const IconYouTube = () => (
  <IosAppIcon from="#FF6A5F" to="#E30022" shadow="rgba(227,0,34,0.45)">
    {/* soft-cornered play triangle, optically centered */}
    <path
      d="M9.9 8.55 L15.9 12 L9.9 15.45 Z"
      fill="#ffffff"
      stroke="#ffffff"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </IosAppIcon>
);
const IconKick = () => (
  <IosAppIcon from="#8CFF66" to="#2ED009" shadow="rgba(46,208,9,0.42)">
    {glyph(BRAND_PATHS.kick, 0.55, 5.4, 5.4)}
  </IosAppIcon>
);
const IconTikTok = () => (
  <IosAppIcon from="#45454B" to="#0A0A0B" shadow="rgba(0,0,0,0.5)">
    {/* TikTok's tri-color note: cyan + red ghosts behind the white mark */}
    <g transform="translate(4.75 3.55) scale(0.62)"><path d={BRAND_PATHS.tiktok} fill="#25F4EE" /></g>
    <g transform="translate(6.05 4.85) scale(0.62)"><path d={BRAND_PATHS.tiktok} fill="#FE2C55" /></g>
    <g transform="translate(5.4 4.2) scale(0.62)"><path d={BRAND_PATHS.tiktok} fill="#ffffff" /></g>
  </IosAppIcon>
);
const IconTwitch = () => (
  <IosAppIcon from="#B87CFF" to="#7C2AE8" shadow="rgba(124,42,232,0.45)">
    {glyph(BRAND_PATHS.twitch, 0.58, 5.05, 5.05)}
  </IosAppIcon>
);
const IconReddit = () => (
  <IosAppIcon from="#FF9357" to="#F02D00" shadow="rgba(240,45,0,0.45)">
    {glyph(BRAND_PATHS.reddit, 0.62, 4.55, 4.55)}
  </IosAppIcon>
);
const IconBluesky = () => (
  <IosAppIcon from="#5CA9FF" to="#006CDF" shadow="rgba(0,108,223,0.45)">
    {glyph(BRAND_PATHS.bluesky, 0.62, 4.55, 4.7)}
  </IosAppIcon>
);
const IconSteam = () => (
  <IosAppIcon from="#74CBF8" to="#1E5C9E" shadow="rgba(30,92,158,0.5)">
    {glyph(BRAND_PATHS.steam, 0.62, 4.55, 4.55)}
  </IosAppIcon>
);
const IconPodcasts = () => (
  <IosAppIcon from="#C879F2" to="#7B1FA8" shadow="rgba(123,31,168,0.48)">
    {glyph(PODCASTS_GLYPH, 0.66, 4.1, 4.1)}
  </IosAppIcon>
);
const IconRoblox = () => (
  <IosAppIcon from="#4A4A50" to="#17171A" shadow="rgba(0,0,0,0.5)">
    {glyph(BRAND_PATHS.roblox, 0.55, 5.4, 5.4)}
  </IosAppIcon>
);

/* ── Islamic icons — iOS-squircle tiles with custom white glyphs.
   Each tile uses a deep emerald/gold palette evoking Islamic art, with
   a hand-drawn glyph (crescent, prayer beads, Quran) knocked out in
   white at the center, matching the visual weight of the platform icons
   above. The squircle, gloss, and rim are reused from IosAppIcon. */

// Crescent moon (هلال) — used for Adan / prayer times.
const IconAdan = () => (
  <IosAppIcon from="#34D399" to="#047857" shadow="rgba(4,120,87,0.45)">
    {/* crescent: large circle minus an offset circle, drawn as a single
        closed path so the white knockout reads cleanly at 16px. */}
    <path
      d="M15.5 12.5 a5.5 5.5 0 1 1 -4.95 -7.95 a4.4 4.4 0 1 0 4.95 7.95 Z"
      fill="#ffffff"
      stroke="#ffffff"
      strokeWidth="0.4"
      strokeLinejoin="round"
    />
    {/* tiny sparkle next to the crescent */}
    <circle cx="17.5" cy="8.5" r="0.7" fill="#ffffff" opacity="0.85" />
  </IosAppIcon>
);

// Prayer beads (سبحة) on a thread — used for Adkar.
const IconAdkar = () => (
  <IosAppIcon from="#FBBF24" to="#B45309" shadow="rgba(180,83,9,0.45)">
    {/* curved thread */}
    <path
      d="M5 16 Q12 8 19 16"
      fill="none"
      stroke="#ffffff"
      strokeWidth="0.9"
      strokeLinecap="round"
      opacity="0.7"
    />
    {/* 5 beads along the thread */}
    <circle cx="6.2" cy="14.6" r="1.6" fill="#ffffff" />
    <circle cx="9.4" cy="11.4" r="1.6" fill="#ffffff" />
    <circle cx="12" cy="10.4" r="1.8" fill="#ffffff" />
    <circle cx="14.6" cy="11.4" r="1.6" fill="#ffffff" />
    <circle cx="17.8" cy="14.6" r="1.6" fill="#ffffff" />
    {/* highlight on the central bead */}
    <circle cx="11.4" cy="9.8" r="0.5" fill="#ffffff" opacity="0.6" />
  </IosAppIcon>
);

// Open Quran (مصحف) — used for the Mushaf reader.
const IconQuran = () => (
  <IosAppIcon from="#60A5FA" to="#1E3A8A" shadow="rgba(30,58,138,0.45)">
    {/* book spine + open pages */}
    <path
      d="M5 7 L12 8.5 L19 7 L19 16.5 L12 18 L5 16.5 Z"
      fill="#ffffff"
      stroke="#ffffff"
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
    {/* spine line */}
    <line x1="12" y1="8.5" x2="12" y2="18" stroke="#1E3A8A" strokeWidth="0.6" />
    {/* text lines on the left page */}
    <line x1="7" y1="10.5" x2="10.5" y2="11.1" stroke="#1E3A8A" strokeWidth="0.45" opacity="0.7" />
    <line x1="7" y1="12" x2="10.5" y2="12.6" stroke="#1E3A8A" strokeWidth="0.45" opacity="0.7" />
    <line x1="7" y1="13.5" x2="10.5" y2="14.1" stroke="#1E3A8A" strokeWidth="0.45" opacity="0.7" />
    {/* text lines on the right page */}
    <line x1="13.5" y1="11.1" x2="17" y2="10.5" stroke="#1E3A8A" strokeWidth="0.45" opacity="0.7" />
    <line x1="13.5" y1="12.6" x2="17" y2="12" stroke="#1E3A8A" strokeWidth="0.45" opacity="0.7" />
    <line x1="13.5" y1="14.1" x2="17" y2="13.5" stroke="#1E3A8A" strokeWidth="0.45" opacity="0.7" />
    {/* bookmark ribbon */}
    <path d="M14 6.5 L15.5 6.5 L15.5 9.5 L14.75 8.9 L14 9.5 Z" fill="#FBBF24" />
  </IosAppIcon>
);

// Category icon for the ISLAMIC section — a small mosque dome + crescent
// in emerald, sized the same as IconCategoryApplications etc.
const IconCategoryIslamic = () => (
  <IosAppIcon from="#34D399" to="#065F46" shadow="rgba(6,95,70,0.45)">
    {/* mosque dome */}
    <path
      d="M12 4.5 Q8 8 8 11 L16 11 Q16 8 12 4.5 Z"
      fill="#ffffff"
      stroke="#ffffff"
      strokeWidth="0.4"
      strokeLinejoin="round"
    />
    {/* crescent finial on top */}
    <circle cx="12" cy="3.6" r="0.7" fill="#ffffff" />
    <circle cx="12.3" cy="3.4" r="0.45" fill="#065F46" />
    {/* base of the mosque */}
    <rect x="6" y="13" width="12" height="5" rx="0.8" fill="#ffffff" />
    {/* doorway arch */}
    <path d="M10.5 18 L10.5 14.5 Q12 13 13.5 14.5 L13.5 18 Z" fill="#065F46" />
    {/* two side windows */}
    <rect x="7.3" y="14.5" width="1.4" height="2" rx="0.4" fill="#065F46" opacity="0.7" />
    <rect x="15.3" y="14.5" width="1.4" height="2" rx="0.4" fill="#065F46" opacity="0.7" />
  </IosAppIcon>
);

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
// Hidden User Agent ("AGENT" category — rendered ONLY for the allowlisted
// user, see buildPersonalCategories + server routes/user-agent.routes.ts)
const IconUserAgent = nuc("star-sparkle");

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
  /** Logged-in user's Discord ID — drives the hidden User Agent category
   *  ("AGENT"), rendered only when it is on USER_AGENT_DISCORD_IDS. */
  userDiscordId?: string | null;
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
            // Admin-locked: visible MAX badge + requiresMax flag so non-MAX
            // users see the lock and bounce when clicking any welcome leaf.
            badge: "MAX",
            requiresMax: true,
            // Rooted group (├─ ├─ ╰─): one of the four tree-lined groups,
            // and it starts expanded (the user collapses it if wanted).
            treeLines: true,
            children: [
              { title: lang === "ar" ? "الترحيب" : "Welcome",   url: `/dashboard/${guildId}/welcome`,               icon: IconWelcomeMember,  section: true, requiredPerm: "manage_welcome", badge: "MAX", requiresMax: true },
              { title: lang === "ar" ? "الصورة" : "Image",       url: `/dashboard/${guildId}/welcome?tab=image`,    icon: IconWelcomeImage, section: true, requiredPerm: "manage_welcome", badge: "MAX", requiresMax: true },
              { title: lang === "ar" ? "المغادرة" : "Goodbye",   url: `/dashboard/${guildId}/welcome?tab=goodbye`,  icon: IconWelcomeGoodbye,    section: true, requiredPerm: "manage_welcome", badge: "MAX", requiresMax: true },
              { title: "Greet",                                   url: `/dashboard/${guildId}/welcome?tab=greet`,    icon: IconWelcomeGreet,      section: true, requiredPerm: "manage_welcome", badge: "MAX", requiresMax: true },
              { title: "Boost",                                   url: `/dashboard/${guildId}/welcome?tab=boost`,    icon: IconWelcomeBoost,       section: true, requiredPerm: "manage_welcome", badge: "MAX", requiresMax: true },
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
              { title: lang === "ar" ? "نظرة عامة" : "Overview", url: `/dashboard/${guildId}/tickets?tab=overview`, icon: nuc("square-chart-line"), section: true, requiredPerm: "manage_tickets", badge: "MAX", requiresMax: true },
              { title: lang === "ar" ? "الإعداد" : "Setup",       url: `/dashboard/${guildId}/tickets`,               icon: nuc("gear"), section: true, requiredPerm: "manage_tickets" },
            ],
          },
          { title: lang === "ar" ? "الرومات المؤقتة" : "Temp Voice",          url: `/dashboard/${guildId}/tempvoice`,        icon: IconTempVoice, requiredPerm: "manage_tempvoice" },
          { title: lang === "ar" ? "جدولة المهام" : "Task Scheduler",         url: `/dashboard/${guildId}/scheduler`,        icon: IconScheduler, requiredPerm: "manage_scheduler" },
          { title: lang === "ar" ? "الإجراءات المخصصة" : "Custom Actions",  url: `/dashboard/${guildId}/custom-actions`,   icon: IconCustomActions, requiredPerm: "manage_custom_actions" },
          { title: lang === "ar" ? "شخصية الذكاء" : "AI Character",    url: `/dashboard/${guildId}/characterai`, icon: IconCharacterAI, requiredPerm: "manage_character", badge: "MAX", requiresMax: true },
        ],
      },
      // Islamic features category — rooted tree-lines with three leaves:
      // Adan (prayer times notifications), Adkar (morning/evening
      // supplications), Quran (Mushaf reader). All marked MAX-locked.
      {
        category: lang === "ar" ? "إسلامي" : "ISLAMIC",
        icon: IconCategoryIslamic,
        items: [
          {
            title: lang === "ar" ? "الأذان" : "Adan",
            url: `/dashboard/${guildId}/adan`,
            icon: IconAdan,
            requiredPerm: "manage_adan",
            badge: "MAX",
            requiresMax: true,
            treeLines: true,
            children: [
              { title: lang === "ar" ? "الأذان" : "Adan",       url: `/dashboard/${guildId}/adan`,               icon: IconAdan,        section: true, requiredPerm: "manage_adan", badge: "MAX", requiresMax: true },
              { title: lang === "ar" ? "الأذكار" : "Adkar",      url: `/dashboard/${guildId}/adan?tab=adkar`,     icon: IconAdkar,       section: true, requiredPerm: "manage_adan", badge: "MAX", requiresMax: true },
              { title: lang === "ar" ? "المصحف" : "Quran",       url: `/dashboard/${guildId}/adan?tab=quran`,     icon: IconQuran,       section: true, requiredPerm: "manage_adan", badge: "MAX", requiresMax: true },
            ],
          },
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
      // Social-media notifications hub — exactly the nine platforms the user
      // pinned (in their order), each rendered as an iOS 26 app icon. No
      // More expander: the list is the whole offering.
      {
        category: lang === "ar" ? "الإشعارات" : "NOTIFICATIONS",
        icon: IconCategoryNotifications,
        // Rooted group (├─ ├─ ╰─): starts expanded — the user collapses it
        // if wanted. Auto-opens whenever one of its sub-pages is active.
        defaultOpen: true,
        treeLines: true,
        items: [
          { title: "YouTube",   url: `/dashboard/${guildId}/youtube`,   icon: IconYouTube,   requiredPerm: "manage_notifications" },
          { title: "Kick",      url: `/dashboard/${guildId}/kick`,      icon: IconKick,      requiredPerm: "manage_notifications" },
          { title: "TikTok",    url: `/dashboard/${guildId}/tiktok`,    icon: IconTikTok,    requiredPerm: "manage_notifications" },
          { title: "Twitch",    url: `/dashboard/${guildId}/twitch`,    icon: IconTwitch,    requiredPerm: "manage_notifications" },
          { title: "Reddit",    url: `/dashboard/${guildId}/reddit`,    icon: IconReddit,    requiredPerm: "manage_notifications" },
          { title: "Bluesky",   url: `/dashboard/${guildId}/bluesky`,   icon: IconBluesky,   requiredPerm: "manage_notifications" },
          { title: "Steam",     url: `/dashboard/${guildId}/steam`,     icon: IconSteam,     requiredPerm: "manage_notifications" },
          { title: "Podcasts",  url: `/dashboard/${guildId}/podcasts`,  icon: IconPodcasts,  requiredPerm: "manage_notifications" },
          { title: "Roblox",    url: `/dashboard/${guildId}/roblox`,    icon: IconRoblox,    requiredPerm: "manage_notifications" },
        ],
      },
    ];
  return {
    discordCategories: rawDiscordCategories,
    personalCategories: buildPersonalCategories(opts),
  };
}

export function buildPersonalCategories(opts: BuildNavDataOpts): NavCategory[] {
  const { lang, isAdminMode, isAdmin, adminCheckDone, userDiscordId } = opts;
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
          { title: lang === "ar" ? "المزايا المدفوعة" : "Premium Gates", url: "/admin?tab=premium-gates", icon: IconLevels,    section: true },
          { title: lang === "ar" ? "الأخبار والإعلانات" : "News & Announcements", url: "/admin?tab=news", icon: IconLogs,    section: true, badge: "New" },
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
      // ── AGENT (hidden User Agent) ── the admin agent's engine opened for
      // an allowlisted user only (server: routes/user-agent.routes.ts 403s
      // everyone else). Rendered in BOTH sidebar modes for that user: a
      // "New chat" entry plus every saved conversation (own localStorage
      // store, /agent?chat=<id>) — visually identical to AGENT ADMIN.
      ...(userDiscordId && USER_AGENT_DISCORD_IDS.includes(userDiscordId) ? [{
        category: lang === "ar" ? "الوكيل" : "AGENT",
        icon: IconUserAgent,
        items: [
          { title: lang === "ar" ? "محادثة جديدة" : "New chat", url: "/agent", icon: IconAgentNewChat, section: true },
          ...listUserAgentChats().map((chat) => ({
            title: chat.title,
            url: `/agent?chat=${chat.id}`,
            icon: IconAgentChat,
            section: true,
          })),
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
