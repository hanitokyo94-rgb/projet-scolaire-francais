import { useLocation, useSearch, Link } from "wouter";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getSession, clearSession } from "@/lib/auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePremiumGates, type EffectiveGates } from "@/hooks/use-premium-gates";
import { cleanGateSlug, splitUrlSlug } from "@/lib/gate-slugs";
import { useGatePreview, setGatePreview } from "@/hooks/use-gate-preview";
import { useUiPrefs } from "@/lib/ui-prefs";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import type { PageBadgeConfig, GateMode } from "@/lib/premium-gates-types";
import { ChevronDown, Check } from "lucide-react";
import { SlidersHorizontal } from "@/components/ui/glass-icons";
import SettingsPage from "@/pages/Settings";
import { usePermissions } from "@/hooks/use-permissions";

import { TreeNavigation } from "./sidebar/TreeNavigation";
import { buildNavData, filterNavByPermissions, ORANGE, IconLogout } from "./sidebar/navData";
import { useAgentChatsVersion } from "@/pages/AdminPanel/agent-chats";
import { useUserAgentChatsVersion } from "@/pages/Agent/user-agent-chats";
import { openUpgradeGate } from "./dashboard/UpgradeGateOverlay";
import type { NavEntry } from "./sidebar/navData";

// Icon system, nav data builders and the tree renderer were moved to ./sidebar/*

function useSidebarTheme() {
  const [isDark, setIsDark] = useState(false);
  
  useEffect(() => {
    const checkTheme = () => {
      const dark = document.documentElement.getAttribute("data-app-theme") === "dark";
      setIsDark(dark);
    };
    
    checkTheme();
    window.addEventListener("storage", checkTheme);
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-app-theme"] });
    
    return () => {
      window.removeEventListener("storage", checkTheme);
      observer.disconnect();
    };
  }, []);
  
  return {
    isDark,
    bg: isDark ? "hsl(0 0% 4%)" : "hsl(0 0% 98%)",
    surface: isDark ? "hsl(0 0% 8%)" : "hsl(0 0% 100%)",
    surfaceHover: isDark ? "hsl(0 0% 10%)" : "hsl(0 0% 96%)",
    card: isDark ? "hsl(0 0% 8%)" : "hsl(0 0% 100%)",
    text: isDark ? "hsl(0 0% 96%)" : "hsl(0 0% 10%)",
    muted: isDark ? "hsl(0 0% 60%)" : "hsl(0 0% 40%)",
    border: isDark ? "hsl(0 0% 12%)" : "hsl(0 0% 90%)",
    divider: isDark ? "hsl(0 0% 12%)" : "hsl(0 0% 90%)",
    activeText: "#ffffff",
    activeBg: isDark ? "hsl(0 0% 12%)" : "hsl(0 0% 93%)",
    hoverBg: isDark ? "hsl(0 0% 8%)" : "hsl(0 0% 96%)",
    disabledText: isDark ? "hsl(0 0% 50%)" : "hsl(0 0% 55%)",
    logoutText: "hsl(0 85% 60%)",
    logoutHover: "hsl(0 85% 60% / 0.12)",
  };
}


/* ── Server Selector ───────────────────────────── */
const BOT_INVITE_URL = (guildId: string) =>
  `https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot&guild_id=${guildId}`;

function ServerSelector({
  guilds,
  selectedGuildId,
  user,
  lang,
  onSelect,
  theme,
  isDiscordMode,
  isAdminMode,
  isAdmin,
  displayBanner,
  displayAvatar,
  displayName,
  displayTag,
  onOpenSettings,
}: {
  guilds: any[];
  selectedGuildId?: string;
  user: any;
  lang: string;
  onSelect: (value: string) => void;
  theme: ReturnType<typeof useSidebarTheme>;
  isDiscordMode: boolean;
  isAdminMode: boolean;
  isAdmin: boolean;
  displayBanner?: string;
  displayAvatar?: string;
  displayName: string;
  displayTag: string;
  onOpenSettings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = guilds.find(g => g.id === selectedGuildId);

  // Sort: guilds with bot on top, guilds without bot at bottom
  const sortedGuilds = [...guilds].sort((a, b) => {
    const aHas = a.hasBot !== false;
    const bHas = b.hasBot !== false;
    if (aHas === bHas) return 0;
    return aHas ? -1 : 1;
  });

  const withBot    = sortedGuilds.filter(g => g.hasBot !== false);
  const withoutBot = sortedGuilds.filter(g => g.hasBot === false);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const getInitials = (name: string) =>
    name?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "?";

  const guildIcon = (g: any) =>
    g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : undefined;

  const userAvatar =
    user?.avatar && user?.discordId
      ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
      : undefined;

  const renderGuildRow = (guild: any, hasBot: boolean) => {
    if (hasBot) {
      return (
        <button
          key={guild.id}
          onClick={() => { onSelect(guild.id); setOpen(false); }}
          className="w-full flex items-center gap-2.5 px-3 py-2 transition-all duration-150 cursor-pointer"
          onMouseEnter={e => (e.currentTarget.style.background = theme.hoverBg)}
          onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
        >
          <Avatar className="w-8 h-8 rounded-xl flex-shrink-0">
            {guildIcon(guild) ? <AvatarImage src={guildIcon(guild)!} className="rounded-xl object-cover" /> : null}
            <AvatarFallback className="rounded-xl text-xs font-bold text-white" style={{ background: "#5865F2" }}>
              {getInitials(guild.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 text-left rtl:text-right min-w-0">
            <p className="text-[13px] font-semibold truncate" style={{ color: theme.text }}>{guild.name}</p>
          </div>
          {selectedGuildId === guild.id && (
            <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: ORANGE }}>
              <Check className="w-3 h-3 text-white" />
            </span>
          )}
        </button>
      );
    }

    // Guild without bot — grayed out row + invite button
    return (
      <div
        key={guild.id}
        className="w-full flex items-center gap-2.5 px-3 py-2"
        style={{ opacity: 0.55 }}
      >
        <Avatar className="w-8 h-8 rounded-xl flex-shrink-0">
          {guildIcon(guild) ? <AvatarImage src={guildIcon(guild)!} className="rounded-xl object-cover" /> : null}
          <AvatarFallback className="rounded-xl text-xs font-bold text-white" style={{ background: "#4e5058" }}>
            {getInitials(guild.name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 text-left rtl:text-right min-w-0">
          <p className="text-[13px] font-semibold truncate" style={{ color: theme.muted }}>{guild.name}</p>
        </div>
        <a
          href={BOT_INVITE_URL(guild.id)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={e => e.stopPropagation()}
          className="flex-shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all duration-150 hover:opacity-80"
          style={{
            background: "hsl(var(--brand) / 0.12)",
            color: "hsl(var(--brand))",
            border: "1px solid hsl(var(--brand) / 0.35)",
            opacity: 1,
          }}
        >
          {lang === "ar" ? "+ دعوة" : "+ Invite"}
        </a>
      </div>
    );
  };

  return (
    <div ref={ref} className="relative flex-shrink-0">
      {/* ── Banner + Overlapping Avatar ── */}
      <div className="relative">
        <div className="h-20 w-full overflow-hidden relative">
          {displayBanner ? (
            <img src={displayBanner} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="h-full w-full" style={{
              background: `linear-gradient(135deg, hsl(var(--brand) / 0.25) 0%, rgba(20,20,24,0.9) 100%)`,
            }} />
          )}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.55) 100%)' }} />
          
          {/* Settings button on top right of banner */}
          <div className="absolute top-2.5 right-2.5 rtl:right-auto rtl:left-2.5 flex gap-1 z-20 items-center">
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-7 h-7 rounded-full flex items-center justify-center transition-all bg-black/35 hover:bg-black/60 text-white/90 hover:text-white cursor-pointer backdrop-blur-md border border-white/10 shadow-sm"
              title={lang === "ar" ? "الإعدادات" : "Settings"}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Crisp Floating Avatar */}
        <div className="absolute -bottom-6 left-3.5 rtl:left-auto rtl:right-3.5 z-10">
          <div
            className="p-[3px] rounded-2xl transition-transform duration-200 shadow-xl"
            style={{
              background: theme.isDark ? "#141416" : "#ffffff",
              border: `1.5px solid ${theme.isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)"}`,
            }}
          >
            <Avatar className="w-12 h-12 rounded-xl overflow-hidden">
              {displayAvatar ? (
                <AvatarImage src={displayAvatar} className="rounded-xl object-cover w-full h-full" />
              ) : null}
              <AvatarFallback
                className="rounded-xl text-sm font-bold text-white"
                style={{
                  background: isAdminMode
                    ? (theme.isDark ? "#ffffff" : "#111111")
                    : isDiscordMode
                      ? "#5865F2"
                      : "hsl(var(--brand))",
                  color: isAdminMode
                    ? (theme.isDark ? "#111111" : "#ffffff")
                    : isDiscordMode
                      ? undefined
                      : "hsl(var(--brand-foreground))",
                }}
              >
                {isAdminMode ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="M9 12l2 2 4-4" />
                  </svg>
                ) : (
                  getInitials(displayName)
                )}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      </div>

      {/* ── Interactive Switcher Row ── */}
      <div className="pt-7 px-3 pb-2.5">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded-xl transition-all duration-200 group text-left rtl:text-right cursor-pointer"
          style={{
            background: open ? (theme.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)") : "transparent",
            border: `1px solid ${open ? (theme.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)") : "transparent"}`,
          }}
          onMouseEnter={e => {
            if (!open) e.currentTarget.style.background = theme.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)";
          }}
          onMouseLeave={e => {
            if (!open) e.currentTarget.style.background = "transparent";
          }}
        >
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold truncate transition-colors duration-200" style={{ color: theme.text }}>
              {displayName}
            </p>
            <p className="text-[11px] transition-colors duration-200 truncate mt-0.5" style={{ color: theme.muted }}>
              {displayTag}
            </p>
          </div>

          <div
            className="w-6 h-6 rounded-lg flex items-center justify-center transition-all shrink-0 ms-2"
            style={{
              background: theme.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
              color: theme.muted,
            }}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? "rotate-180 text-white" : ""}`}
            />
          </div>
        </button>

        {/* Dropdown */}
        <div
          className="absolute left-3 right-3 mt-1.5 rounded-2xl overflow-hidden z-50 transition-all duration-200 origin-top"
          style={{
            background: theme.card,
            border: `1px solid ${theme.border}`,
            boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
            top: "100%",
            opacity: open ? 1 : 0,
            transform: open ? "scaleY(1)" : "scaleY(0.92)",
            pointerEvents: open ? "auto" : "none",
          }}
        >
          <div className="px-3 pt-3 pb-1.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-left rtl:text-right" style={{ color: theme.muted }}>
              {lang === "ar" ? "اختر حساب" : "Switch Account"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => { onSelect("none"); setOpen(false); }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 transition-all duration-150 cursor-pointer"
            onMouseEnter={e => (e.currentTarget.style.background = theme.hoverBg)}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
          >
            <Avatar className="w-8 h-8 rounded-xl flex-shrink-0">
              {userAvatar ? <AvatarImage src={userAvatar} className="rounded-xl object-cover" /> : null}
              <AvatarFallback className="rounded-xl text-xs font-bold text-white" style={{ background: ORANGE }}>
                {user ? getInitials(user.username) : "?"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 text-left rtl:text-right min-w-0">
              <p className="text-[13px] font-semibold truncate" style={{ color: theme.text }}>{user?.username || "User"}</p>
              <p className="text-[10px]" style={{ color: theme.muted }}>{lang === "ar" ? "الملف الشخصي" : "Personal Profile"}</p>
            </div>
            {!selectedGuildId && !isAdminMode && (
              <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: ORANGE }}>
                <Check className="w-3 h-3 text-white" />
              </span>
            )}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => { onSelect("admin"); setOpen(false); }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 transition-all duration-150 cursor-pointer"
              onMouseEnter={e => (e.currentTarget.style.background = theme.hoverBg)}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            >
              <Avatar className="w-8 h-8 rounded-xl flex-shrink-0">
                <AvatarFallback
                  className="rounded-xl text-xs font-bold text-white"
                  style={{ background: theme.isDark ? "#ffffff" : "#111111" }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="M9 12l2 2 4-4" />
                  </svg>
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left rtl:text-right min-w-0">
                <p className="text-[13px] font-semibold truncate" style={{ color: theme.text }}>
                  {lang === "ar" ? "لوحة الأدمن" : "Admin Panel"}
                </p>
                <p className="text-[10px]" style={{ color: theme.muted }}>
                  {lang === "ar" ? "صلاحيات إدارية عليا" : "Global administration"}
                </p>
              </div>
              {isAdminMode && (
                <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: ORANGE }}>
                  <Check className="w-3 h-3 text-white" />
                </span>
              )}
            </button>
          )}

          {guilds.length > 0 && (
            <>
              <div className="mx-3 my-1" style={{ borderTop: `1px solid ${theme.divider}` }} />

              {/* Bot-present guilds */}
              {withBot.length > 0 && (
                <>
                  <div className="px-3 pb-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-1 text-left rtl:text-right" style={{ color: theme.muted }}>
                      {lang === "ar" ? "السيرفرات" : "Servers"}
                    </p>
                  </div>
                  <div className="max-h-44 overflow-y-auto pb-1">
                    {withBot.map(guild => renderGuildRow(guild, true))}
                  </div>
                </>
              )}

              {withoutBot.length > 0 && (
                <>
                  <div className="mx-3 my-1" style={{ borderTop: `1px solid ${theme.divider}` }} />
                  <div className="px-3 pb-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-1 text-left rtl:text-right" style={{ color: theme.muted }}>
                      {lang === "ar" ? "سيرفرات بدون البوت" : "Add Bot to Server"}
                    </p>
                  </div>
                  <div className="max-h-36 overflow-y-auto pb-2">
                    {withoutBot.map(guild => renderGuildRow(guild, false))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Main Sidebar ──────────────────────────────── */
interface AppSidebarProps {
  onOpenChat?: () => void;
  onCloseSidebar?: () => void;
}

export function AppSidebar({ onOpenChat, onCloseSidebar }: AppSidebarProps) {
  const theme = useSidebarTheme();
  const isMobile = useIsMobile();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const [location, setLocation] = useLocation();
  const search = useSearch();
  const [renderTick, setRenderTick] = useState(0);
  const [showSettings, setShowSettings] = useState(false);

  // Initialize guilds from localStorage cache immediately — no flash of empty state
  const [guilds, setGuilds] = useState<any[]>(() => {
    try {
      const s = getSession();
      if (!s?.token) return [];
      const cached = localStorage.getItem(`guilds_cache_${s.token}`);
      if (!cached) return [];
      const parsed = JSON.parse(cached);
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });

  // Whether the logged-in user is a global admin (discordId in ADMIN_DISCORD_IDS).
  // Verified server-side via /api/admin/me, which 403s non-admins.
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckDone, setAdminCheckDone] = useState(false);

  useEffect(() => {
    const s = getSession();
    if (!s?.token) {
      setIsAdmin(false);
      setAdminCheckDone(true);
      return;
    }
    let cancelled = false;
    fetch("/api/admin/me", { headers: { Authorization: `Bearer ${s.token}` } })
      .then((res) => {
        if (!cancelled) {
          if (res.ok) {
            res.json().then((data: any) => {
              if (!cancelled) {
                setIsAdmin(data.isAdmin === true);
                setAdminCheckDone(true);
              }
            });
          } else {
            if (!cancelled) {
              setIsAdmin(false);
              setAdminCheckDone(true);
            }
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAdmin(false);
          setAdminCheckDone(true);
        }
      });
    return () => { cancelled = true; };
  }, [renderTick]);

  // Settings modal is closed by its own backdrop/X handlers — do NOT auto-close
  // it for non-admin users on mobile. Personal settings (theme, language,
  // billing) are available to every authenticated user regardless of role.

  // Extract guildId from the URL path — this is the source of truth
  const urlGuildId = (() => {
    const segs = location.split("/").filter(Boolean);
    const nonGuildRoutes = ["membership", "settings", "notifications", "billing", "usage", "admin"];
    if (segs[0] === "dashboard" && segs[1] && !nonGuildRoutes.includes(segs[1])) {
      return segs[1];
    }
    return null;
  })();

  // Admin mode is selected when the session records __admin__ and we're on /admin
  const isAdminMode =
    location.startsWith("/admin") &&
    getSession()?.selectedGuildId === "__admin__";

  // Sync session.selectedGuildId with URL (clear when on personal /dashboard)
  useEffect(() => {
    const s = getSession();
    if (!s) return;
    if (urlGuildId) {
      if (s.selectedGuildId !== urlGuildId) {
        s.selectedGuildId = urlGuildId;
        localStorage.setItem("auth_session", JSON.stringify(s));
        setRenderTick(t => t + 1);
        window.dispatchEvent(new CustomEvent("guilds-changed"));
        window.dispatchEvent(new CustomEvent("dashboard-mode-change"));
      }
    } else if (location.startsWith("/admin") && isAdmin) {
      if (s.selectedGuildId !== "__admin__") {
        s.selectedGuildId = "__admin__";
        localStorage.setItem("auth_session", JSON.stringify(s));
        setRenderTick(t => t + 1);
        window.dispatchEvent(new CustomEvent("guilds-changed"));
        window.dispatchEvent(new CustomEvent("dashboard-mode-change"));
      }
    } else {
      if (s.selectedGuildId) {
        delete s.selectedGuildId;
        localStorage.setItem("auth_session", JSON.stringify(s));
        setRenderTick(t => t + 1);
        window.dispatchEvent(new CustomEvent("guilds-changed"));
        window.dispatchEvent(new CustomEvent("dashboard-mode-change"));
      }
    }
  }, [urlGuildId, location, isAdmin]);

  useEffect(() => {
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, []);

  const fetchGuilds = async (forceRefresh = false) => {
    const currentSession = getSession();
    if (!currentSession?.token) return;
    const cacheKey = `guilds_cache_${currentSession.token}`;
    const cacheTimeKey = `guilds_time_${currentSession.token}`;
    if (!forceRefresh) {
      const cached = localStorage.getItem(cacheKey);
      const cachedTime = localStorage.getItem(cacheTimeKey);
      if (cached && cachedTime && Date.now() - Number(cachedTime) < 15_000) {
        try {
          const parsed = JSON.parse(cached);
          setGuilds(Array.isArray(parsed) ? parsed : []);
        } catch {
          setGuilds([]);
        }
        return;
      }
    }
    try {
      const response = await fetch("/api/guilds", {
        headers: { Authorization: `Bearer ${currentSession.token}` },
      });
      if (response.status === 401) {
        clearSession();
        window.location.href = "/";
        return;
      }
      if (response.ok) {
        const data = await response.json();
        const uniqueGuilds = Array.from(
          new Map((Array.isArray(data) ? data : []).map((g: any) => [g.id, g])).values()
        );
        setGuilds(uniqueGuilds);
        localStorage.setItem(cacheKey, JSON.stringify(uniqueGuilds));
        localStorage.setItem(cacheTimeKey, String(Date.now()));
      }
      // On non-ok (non-401): keep existing guilds state — don't clear it
    } catch (err) {
      console.error("Sidebar guild fetch error:", err);
      // On network error: keep existing guilds state — don't clear it
    }
  };

  useEffect(() => {
    fetchGuilds();
    const handler = () => { setRenderTick(t => t + 1); fetchGuilds(); };
    const forceHandler = () => { setRenderTick(t => t + 1); fetchGuilds(true); };
    window.addEventListener("guilds-changed", forceHandler);
    window.addEventListener("dashboard-mode-change", handler as EventListener);
    window.addEventListener("login_success", handler as EventListener);
    const onVisible = () => { if (document.visibilityState === "visible") fetchGuilds(true); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.removeEventListener("guilds-changed", forceHandler);
      window.removeEventListener("dashboard-mode-change", handler as EventListener);
      window.removeEventListener("login_success", handler as EventListener);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  const session = getSession();
  const user = session?.user;

  // guildId is STRICTLY derived from the URL (no stale session fallback)
  const guildId = urlGuildId;

  const { isFullAccess, canView, canManage, isOwner, isGlobalAdmin, isLoading: permsLoading } = usePermissions(guildId || undefined);

  // ── Premium Gates: plan + admin config drive sidebar locks & MAX badges ──
  // useGuildPlan is the SINGLE subscription source (same react-query cache key
  // as the tickets page — one request, one truth). No duplicate subQuery here.
  const { isMax, isPro, hasProAccess, loading: planLoading } = useGuildPlan(guildId || undefined);
  const { gates: sidebarGates, loading: gatesLoading } = usePremiumGates();
  const { tier: gatePreviewTier } = useGatePreview();
  const uiPrefs = useUiPrefs();

  // Route slug → gates page id (centralized so the sidebar, the direct-URL
  // guard and the admin tab always agree — notifications platforms, logs,
  // suggestion/levels/auto-systems aliases, etc.).
  const cleanSlug = (url: string): string => {
    const { raw } = splitUrlSlug(url);
    return cleanGateSlug(raw);
  };
  const tabOfUrl = (url: string): string | null => splitUrlSlug(url).tab;

  // Lock entries may target the page id OR a tab child id ("welcome.image",
  // "tickets.overview"). Resolve both for the entry.
  const findLockEntry = useCallback(
    (entry: NavEntry) => {
      const locks = (sidebarGates as EffectiveGates).locks;
      if (!Array.isArray(locks) || locks.length === 0) return undefined;
      const slug = cleanSlug(entry.url);
      const tab = tabOfUrl(entry.url);
      return locks.find((l) => l.pageId === slug || (tab ? l.pageId === `${slug}.${tab}` : false));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sidebarGates],
  );

  /**
   * Effective, plan-aware lock for a nav entry — the SINGLE source of truth
   * for click-blocking AND MAX badge visibility:
   *   1. While plan/gates are loading → unlocked (no lock flash for MAX users).
   *   2. Admin/event freed the page (mode "free", or lock entry locked=false) → open.
   *   3. Config mode "pro" → locked unless PRO/MAX.
   *   4. Config mode "max", or a lock entry, or the built-in requiresMax flag
   *      → locked unless the guild has an active MAX subscription.
   */
  const isEntryBlocked = useCallback(
    (entry: NavEntry): boolean => {
      if (planLoading || gatesLoading) return false;
      const slug = cleanSlug(entry.url);
      if (!slug) return false;
      const lockEntry = findLockEntry(entry);
      if (lockEntry?.locked === false) return false;
      const mode = sidebarGates.pages?.[slug] ?? (entry.requiresMax === true ? "max" : "default");
      if (mode === "free") return false;
      if (mode === "pro") return !hasProAccess;
      if (mode === "max") return !isMax;
      // Built-in default: an explicit admin lock entry on an otherwise-open page
      // behaves as a MAX-tier lock.
      if (lockEntry?.locked === true) return !isMax;
      return false;
    },
    [planLoading, gatesLoading, sidebarGates, hasProAccess, isMax, isPro, findLockEntry],
  );
  const onBlockedEntryClick = useCallback(
    (entry: NavEntry) => {
      // Open the upgrade frame for the tier the page actually requires —
      // a PRO-locked page must not advertise MAX (and vice-versa).
      const slug = cleanSlug(entry.url);
      const lockEntry = findLockEntry(entry);
      const mode =
        lockEntry?.locked === false
          ? "free"
          : (sidebarGates.pages?.[slug] ?? (entry.requiresMax === true || lockEntry?.locked === true ? "max" : "default"));
      openUpgradeGate({ plan: mode === "pro" ? "PRO" : "MAX", feature: entry.title });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sidebarGates],
  );

  // Config-driven badge resolver — shows a badge ONLY while the entry is
  // actually locked for this guild. Badge styling: per-page lock badge →
  // server defaultMaxBadge → tier default (MAX purple / PRO amber).
  const resolveBadge = useCallback(
    (rawSlug: string, tab: string | null): PageBadgeConfig | null => {
      if (planLoading || gatesLoading) return null;
      // TreeNavigation passes the RAW url slug — normalize it through the
      // same alias map used by isEntryBlocked, otherwise admin-set locks on
      // aliased pages (suggestion/levels/server-logs/auto-systems, the
      // notifications platforms, …) never resolve and their lock badge
      // silently disappears.
      const pageSlug = cleanGateSlug(rawSlug);
      const locks = (sidebarGates as EffectiveGates).locks;
      const lockEntry = Array.isArray(locks)
        ? locks.find((l) => l.pageId === pageSlug || (tab ? l.pageId === `${pageSlug}.${tab}` : false))
        : undefined;
      // Determine the effective mode for THIS entry (tab child ids may lock
      // an individual tab even when the page mode is default).
      const pageMode = sidebarGates.pages?.[pageSlug] ?? "default";
      // Page freed by an active event / admin override → EVERY badge on the
      // page and its tab children disappears (lock latches yield to "free").
      // The server already strips these locks in getEffective(); this guard
      // also covers cached or previewed gate states.
      if (pageMode === "free") return null;
      const tabMode = tab
        ? (sidebarGates.pages?.[`${pageSlug}.${tab}`] as GateMode | undefined) ?? (lockEntry?.locked === true ? "max" : undefined)
        : undefined;
      const mode = lockEntry?.locked === false
        ? "free"
        : (tabMode ?? pageMode);
      if (mode !== "max" && mode !== "pro" && lockEntry?.locked !== true) return null;
      const locked = mode === "free" ? false
        : mode === "pro" ? !hasProAccess
        : !isMax;
      if (!locked) return null;
      // defaultMaxBadge is MAX-branded — only applies to MAX-tier locks.
      // PRO-locked pages fall back to the PRO default badge.
      const defaultBadge: PageBadgeConfig = mode === "max"
        ? ((sidebarGates as EffectiveGates).defaultMaxBadge ?? { label: "MAX", color: "purple" })
        : { label: "PRO", color: "amber" };
      if (lockEntry?.badge) return { ...defaultBadge, ...lockEntry.badge };
      return defaultBadge;
    },
    [planLoading, gatesLoading, sidebarGates, hasProAccess, isMax],
  );

  const selectedGuild = guildId ? guilds.find(g => g.id === guildId) : undefined;

  // isDiscordMode = true only when a valid guild is in the URL
  const isDiscordMode = Boolean(guildId);

  // isBotInGuild: if we have loaded guilds, check properly.
  // Guilds where hasBot is unknown (undefined) are treated as having the bot.
  const isBotInGuild = guilds.length > 0
    ? (selectedGuild ? selectedGuild.hasBot !== false : !!guildId)
    : !!guildId;

  const getInitials = (name: string) =>
    name?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "?";

  const handleLogout = () => {
    clearSession();
    window.location.href = "/home";
  };

  const handleGuildSelect = (value: string) => {
    const currentSession = getSession();
    if (!currentSession) return;
    if (value === "none") {
      delete currentSession.selectedGuildId;
      localStorage.setItem("auth_session", JSON.stringify(currentSession));
      window.dispatchEvent(new CustomEvent("guilds-changed"));
      window.dispatchEvent(new CustomEvent("dashboard-mode-change"));
      setLocation("/dashboard");
      return;
    }
    if (value === "admin") {
      currentSession.selectedGuildId = "__admin__";
      localStorage.setItem("auth_session", JSON.stringify(currentSession));
      window.dispatchEvent(new CustomEvent("guilds-changed"));
      window.dispatchEvent(new CustomEvent("dashboard-mode-change"));
      setLocation("/admin?tab=overview");
      return;
    }
    const guild = guilds.find(g => g.id === value);
    if (guild && !guild.hasBot) {
      const inviteUrl = `https://discord.com/api/oauth2/authorize?client_id=1268503538523181101&permissions=8&scope=bot%20applications.commands&guild_id=${value}&disable_guild_select=true`;
      window.open(inviteUrl, "_blank");
    }
    currentSession.selectedGuildId = value;
    localStorage.setItem("auth_session", JSON.stringify(currentSession));
    window.dispatchEvent(new CustomEvent("guilds-changed"));
    window.dispatchEvent(new CustomEvent("dashboard-mode-change"));
    setLocation(`/dashboard/${value}/overview`);
  };

  // ── Navigation data (data layer lives in sidebar/navData.tsx) ──────
  // Subscribing here re-renders the sidebar (and rebuilds the nav) the
  // moment an admin-agent chat is created / appended / deleted.
  useAgentChatsVersion();
  useUserAgentChatsVersion(); // keeps the hidden AGENT category live (new chats appear instantly)
  const built = buildNavData({ lang, guildId, isAdminMode, isAdmin, adminCheckDone, userDiscordId: user?.discordId ?? null });
  const discordCategories = filterNavByPermissions(built.discordCategories, {
    isFullAccess,
    permsLoading,
    canView,
    canManage,
    // The Permissions page is owner-only (server owner or platform admin).
    isOwner: isOwner || isGlobalAdmin,
  });
  const personalCategories = built.personalCategories;

  const avatarSrc =
    user?.avatar && user?.discordId
      ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
      : undefined;

  const userBanner =
    user?.banner && user?.discordId
      ? `https://cdn.discordapp.com/banners/${user.discordId}/${user.banner}${user.banner.startsWith("a_") ? ".gif" : ".png"}?size=600`
      : undefined;

  const selectedGuildBanner =
    isDiscordMode && selectedGuild?.banner
      ? `https://cdn.discordapp.com/banners/${selectedGuild.id}/${selectedGuild.banner}${selectedGuild.banner.startsWith("a_") ? ".gif" : ".png"}?size=600`
      : undefined;

  const bannerGuildIcon =
    isDiscordMode && selectedGuild?.icon
      ? `https://cdn.discordapp.com/icons/${selectedGuild.id}/${selectedGuild.icon}.png`
      : undefined;

  const displayBanner = isDiscordMode ? (selectedGuildBanner || bannerGuildIcon) : userBanner;
  const displayAvatar = isDiscordMode ? bannerGuildIcon : avatarSrc;

  const displayName = isDiscordMode && selectedGuild
    ? selectedGuild.name
    : isAdminMode
      ? (lang === "ar" ? "لوحة الأدمن" : "Admin Panel")
      : user?.username || "User";
  const displayTag = isDiscordMode && selectedGuild
    ? lang === "ar" ? "سيرفر Discord" : "Discord Server"
    : isAdminMode
      ? lang === "ar" ? "صلاحيات إدارية" : "Global administration"
      : lang === "ar" ? "حسابك الشخصي" : "Personal Account";

  const categories = isDiscordMode ? discordCategories : personalCategories;

  return (
    <>
    <aside
      data-ui-transparent={uiPrefs.transparentSidebar ? "true" : undefined}
      className="flex flex-col h-full w-64 select-none overflow-hidden my-0 mr-3 rtl:mr-0 rtl:ml-3 rounded-r-3xl rtl:rounded-r-none rtl:rounded-l-3xl"
      style={{
        /* A step darker than the page background — the sidebar recedes toward
           black (dark theme) / a soft gray (light theme) so the content
           column clearly leads, with the border providing glass separation.
           The Settings → Transparent Sidebar pref overrides this via CSS. */
        background: theme.isDark ? "#0A0B0D" : "#F1F2F4",
        border: `1px solid ${theme.isDark ? "rgba(255,255,255,0.08)" : "rgba(17,24,39,0.12)"}`,
        borderLeft: lang === "ar" ? undefined : "none",
        borderRight: lang === "ar" ? "none" : undefined,
      }}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      {/* ── Unified Server / Account Selector Header ── */}
      <ServerSelector
        guilds={guilds}
        selectedGuildId={guildId || undefined}
        user={user}
        lang={lang}
        onSelect={handleGuildSelect}
        theme={theme}
        isDiscordMode={isDiscordMode}
        isAdminMode={isAdminMode}
        isAdmin={isAdmin && adminCheckDone}
        displayBanner={displayBanner}
        displayAvatar={displayAvatar}
        displayName={displayName}
        displayTag={displayTag}
        onOpenSettings={() => { setShowSettings(true); onCloseSidebar?.(); }}
      />

      {/* ── Glassmorphism Divider ── */}
      <div className="mx-4 mb-2">
        <div 
          className="h-[2px] rounded-full"
          style={{
            background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.1) 15%, rgba(255,255,255,0.1) 85%, transparent 100%)"
          }}
        />
      </div>

      {/* ── Nav ── */}
      <nav className="flex-1 overflow-y-auto px-2 pb-4 pt-1">
        <div className="space-y-0.5">
            <TreeNavigation
              categories={categories}
              location={location}
              search={search}
              onClose={onCloseSidebar}
              isEntryBlocked={isEntryBlocked}
              onBlockedEntryClick={onBlockedEntryClick}
              resolveBadge={resolveBadge}
            />
        </div>
      </nav>

      {/* ── Glassmorphism Footer Divider ── */}
      <div className="mx-4 mt-2 mb-2">
        <div 
          className="h-[2px] rounded-full"
          style={{
            background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 15%, rgba(255,255,255,0.08) 85%, transparent 100%)"
          }}
        />
      </div>

      {/* ── Footer ── */}
      <div
        className="flex-shrink-0 px-2 pb-4 pt-1 transition-colors duration-200"
      >
        {/* Admin gate-preview indicator — never show when the preview is off. */}
        {gatePreviewTier && (
          <button
            onClick={() => setGatePreview(null)}
            title={lang === "ar" ? "إيقاف معاينة القيود" : "Turn off gates preview"}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 mb-2 rounded-xl border text-[11px] font-bold transition-all"
            style={{
              background: "rgba(139,92,246,0.12)",
              borderColor: "rgba(139,92,246,0.4)",
              color: "#A78BFA",
            }}
          >
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#A78BFA" }} />
              {lang === "ar" ? "معاينة القيود: " : "Gates preview: "}
              {gatePreviewTier.toUpperCase()}
            </span>
            <span aria-hidden>×</span>
          </button>
        )}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-[9px] rounded-xl transition-all duration-200"
          style={{ color: theme.text }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.08)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
        >
          <span
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          >
            <IconLogout />
          </span>
          <span className="text-[13px] font-semibold">
            {lang === "ar" ? "تسجيل الخروج" : "Sign out"}
          </span>
        </button>
      </div>
    </aside>

    {createPortal(
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            /* z-[9996]: sits ABOVE the mobile drawer (z-[9995]) so the sheet
               never flashes behind the sliding-out sidebar when opened from
               the gear — that stacking conflict was the visible "glitch".
               Still below the tour (9998) and toasts (10010). */
            className="fixed inset-0 z-[9996] flex items-end justify-center"
            style={{ background: "rgba(0,0,0,0.5)" }}
            onClick={(e) => { if (e.target === e.currentTarget) setShowSettings(false); }}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{
                y: "100%",
                transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] },
              }}
              transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
              className="w-full sm:max-w-[420px] h-[70vh] shadow-2xl flex flex-col"
              style={{
                background: "hsl(var(--card))",
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
                boxShadow: "0 -8px 40px rgba(0,0,0,0.1)",
              }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-center pt-3 pb-1 shrink-0">
                <div className="w-9 h-1 rounded-full" style={{ background: "hsl(var(--card-border))" }} />
              </div>
              <div className="flex-1 min-h-0">
                <SettingsPage onClose={() => setShowSettings(false)} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    )}
    </>
  );
}
