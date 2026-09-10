import React, { useState, useEffect, useMemo, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { MessageSquarePlus, Trash2 } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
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
  useAgentChatsVersion,
} from "@/pages/AdminPanel/agent-chats";
export function Header({ onToggleSidebar, scrollingDown = false, sidebarOpen = false }: { onToggleSidebar: () => void; scrollingDown?: boolean; sidebarOpen?: boolean }) {
  const [location, navigate] = useLocation();
  const search = useSearch();
  const { isDark } = useAppTheme();
  const session = getSession();
  const user = session?.user;
  const rawGuildId = location.match(/\/dashboard\/([^/]+)/)?.[1];
  const guildId =
    rawGuildId && !["membership", "settings"].includes(rawGuildId)
      ? rawGuildId
      : undefined;
  const { data: admins } = useQuery<
    Array<{ id: string; username: string; avatar: string | null }>
  >({
    queryKey: [`/api/guilds/${guildId}/admins`],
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
  // Admin-agent chat page: the header identity becomes the plain DROX mark
  // + the open conversation's name as simple unframed text (no "Admin"
  // section label), and the chat actions (new / delete) live here.
  const agentParams = isAdminPage ? new URLSearchParams(search) : null;
  const isAgentChat = agentParams?.get("tab") === "agent";
  const agentChatId = isAgentChat ? agentParams?.get("chat") ?? null : null;
  useAgentChatsVersion();
  const agentChatTitle = agentChatId
    ? getAgentChat(agentChatId)?.title ?? null
    : null;
  // The agent-chat page scrolls inside its own transcript container, not
  // <main>, so it reports its up/down state through a window event. The
  // header glass then behaves exactly like every other dashboard page:
  // fully transparent at rest, soft glass while scrolling down.
  const [agentScrollingDown, setAgentScrollingDown] = useState(false);
  useEffect(() => {
    const handler = (e: Event) =>
      setAgentScrollingDown(!!(e as CustomEvent).detail?.down);
    window.addEventListener("agent-chat-scroll", handler as EventListener);
    return () =>
      window.removeEventListener("agent-chat-scroll", handler as EventListener);
  }, []);
  const headerGlassDown = isAgentChat ? agentScrollingDown : scrollingDown;
  const handleAgentDelete = () => {
    if (!agentChatId) return;
    deleteAgentChat(agentChatId);
    navigate("/admin?tab=agent");
  };
  const userAvatar =
    user?.avatar && user?.discordId
      ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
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
    "Membership": "عضوية السيرفر",
    "Settings": "الإعدادات",
    "Admin": "لوحة الأدمن",
  };

  const sectionName = isAr ? (arabicSectionMap[sectionNameRaw] || sectionNameRaw) : sectionNameRaw;

  return (
    <header
      aria-hidden={sidebarOpen}
      className={`dashboard-header absolute inset-x-0 top-0 z-30 flex h-14 items-center gap-3 overflow-hidden px-5 pointer-events-none transition-opacity duration-150 ${headerGlassDown ? "dashboard-header-scrolling-down" : ""} ${sidebarOpen ? "invisible opacity-0 md:visible md:opacity-100" : "visible opacity-100"}`}
    >
      {" "}
      <button
        data-testid="button-sidebar-toggle"
        onClick={onToggleSidebar}
        className="dashboard-header-glass pointer-events-auto w-8 h-8 flex items-center justify-center rounded-lg"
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
              <span
                dir="auto"
                className="min-w-0 truncate text-[13px] font-medium"
                style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}
              >
                {agentChatTitle}
              </span>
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
          onClick={handleAgentDelete}
          title={isAr ? "حذف المحادثة" : "Delete chat"}
          aria-label={isAr ? "حذف المحادثة" : "Delete chat"}
          className="dashboard-header-glass pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: "#8E8E93" }}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}{" "}
      {isAgentChat && (
        <button
          data-testid="button-agent-chat-new"
          onClick={() => navigate("/admin?tab=agent")}
          title={isAr ? "محادثة جديدة" : "New chat"}
          aria-label={isAr ? "محادثة جديدة" : "New chat"}
          className="dashboard-header-glass pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: "#8E8E93" }}
        >
          <MessageSquarePlus className="h-4 w-4" />
        </button>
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
  const [headerScrollingDown, setHeaderScrollingDown] = useState(false);
  const headerScrollTop = useRef(0);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [aiChatWidth, setAiChatWidth] = useState(() => {
    const saved = localStorage.getItem("ai_chat_width");
    return saved ? parseInt(saved, 10) : 420;
  });
  const [isAr, setIsAr] = useState(() => (localStorage.getItem("ui-lang") || "en") === "ar");
  const [isAiChatDragging, setIsAiChatDragging] = useState(false);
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
    return <AppRouter />;
  }
  return (
    <div className="dashboard-ui relative flex h-screen w-full overflow-hidden" style={{ background: colors.bg }}>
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
        className={`relative flex-1 min-w-0 flex flex-col overflow-hidden ${isAiChatDragging ? "" : "transition-all duration-300 ease-in-out"}`}
        style={{
          marginRight: (!isAr && aiChatOpen) ? `${aiChatWidth}px` : "0px",
          marginLeft: (isAr && aiChatOpen) ? `${aiChatWidth}px` : "0px",
          background: colors.bg,
        }}
      >
        <Header onToggleSidebar={() => { if (!sidebarLockedByUpgrade) setSidebarOpen((o) => !o); }} scrollingDown={headerScrollingDown} sidebarOpen={sidebarOpen} />
        <main
          className="flex-1 overflow-auto pt-20 md:pt-24"
          style={{ background: colors.bg }}
          onScroll={(event) => {
            const nextScrollTop = event.currentTarget.scrollTop;
            const delta = nextScrollTop - headerScrollTop.current;
            headerScrollTop.current = nextScrollTop;
            if (nextScrollTop <= 8 || delta < -1) {
              setHeaderScrollingDown(false);
            } else if (delta > 1) {
              setHeaderScrollingDown(true);
            }
          }}
        >
          {" "}
          <PageErrorBoundary location={location}>
            {" "}
            <AppRouter />{" "}
          </PageErrorBoundary>{" "}
        </main>{" "}
      </div>{" "}
      <TourManager />{" "}
      <UpgradeGateOverlay />{" "}
      {/* The floating "Dorx AI Assistant / Ask AI" widget must NOT appear
          inside the admin panel — the admin area has its own agent chat. */}
      {!location.startsWith("/admin") && (
        <AiChatAssistant
          isOpen={aiChatOpen}
          onOpenChange={setAiChatOpen}
          width={aiChatWidth}
          onWidthChange={(w) => {
            setAiChatWidth(w);
            localStorage.setItem("ai_chat_width", w.toString());
          }}
          isDragging={isAiChatDragging}
          onDraggingChange={setIsAiChatDragging}
        />
      )}{" "}
    </div>
  );
}
