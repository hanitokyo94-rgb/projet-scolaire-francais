import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { MessageSquarePlus, Trash2 } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { buildNavData, isLeafActive, isSectionActive } from "@/components/sidebar/navData";
import { NotificationsBell } from "@/components/notifications/NotificationsBell";
import { AnnouncementModalWatcher } from "@/components/notifications/AnnouncementModal";
import { HeaderBannerOverlay } from "@/components/dashboard/HeaderBannerOverlay";
import { useAppTheme } from "@/lib/use-app-theme";
import { getSession } from "@/lib/auth";
import MaskedAvatars from "@/components/ui/masked-avatars";
import { PageErrorBoundary } from "./page-error-boundary";
import { AppRouter } from "./router";
import { TourManager } from "@/components/TourDemo";
import AiChatAssistant from "@/components/ai-chat-assistant";
import { UpgradeGateOverlay } from "@/components/dashboard/UpgradeGateOverlay";
import { UPGRADE_FRAME_VISIBILITY_EVENT } from "@/components/dashboard/UpgradeRequiredModal";
import { LayoutPanelLeft } from "@/components/ui/glass-icons";
import {
  deleteAgentChat,
  getAgentChat,
  renameAgentChat,
  useAgentChatsVersion,
} from "@/pages/AdminPanel/agent-chats";
import {
  deleteUserAgentChat,
  getUserAgentChat,
  renameUserAgentChat,
  useUserAgentChatsVersion,
} from "@/pages/Agent/user-agent-chats";
import {
  AgentChatDeleteConfirm,
  AgentChatTitleInline,
} from "@/components/chat-assistant/agent-chat-header";
export function Header({ onToggleSidebar, scrollingDown = false, sidebarOpen = false }: { onToggleSidebar: () => void; scrollingDown?: boolean; sidebarOpen?: boolean }) {
  const [location, navigate] = useLocation();
  const search = useSearch();
  const { isDark } = useAppTheme();
  // Re-render when the cached session user is refreshed (e.g. the on-load
  // avatar backfill dispatches `login_success`) so the identity avatar
  // appears without waiting for the next navigation.
  const [, setUserTick] = useState(0);
  useEffect(() => {
    const bump = () => setUserTick((t) => t + 1);
    window.addEventListener("login_success", bump as EventListener);
    return () => window.removeEventListener("login_success", bump as EventListener);
  }, []);
  const session = getSession();
  const user = session?.user;
  const rawGuildId = location.match(/\/dashboard\/([^/]+)/)?.[1];
  const guildId =
    rawGuildId && !["membership", "settings"].includes(rawGuildId)
      ? rawGuildId
      : undefined;
  // Which dashboard page is open right now → its permission scope. The
  // header admins strip then shows ONLY the humans who can actually view
  // THIS page (owner / Discord admins / delegated scope holders), per page.
  const navLang = (localStorage.getItem("ui-lang") || "en") === "ar" ? "ar" : "en";
  const navScope = useMemo(() => {
    if (!guildId) return null;
    try {
      const built = buildNavData({
        lang: navLang,
        guildId,
        isAdminMode: false,
        isAdmin: false,
        adminCheckDone: false,
      });
      for (const cat of built.discordCategories) {
        for (const entry of cat.items) {
          const active = entry.section
            ? isSectionActive(entry.url, location, search)
            : isLeafActive(entry.url, location);
          if (active) return entry.requiredPerm ?? null;
        }
      }
    } catch {
      // Nav data is unavailable — fall back to the unscoped admins list.
    }
    return null;
  }, [guildId, location, search, navLang]);

  const adminsQueryUrl = guildId
    ? `/api/guilds/${guildId}/admins${navScope ? `?scope=${navScope}` : ""}`
    : "/api/guilds/none/admins";
  const { data: admins } = useQuery<
    Array<{ id: string; username: string; avatar: string | null }>
  >({
    queryKey: [adminsQueryUrl],
    enabled: !!guildId,
    staleTime: 5 * 60_000,
  });
  const adminsAvatars = useMemo(() => {
    return (admins || []).map((admin) => ({
      avatar:
        admin.avatar ||
        `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(admin.username)}`,
      name: admin.username,
    }));
  }, [admins]);
  const isAr = localStorage.getItem("ui-lang") === "ar";
  const isAdminPage = location.startsWith("/admin");
  // Agent chat pages (BOTH the Admin Agent and the hidden User Agent):
  // the ORIGINAL dashboard header itself carries the conversation — the
  // identity area shows the open conversation's title as click-to-rename
  // text, and the actions (new / delete) sit on the right. No separate
  // floating header is rendered inside the page anymore (per user).
  const isUserAgentPage = location === "/agent" || location.startsWith("/agent?");
  const agentParams = isAdminPage ? new URLSearchParams(search) : null;
  const userAgentParams = isUserAgentPage ? new URLSearchParams(search) : null;
  const isAdminAgentChat = agentParams?.get("tab") === "agent";
  const isAgentChat = isAdminAgentChat || isUserAgentPage;
  const agentChatId = isAgentChat
    ? (isAdminAgentChat
        ? agentParams?.get("chat") ?? null
        : userAgentParams?.get("chat") ?? null)
    : null;
  useAgentChatsVersion();
  useUserAgentChatsVersion();
  const agentChatTitle = agentChatId
    ? (isAdminAgentChat
        ? getAgentChat(agentChatId)?.title ?? null
        : getUserAgentChat(agentChatId)?.title ?? null)
    : null;
  // The agent-chat page keeps the dashboard header FULLY transparent at all
  // times (per user: no glass, no gray fill — the old transcript-scroll glass
  // event was removed). Every other page keeps the dashboard scroll glass.
  const headerGlassDown = isAgentChat ? false : scrollingDown;
  // Inline rename — routed to the right conversation store.
  const handleAgentRename = (t: string) => {
    if (!agentChatId) return;
    if (isAdminAgentChat) {
      renameAgentChat(agentChatId, t);
    } else {
      renameUserAgentChat(agentChatId, t);
    }
  };
  const [confirmingAgentDelete, setConfirmingAgentDelete] = useState(false);
  const handleAgentDelete = () => {
    if (!agentChatId) return;
    setConfirmingAgentDelete(false);
    // Any in-flight agent job must stop BEFORE the conversation disappears —
    // otherwise the next persisted turn would resurrect the deleted chat
    // (appendAgentTurn re-creates missing ids).
    window.dispatchEvent(new CustomEvent("agent:abort-active"));
    if (isAdminAgentChat) {
      deleteAgentChat(agentChatId);
      navigate("/admin?tab=agent");
    } else {
      deleteUserAgentChat(agentChatId);
      navigate("/agent");
    }
  };
  const agentDeleteLabels = isAr
    ? {
        heading: "حذف المحادثة؟",
        body: "سيتم حذف «{title}» نهائياً ولا يمكن التراجع عن هذا الإجراء.",
        cancel: "إلغاء",
        confirm: "حذف",
      }
    : {
        heading: "Delete chat?",
        body: "“{title}” will be permanently deleted. This cannot be undone.",
        cancel: "Cancel",
        confirm: "Delete",
      };
  // Avatar partagé : rose locale du compte démo ou vrai avatar Discord.
  const userAvatar = user?.avatar
    ? user.avatar.startsWith("local:")
      ? `/avatar-${user.avatar.slice("local:".length)}.png`
      : user?.discordId
        ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
        : undefined
    : undefined;
  const userInitials =
    user?.username
      ?.split(" ")
      .map((n: string) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";
  const token = session?.token;
  let guildIcon: string | undefined;
  let guildName: string | undefined;
  if (guildId && token) {
    try {
      const raw = localStorage.getItem(`guilds_cache_${token}`);
      const cached = raw ? JSON.parse(raw) : [];
      const g = cached.find((x: any) => x.id === guildId);
      if (g) {
        guildIcon = g.icon
          ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png`
          : undefined;
        guildName = g.name;
      }
    } catch {}
  }
  const guildInitials = guildName
    ?.split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const sectionNameRaw = guildId
    ? (
        location.replace(/\/dashboard\/[^/]+/, "").replace(/^\//, "") ||
        "Overview"
      )
        .replace(/-/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase())
    : location === "/" || location === "/dashboard"
      ? "Overview"
      : location
          .split("/")
          .pop()
          ?.replace(/-/g, " ")
          .replace(/\b\w/g, (l) => l.toUpperCase()) || "Overview";

  const arabicSectionMap: Record<string, string> = {
    "Overview": "نظرة عامة",
    "Server Setup": "إعداد السيرفر",
    "Botprofile": "ملف البوت",
    "Characterai": "شخصية الذكاء",
    "Usage": "الاستخدام",
    "Billing": "الفواتير والاشتراك",
    "Logs": "سجل لوحة التحكم",
    "Server Logs": "سجلات السيرفر",
    "Protection": "الحماية",
    "Rollback": "نسخ احتياطي",
    "Permissions": "إدارة الصلاحيات",
    "Levels": "نظام المستويات",
    "Welcome": "إعدادات الترحيب",
    "Autorole": "الرتب التلقائية",
    "Auto Systems": "الأنظمة التلقائية",
    "Customize Msg": "تخصيص الرسائل",
    "Tickets": "نظام التذاكر",
    "Tempvoice": "الرومات المؤقتة",
    "Scheduler": "جدولة المهام",
    "Custom Actions": "الإجراءات المخصصة",
    "Applications": "التقديمات",
    "Youtube": "YouTube",
    "Tiktok": "TikTok",
    "Twitch": "Twitch",
    "Kick": "Kick",
    "Reddit": "ريديت",
    "Bluesky": "بلوسكاي",
    "Steam": "ستيم",
    "Podcasts": "بودكاست",
    "Roblox": "روبلوكس",
    "Membership": "عضوية السيرفر",
    "Settings": "الإعدادات",
    "Suggestion": "الاقتراحات",
    "Colors": "ألوان الرتب",
    "Streak": "الستريك",
    "Commands": "الأوامر",
    "Image Library": "مكتبة الصور",
    "Admin": "لوحة الأدمن",
  };

  const sectionName = isAr ? (arabicSectionMap[sectionNameRaw] || sectionNameRaw) : sectionNameRaw;

  return (
    <header
      aria-hidden={sidebarOpen}
      className={`dashboard-header relative z-30 flex h-14 shrink-0 items-center gap-3 overflow-hidden px-5 pointer-events-none transition-opacity duration-150 ${headerGlassDown ? "dashboard-header-scrolling-down" : ""} ${sidebarOpen ? "invisible opacity-0 md:visible md:opacity-100" : "visible opacity-100"}`}
    >
      {" "}
      <button
        data-testid="button-sidebar-toggle"
        onClick={onToggleSidebar}
        className="dashboard-header-glass pointer-events-auto w-8 h-8 flex items-center justify-center rounded-[10px]"
        style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}
      >
        {" "}
        <LayoutPanelLeft className="w-4 h-4" />{" "}
      </button>{" "}
      <div className="dashboard-header-identity dashboard-header-identity-glass pointer-events-auto flex min-w-0 max-w-[min(72vw,560px)] items-center gap-1.5 overflow-hidden">
        {" "}
        {guildId ? (
          <>
            {" "}
            <div
              className="w-6 h-6 rounded-full overflow-hidden shrink-0"
              style={{ background: isDark ? "#3A3A3C" : "#E5E5EA" }}
            >
              {" "}
              {guildIcon ? (
                <img
                  src={guildIcon}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-[9px] font-semibold"
                  style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}
                >
                  {guildInitials}
                </div>
              )}{" "}
            </div>{" "}
            <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
              <span
                className="min-w-0 truncate text-[13px] font-semibold"
                style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}
              >
                {guildName || guildId}
              </span>{" "}
              <span
                className="text-[13px] font-medium shrink-0"
                style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}
              >
                /
              </span>{" "}
              <span
                className="min-w-0 truncate text-[13px]"
                style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}
              >
                {sectionName}
              </span>{" "}
            </div>{" "}
          </>
        ) : isAgentChat ? (
          <>
            {" "}
            <div
              className="w-6 h-6 rounded-full overflow-hidden shrink-0"
              style={{ background: isDark ? "#3A3A3C" : "#E5E5EA" }}
            >
              {" "}
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-[9px] font-semibold"
                  style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}
                >
                  {userInitials}
                </div>
              )}{" "}
            </div>{" "}
            {agentChatTitle ? (
              <AgentChatTitleInline
                title={agentChatTitle}
                onRename={handleAgentRename}
                className="min-w-0"
                editHint={isAr ? "اضغط لتغيير عنوان المحادثة" : "Click to rename"}
                ariaLabel={isAr ? "إعادة تسمية المحادثة" : "Rename conversation"}
              />
            ) : null}{" "}
          </>
        ) : (
          <>
            {" "}
            <div
              className="w-6 h-6 rounded-full overflow-hidden shrink-0"
              style={{ background: isDark ? "#3A3A3C" : "#E5E5EA" }}
            >
              {" "}
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-[9px] font-semibold"
                  style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}
                >
                  {userInitials}
                </div>
              )}{" "}
            </div>{" "}
            <div className="flex items-center min-w-0">
              <span
                className="text-[13px] font-semibold"
                style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}
              >
                {sectionName}
              </span>{" "}
            </div>{" "}
          </>
        )}{" "}
      </div>{" "}
      <div className="flex-1" />{" "}
      {isAgentChat && agentChatId && (
        <button
          data-testid="button-agent-chat-delete"
          onClick={() => setConfirmingAgentDelete(true)}
          title={isAr ? "حذف المحادثة" : "Delete chat"}
          aria-label={isAr ? "حذف المحادثة" : "Delete chat"}
          className="dashboard-header-glass pointer-events-auto flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors hover:text-red-500"
          style={{ color: "#8E8E93" }}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}{" "}
      {isAgentChat && (
        <button
          data-testid="button-agent-chat-new"
          onClick={() => navigate(isUserAgentPage ? "/agent" : "/admin?tab=agent")}
          title={isAr ? "محادثة جديدة" : "New chat"}
          aria-label={isAr ? "محادثة جديدة" : "New chat"}
          className="dashboard-header-glass pointer-events-auto flex h-8 w-8 items-center justify-center rounded-[10px]"
          style={{ color: "#8E8E93" }}
        >
          <MessageSquarePlus className="h-4 w-4" />
        </button>
      )}{" "}
      {confirmingAgentDelete && agentChatTitle ? (
        <AgentChatDeleteConfirm
          title={agentChatTitle}
          labels={agentDeleteLabels}
          onCancel={() => setConfirmingAgentDelete(false)}
          onConfirm={handleAgentDelete}
        />
      ) : null}{" "}
      {/* Notifications live in the PERSONAL account area only — never in
          guild (server management) mode, where the header shows the
          guild identity + admins strip instead. */}
      {!guildId && (
        <div className="pointer-events-auto flex items-center gap-2 mr-3">
          <NotificationsBell />
        </div>
      )}{" "}
      {adminsAvatars.length > 0 && (
        <div className="pointer-events-auto flex items-center gap-2 mr-4 overflow-visible relative">
          {" "}
          <span
            className="text-[11px] font-semibold opacity-70 hidden sm:inline"
            style={{ color: "#8E8E93" }}
          >
            {" "}
            {isAr ? "الإدارة" : "Admins"}{" "}
          </span>{" "}
          <div className="overflow-visible relative flex items-center min-h-[40px]">
            {" "}
            <MaskedAvatars
              avatars={adminsAvatars}
              size={32}
              border={3}
              column={20}
              ringed={true}
            />{" "}
          </div>{" "}
        </div>
      )}{" "}
    </header>
  );
}
export function AppContent() {
  const [location] = useLocation();
  const { colors } = useAppTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [isAr, setIsAr] = useState(() => (localStorage.getItem("ui-lang") || "en") === "ar");
  useEffect(() => {
    const savedTheme = localStorage.getItem("app-theme");
    if (savedTheme === null || savedTheme === "dark") {
      document.documentElement.setAttribute("data-app-theme", "dark");
    }
    const handler = (e: any) => {
      const t = e.detail?.theme;
      if (t === "dark") {
        document.documentElement.setAttribute("data-app-theme", "dark");
      } else {
        document.documentElement.removeAttribute("data-app-theme");
      }
    };
    window.addEventListener("app-theme-change", handler as EventListener);
    return () =>
      window.removeEventListener("app-theme-change", handler as EventListener);
  }, []);
  useEffect(() => {
    const savedLang = localStorage.getItem("ui-lang") || "en";
    setIsAr(savedLang === "ar");
    document.documentElement.setAttribute(
      "dir",
      savedLang === "ar" ? "rtl" : "ltr",
    );
    if (savedLang === "ar") {
      document.body.classList.add("rtl-mode");
    } else {
      document.body.classList.remove("rtl-mode");
    }
    const handler = (e: any) => {
      const l = e.detail?.lang || "en";
      setIsAr(l === "ar");
      document.documentElement.setAttribute("dir", l === "ar" ? "rtl" : "ltr");
      if (l === "ar") {
        document.body.classList.add("rtl-mode");
      } else {
        document.body.classList.remove("rtl-mode");
      }
    };
    window.addEventListener("lang-change", handler as EventListener);
    return () =>
      window.removeEventListener("lang-change", handler as EventListener);
  }, []);
  useEffect(() => {
    const handler = (e: any) => setSidebarOpen(e.detail?.open ?? false);
    window.addEventListener("tour-sidebar", handler as EventListener);
    return () =>
      window.removeEventListener("tour-sidebar", handler as EventListener);
  }, []);
  // "Please upgrade" frame locks the sidebar while it is on screen:
  // mobile drawer force-closes + desktop sidebar collapses until dismissal.
  const [sidebarLockedByUpgrade, setSidebarLockedByUpgrade] = useState(false);
  useEffect(() => {
    const handler = (e: any) => {
      const open = !!e.detail?.open;
      setSidebarLockedByUpgrade(open);
      if (open) setSidebarOpen(false);
    };
    window.addEventListener(
      UPGRADE_FRAME_VISIBILITY_EVENT,
      handler as EventListener,
    );
    return () =>
      window.removeEventListener(
        UPGRADE_FRAME_VISIBILITY_EVENT,
        handler as EventListener,
      );
  }, []);
  const isLoginPage = location === "/" || location === "/home";
  const isPricingPage = location === "/pricing";
  const isAuthPage = location.startsWith("/api/auth");
  // Blog is a standalone editorial page with its own header — no dashboard shell.
  const isBlogPage = location === "/blog" || location.startsWith("/blog/");
  // Docs is a standalone Mintlify-style page with its own navbar/sidebar —
  // it must NOT mount inside the dashboard shell (own window scrolling).
  const isDocsPage = location === "/docs" || location.startsWith("/docs/");
  if (isLoginPage || isPricingPage || isAuthPage || isDocsPage || isBlogPage) {
    return (
      <div className="flex flex-col min-h-screen">
        <HeaderBannerOverlay />
        <div className="flex-1">
          <AppRouter />
        </div>
        <AnnouncementModalWatcher />
      </div>
    );
  }
  return (
    <div className="flex flex-col h-screen w-full">
      <HeaderBannerOverlay />
      <div className="dashboard-ui relative flex flex-1 w-full overflow-hidden" style={{ background: colors.bg }}>
        {" "}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}{" "}
      <div
        className={`fixed md:relative top-0 left-0 h-full md:shrink-0 overflow-hidden transition-all duration-300 ease-in-out ${
          sidebarLockedByUpgrade
            ? "-translate-x-full md:translate-x-0 w-0 md:w-0 shadow-none md:z-20"
            : sidebarOpen
              ? "translate-x-0 w-64 z-[9995] md:z-20 shadow-[4px_0_32px_rgba(0,0,0,0.12)]"
              : "-translate-x-full md:translate-x-0 w-0 md:w-64 shadow-none md:shadow-[4px_0_32px_rgba(0,0,0,0.12)] md:z-20"
        }`}
      >
        {" "}
        <div className="w-64 h-full shrink-0" style={{ width: "16rem" }}>
          {" "}
          <AppSidebar onOpenChat={() => setAiChatOpen(true)} onCloseSidebar={() => setSidebarOpen(false)} />{" "}
        </div>{" "}
      </div>{" "}
      <div
        className="relative flex-1 min-w-0 flex flex-col overflow-hidden transition-all duration-300 ease-in-out"
        style={{
          background: colors.bg,
        }}
      >
        <main
          className="flex-1 overflow-auto"
          style={{ background: colors.bg }}
        >
          {/* The dashboard header lives INSIDE the scroll flow now: it scrolls
              away with the content instead of staying glued to the top (per
              user), and the gap between it and the page is kept small. */}
          <Header onToggleSidebar={() => { if (!sidebarLockedByUpgrade) setSidebarOpen((o) => !o); }} sidebarOpen={sidebarOpen} />
          <div className="pt-1.5">
            {" "}
            <PageErrorBoundary location={location}>
              {" "}
              <AppRouter />{" "}
            </PageErrorBoundary>{" "}
          </div>
        </main>{" "}
      </div>{" "}
      <TourManager />{" "}
      <UpgradeGateOverlay />{" "}
      {/* SaaS Announcement Modal Watcher — displays important announcements on entry once, persists seen status */}
      <AnnouncementModalWatcher />
      {/* The floating "Dorx AI Assistant / Ask AI" widget lives ONLY inside
          the guild management area — a server must be selected. User pages
          (membership, settings, home, pricing…) and the admin panel never
          see it; /admin has its own agent chat. */}
      {(() => {
        const rawSeg = location.match(/\/dashboard\/([^/]+)/)?.[1];
        const guildScoped =
          !!rawSeg && !["membership", "settings"].includes(rawSeg);
        return guildScoped ? (
          <AiChatAssistant
            isOpen={aiChatOpen}
            onOpenChange={setAiChatOpen}
          />
        ) : null;
      })()}{" "}
      </div>
    </div>
  );
}
