import { useLocation, useSearch, Link } from "wouter";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getSession, clearSession } from "@/lib/auth";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  ChevronDown, Check,
  UserPlus, Image as ImageIcon, LogOut, Bell, Zap,
  SlidersHorizontal, Hash, ListChecks, Filter, LayoutGrid, HeartPulse,
  LayoutPanelLeft, Inbox, BarChart3,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import SettingsPage from "@/pages/Settings";
import { usePermissions } from "@/hooks/use-permissions";

// 3D Glass icon colors
const WHITE = "#ffffff";
const GLASS_STROKE = "rgba(255, 255, 255, 0.6)";  // Semi-transparent stroke
const GLASS_FILL = "rgba(255, 255, 255, 0.12)";   // Glass fill
const GLASS_SHADOW = "rgba(0, 0, 0, 0.15)";       // 3D shadow

// Alias for compatibility
const DUO_PRIMARY = WHITE;
const DUO_SECONDARY = GLASS_STROKE;
const DUO_ACCENT = GLASS_FILL;

// Convert hex to rgba
function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Duo-style icon wrapper - applies duotone effect
function DuoIcon({ children, active }: { children: React.ReactNode; active?: boolean }) {
  const primaryColor = active ? "#ffffff" : DUO_PRIMARY;
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      {children}
    </svg>
  );
}

// A single sidebar entry. A leaf is a plain link; an entry with `children`
// renders as a nested collapsible group (each child is itself a NavEntry).
type NavIcon = (p: { active?: boolean }) => React.ReactNode;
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
  children?: NavEntry[];
}
// Brand color as CSS variable — use in inline styles (div backgrounds, borders, text)
const BRAND = "hsl(var(--brand))";
// Keep ORANGE pointing to BRAND for all non-SVG inline style uses
const ORANGE = BRAND;
// Hex equivalent of --brand (215 100% 50%) for SVG fill/stroke with alpha suffixes
// e.g. `${ORANGE_HEX}40`. Keep in sync with index.css --brand.
const ORANGE_HEX = "#ffffff";
const YOUTUBE = "#FF0000";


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
  const urlTab = urlQs ? new URLSearchParams(urlQs).get("tab") : null;
  return tabOf(search) === urlTab;
}
const TIKTOK = "#FE2C55";
const TWITCH = "#9146FF";
const KICK = "#53FC18";

function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!val) return fallback;
  // HSL components (e.g. "0 0% 94%") → wrap in hsl()
  if (/^[\d.%\s]+$/.test(val)) return `hsl(${val})`;
  return val;
}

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

/* ── Custom SVG Icons with Glassmorphism ──────────────────────────── */
// Hook to detect theme
function useIconTheme() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  
  useEffect(() => {
    const checkTheme = () => {
      const isDark = document.documentElement.getAttribute("data-app-theme") === "dark";
      setTheme(isDark ? "dark" : "light");
    };
    checkTheme();
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-app-theme"] });
    return () => observer.disconnect();
  }, []);
  
  return theme;
}

// Glass IconDashboard - Only main shape has glassmorphism
const IconDashboard = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      {/* Glass background on main shape */}
      <rect x="3" y="3" width="8" height="8" rx="2" 
        fill={glassBg} 
        stroke={iconStroke} 
        strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      {/* Other shapes - stroke only */}
      <rect x="13" y="3" width="8" height="5" rx="2" fill="none" stroke={iconStroke} strokeWidth={1.5}/>
      <rect x="3" y="13" width="5" height="8" rx="2" fill="none" stroke={iconStroke} strokeWidth={1.5}/>
      <rect x="10" y="10" width="11" height="11" rx="2" fill="none" stroke={iconStroke} strokeWidth={1.5}/>
    </svg>
  );
};

// Glass IconSetup - Only circle has glassmorphism
const IconSetup = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      {/* Glass circle */}
      <circle cx="12" cy="12" r="9" fill={glassBg} stroke={iconStroke} strokeWidth={1.4}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      <circle cx="12" cy="12" r="3" fill={iconStroke}/>
      <path d="M19.5 9.5l1.5-1.5" stroke={iconStroke} strokeWidth={1.5} strokeLinecap="round"/>
      <path d="M4.5 14.5l-1.5 1.5" stroke={iconStroke} strokeWidth={1.5} strokeLinecap="round"/>
      <path d="M18.5 14.5l1.5 1.5" stroke={iconStroke} strokeWidth={1.5} strokeLinecap="round"/>
    </svg>
  );
};

// Glass IconUsage - Only bars have glassmorphism
const IconUsage = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <rect x="3" y="12" width="4" height="9" rx="1.5" fill={glassBg} stroke={iconStroke} strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <rect x="10" y="7" width="4" height="14" rx="1.5" fill={glassBg} stroke={iconStroke} strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <rect x="17" y="3" width="4" height="18" rx="1.5" fill={glassBg} stroke={iconStroke} strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
    </svg>
  );
};

// Glass IconBilling - Only card has glassmorphism
const IconBilling = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <rect x="2" y="5" width="20" height="14" rx="2.5" fill={glassBg} stroke={iconStroke} strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      <path d="M2 10h20" stroke={iconStroke} strokeWidth={1.5}/>
      <rect x="15" y="13" width="5" height="3" rx="1" fill={iconStroke}/>
    </svg>
  );
};

// Glass IconProtection - Only shield has glassmorphism
const IconProtection = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill={glassBg} stroke={iconStroke} strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      <path d="M9 12l2 2 4-4" stroke={iconStroke} strokeWidth={2} fill="none"/>
    </svg>
  );
};
const IconRollback = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
    <circle cx="12" cy="13" r="7" fill={active ? "rgba(255,255,255,0.12)" : "none"} stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6}/>
    <path d="M12 10v3.5l2.5 1.5" stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M7.5 4.5C8.9 3.6 10.4 3 12 3" stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6} strokeLinecap="round"/>
    <path d="M5.5 6l2-1.5-1.5-2" stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);
const IconTickets = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill={active ? "rgba(255,255,255,0.15)" : "none"} stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="8.5" cy="10" r="1" fill={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"}/>
    <circle cx="12" cy="10" r="1" fill={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"}/>
    <circle cx="15.5" cy="10" r="1" fill={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"}/>
  </svg>
);
const IconTempVoice = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
    <rect x="9" y="2" width="6" height="11" rx="3" fill={active ? "rgba(255,255,255,0.2)" : "none"} stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6}/>
    <path d="M5 10a7 7 0 0 0 14 0M12 17v4" stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6} strokeLinecap="round"/>
  </svg>
);
const IconScheduler = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
    <circle cx="12" cy="13" r="8" fill={active ? "rgba(255,255,255,0.15)" : "none"} stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6}/>
    <path d="M12 9v4l2.5 2M9 2h6" stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6} strokeLinecap="round"/>
  </svg>
);
const IconLevels = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
    <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" fill={active ? "rgba(255,255,255,0.15)" : "none"} stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M9 14l1.5 1.5L15 10" stroke={active ? (typeof document !== "undefined" && document.documentElement.getAttribute("data-app-theme") === "dark" ? "#ffffff" : "#111111") : "currentColor"} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);
// Glass Orange IconHome - Glass with gradient fills
// Glass IconHome - Only house has glassmorphism
const IconHome = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" 
        fill={glassBg} 
        stroke={iconStroke} 
        strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      <path d="M9 21V13h6v8" fill="none" stroke={iconStroke} strokeWidth={1.5}/>
    </svg>
  );
};

// Glass IconMembership - Only card has glassmorphism
const IconMembership = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <rect x="2" y="5" width="20" height="14" rx="3" 
        fill={glassBg} 
        stroke={iconStroke} 
        strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      <path d="M2 10h20" stroke={iconStroke} strokeWidth={1.5}/>
      <rect x="5" y="13" width="4" height="3" rx="0.5" fill={iconStroke}/>
    </svg>
  );
};

// IconLogout - Simple Red Icon
const IconLogout = () => {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" stroke="#EF4444" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
      <polyline points="16 17 21 12 16 7" stroke="#EF4444" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
      <line x1="21" y1="12" x2="9" y2="12" stroke="#EF4444" strokeWidth="1.7" strokeLinecap="round"/>
    </svg>
  );
};
// IconAutoRole - Glassmorphism
const IconAutoRole = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <circle cx="9" cy="7" r="3" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <path d="M3 20c0-3.3 2.7-6 6-6" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" fill="none"/>
      <path d="M16 11l1.5 1.5L21 9" stroke={iconStroke} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <circle cx="18" cy="13" r="4" fill={glassBg} stroke={iconStroke} strokeWidth={1.5}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
    </svg>
  );
};

// IconBotProfile - Glassmorphism
const IconBotProfile = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <circle cx="12" cy="8" r="4" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <rect x="3" y="18" width="18" height="4" rx="2" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <path d="M6 18c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" fill="none"/>
      <path d="M14 5.5c.5.5 1 1.5 1 2.5" stroke={iconStroke} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity="0.6"/>
      <path d="M17 4c1 1 1.5 2.5 1.5 4" stroke={iconStroke} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity="0.35"/>
    </svg>
  );
};

// IconCharacterAI - Glassmorphism
const IconCharacterAI = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <circle cx="12" cy="9" r="4" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <path d="M9 9h6M10 7.5h4" stroke={iconStroke} strokeWidth={1.3} strokeLinecap="round" fill="none" opacity="0.6"/>
      <path d="M5 19c0-3.3 3.1-6 7-6s7 2.7 7 6" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" fill="none"/>
      <path d="M17 3l1 2M19 2l-1.5 2.5" stroke={iconStroke} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity="0.5"/>
      <circle cx="19.5" cy="5.5" r="1" fill={iconStroke} opacity="0.5"/>
    </svg>
  );
};

// IconCustomActions - Glassmorphism
const IconCustomActions = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <rect x="3" y="5" width="18" height="14" rx="3" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      <rect x="6" y="9" width="4" height="3" rx="1" fill={iconStroke} stroke="none" opacity="0.8"/>
      <rect x="11" y="9" width="4" height="3" rx="1" fill={iconStroke} stroke="none" opacity="0.5"/>
      <path d="M9 15h6" stroke={iconStroke} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity="0.6"/>
    </svg>
  );
};

// IconWelcome - Glassmorphism
const IconWelcome = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill={glassBg} stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <circle cx="9" cy="7" r="4" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M20 8l1.5 1.5L23 8" stroke={iconStroke} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </svg>
  );
};

// IconYouTube - Glassmorphism
const IconYouTube = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill={iconStroke}/>
    </svg>
  );
};

// IconTikTok - Glassmorphism
const IconTikTok = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" fill={iconStroke}/>
    </svg>
  );
};

// IconTwitch - Glassmorphism
const IconTwitch = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" fill={iconStroke}/>
    </svg>
  );
};

// IconKick - Glassmorphism
const IconKick = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z" fill={iconStroke}/>
    </svg>
  );
};

// IconPermissions - Glassmorphism
const IconPermissions = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <circle cx="9" cy="8" r="3.5" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <path d="M3 19c0-3.3 2.7-6 6-6 1.2 0 2.3.35 3.2.95" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" fill="none"/>
      <path d="M14 14l4 4 4-5" stroke={iconStroke} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </svg>
  );
};

// IconLogs - Glassmorphism
const IconLogs = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <rect x="3" y="4" width="18" height="16" rx="2" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
      />
      <line x1="7" y1="9" x2="17" y2="9" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round"/>
      <line x1="7" y1="13" x2="17" y2="13" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round"/>
      <line x1="7" y1="17" x2="13" y2="17" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round"/>
    </svg>
  );
};

// IconServerLogs - Glassmorphism
const IconServerLogs = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <rect x="3" y="3" width="18" height="18" rx="2" stroke={iconStroke} strokeWidth={1.6}/>
      <circle cx="8" cy="8" r="1.5" fill={iconStroke}/>
      <circle cx="8" cy="12" r="1.5" fill={iconStroke}/>
      <circle cx="8" cy="16" r="1.5" fill={iconStroke}/>
      <line x1="12" y1="8" x2="17" y2="8" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round"/>
      <line x1="12" y1="12" x2="17" y2="12" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round"/>
      <line x1="12" y1="16" x2="17" y2="16" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round"/>
    </svg>
  );
};

// IconAutoSystems - Glassmorphism
const IconAutoSystems = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const glassBg = theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)";
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <rect x="3" y="3" width="7" height="7" rx="2" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <rect x="14" y="3" width="7" height="7" rx="2" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <rect x="3" y="14" width="7" height="7" rx="2" fill={glassBg} stroke={iconStroke} strokeWidth={1.6}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.1))' }}
      />
      <path d="M14 17.5h7M17.5 14v7" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" fill="none"/>
    </svg>
  );
};

// IconCustomizeMsg - Glassmorphism
const IconCustomizeMsg = ({ active }: { active?: boolean }) => {
  const theme = useIconTheme();
  const stroke = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const iconStroke = active ? (theme === "dark" ? "#ffffff" : "#111111") : stroke;
  
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[14px] h-[14px]">
      <path d="M12 20h9M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" stroke={iconStroke} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
};
// Applications category leaves. Lucide icons inherit `currentColor`, and NavItem's
// wrapper already paints that white when active — same result as the hand-rolled SVGs.
const IconAppPanels = () => <LayoutPanelLeft className="w-[14px] h-[14px]" strokeWidth={1.6} />;
const IconAppSubmissions = () => <Inbox className="w-[14px] h-[14px]" strokeWidth={1.6} />;
const IconAppAnalytics = () => <BarChart3 className="w-[14px] h-[14px]" strokeWidth={1.6} />;

/* ── Nav Item ──────────────────────────────────── */
function NavItem({
  icon, label, href, active, disabled, theme, onClose,
}: {
  icon: ((p: { active?: boolean }) => React.ReactNode) | React.ReactNode;
  label: string;
  href: string;
  active: boolean;
  disabled?: boolean;
  theme: ReturnType<typeof useSidebarTheme>;
  onClose?: () => void;
}) {
const renderedIcon = typeof icon === "function"
    ? (icon as (p: { active?: boolean }) => React.ReactNode)({ active })
    : icon;

  const isDark = document.documentElement.getAttribute("data-app-theme") === "dark";
  const activeColor = isDark ? "#ffffff" : theme.text;

  const content = (
    <>
      <span
        className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg transition-all duration-200"
        style={{
          color: active ? activeColor : disabled ? theme.disabledText : theme.muted,
        }}
      >
        {renderedIcon}
      </span>
      <span
        className="text-[13px] font-semibold tracking-[-0.01em] truncate flex-1"
        style={{ color: active ? activeColor : disabled ? theme.disabledText : theme.text }}
      >
        {label}
      </span>
    </>
  );

  const sharedStyle = {
    // Active state is an edge-only treatment: no filled pill behind the label.
    background: "transparent",
    border: active
      ? isDark
        ? "1px solid rgba(255,255,255,0.46)"
        : "1px solid rgba(17,24,39,0.32)"
      : "1px solid transparent",
    boxShadow: active
      ? isDark
        ? "inset 0 1px 0 rgba(255,255,255,0.2), 0 0 0 1px rgba(255,255,255,0.04)"
        : "inset 0 1px 0 rgba(255,255,255,0.72), 0 0 0 1px rgba(17,24,39,0.04)"
      : "none",
    color: active ? activeColor : disabled ? theme.disabledText : theme.text,
    pointerEvents: (disabled ? "none" : "auto") as React.CSSProperties["pointerEvents"],
    opacity: disabled ? 0.4 : 1,
  };

  // Keep nav surfaces transparent in every state. Active is communicated only
  // by its edge treatment; hover never leaves an inline gray fill behind.
  const sharedEvents = {};

  if (disabled) {
    return (
      <span
        className="flex items-center gap-3 px-3 py-[9px] rounded-xl transition-all duration-200 relative group cursor-not-allowed"
        style={sharedStyle}
        onClick={onClose}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className={`sidebar-nav-item ${active ? "sidebar-nav-item-active" : ""} flex items-center gap-3 px-3 py-[9px] rounded-xl transition-all duration-200 relative group`}
      style={sharedStyle}
      {...sharedEvents}
      onClick={(e) => { onClose?.(); }}
    >
      {content}
    </Link>
  );
}

/* ── Nested collapsible group (a NavEntry that has children) ───── */
function NavGroup({
  entry,
  location,
  search,
  theme,
  onOpenChat,
  onClose,
}: {
  entry: NavEntry;
  location: string;
  search: string;
  theme: ReturnType<typeof useSidebarTheme>;
  onOpenChat?: () => void;
  onClose?: () => void;
}) {
  const children = entry.children ?? [];
  const anyChildActive = children.some((c) => isSectionActive(c.url, location, search));
  const [open, setOpen] = useState(anyChildActive);

  // Keep the group open whenever navigation lands on one of its sections.
  useEffect(() => { if (anyChildActive) setOpen(true); }, [anyChildActive]);

  const Icon = entry.icon;
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          className="w-full flex items-center gap-2 px-2 py-2 rounded-xl transition-all duration-200 relative group"
          style={{
            background: "transparent",
            border: "1px solid transparent",
            color: theme.text,
          }}
        >
          <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-lg" style={{ color: anyChildActive ? (theme.isDark ? "#ffffff" : theme.text) : theme.muted }}>
            {Icon({ active: anyChildActive })}
          </span>
          <span className="text-[11px] font-medium tracking-[-0.01em] truncate flex-1 text-left" style={{ color: theme.text }}>
            {entry.title}
          </span>
          <svg 
            className="w-3 h-3 flex-shrink-0 transition-transform duration-200" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke={theme.muted}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden">
        <div className="relative ml-5 pl-4 space-y-0 mt-0.5">
          {/* Vertical line */}
          <div 
            className="absolute left-[6px] top-0 bottom-1 w-[1px]" 
            style={{ background: "rgba(255,255,255,0.08)" }}
          />
          {children.map((child) => (
            <div 
              key={child.title} 
              className="relative py-[2px] flex items-center"
            >
              {/* Horizontal connector */}
              <div 
                className="absolute left-[6px] top-1/2 w-2 h-[1px] -translate-y-1/2" 
                style={{ background: "rgba(255,255,255,0.08)" }}
              />
              <div className="pl-2.5 flex-1">
                <NavItem
                  icon={child.icon}
                  label={child.title}
                  href={child.url}
                  active={isSectionActive(child.url, location, search)}
                  disabled={child.disabled}
                  theme={theme}
                  onClose={onClose}
                />
              </div>
            </div>
          ))}
          
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/* ── Accordion Category ────────────────────────── */
function AccordionCategory({
  category,
  items,
  location,
  search,
  theme,
  defaultOpen = true,
  onOpenChat,
  onClose,
}: {
  category: string;
  items: NavEntry[];
  location: string;
  search: string;
  theme: ReturnType<typeof useSidebarTheme>;
  defaultOpen?: boolean;
  onOpenChat?: () => void;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(defaultOpen ? undefined : 0);

  useEffect(() => {
    if (!contentRef.current) return;
    if (open) {
      const h = contentRef.current.scrollHeight;
      setHeight(h);
      const t = setTimeout(() => setHeight(undefined), 300);
      return () => clearTimeout(t);
    } else {
      setHeight(contentRef.current.scrollHeight);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setHeight(0));
      });
    }
  }, [open]);

  return (
    <div className="mb-1">
      {/* Category header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-2 py-1 rounded-lg transition-all duration-150 group"
        style={{ color: theme.muted }}
        onMouseEnter={e => (e.currentTarget.style.color = theme.text)}
        onMouseLeave={e => (e.currentTarget.style.color = theme.muted)}
      >
        <span className="text-[10px] font-medium uppercase tracking-[0.08em] flex-1 text-left">
          {category}
        </span>
        <ChevronDown
          className="w-3 h-3 flex-shrink-0 transition-transform duration-200"
          style={{ transform: open ? "rotate(0deg)" : "rotate(-90deg)" }}
        />
      </button>

      {/* Animated items - collapse from top */}
      <div
        ref={contentRef}
        className="overflow-hidden"
        style={{ 
          display: "grid",
          gridTemplateRows: height === 0 ? "0fr" : "1fr",
          transition: "grid-template-rows 0.2s ease-out, opacity 0.15s ease-out",
          opacity: height === 0 ? 0 : 1,
        }}
      >
        <div className="min-h-0">
          <div className="space-y-0.5 pt-0.5">
            {items.map(item =>
              item.children && item.children.length > 0 ? (
                <NavGroup key={item.title} entry={item} location={location} search={search} theme={theme} onOpenChat={onOpenChat} onClose={onClose} />
              ) : (
                <NavItem
                  key={item.title}
                  icon={item.icon}
                  label={item.title}
                  href={item.url}
                  active={
                    item.section
                      ? isSectionActive(item.url, location, search)
                      : isLeafActive(item.url, location)
                  }
                  disabled={item.disabled}
                  theme={theme}
                  onClose={onClose}
                />
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Server Selector ───────────────────────────── */
const BOT_INVITE_URL = (guildId: string) =>
  `https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot&guild_id=${guildId}`;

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
                  color: isAdminMode ? (theme.isDark ? "#111111" : "#ffffff") : undefined,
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
      return cached ? JSON.parse(cached) : [];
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

  // On mobile, close settings when admin option is hidden (non-admin user)
  useEffect(() => {
    if (!isAdmin && showSettings && isMobile) {
      setShowSettings(false);
    }
  }, [isAdmin, showSettings, isMobile]);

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
        setGuilds(JSON.parse(cached));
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

  const { isFullAccess, canView, canManage, isLoading: permsLoading } = usePermissions(guildId || undefined);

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
      const inviteUrl = `https://discord.com/api/oauth2/authorize?client_id=1317358560669208607&permissions=8&scope=bot%20applications.commands&guild_id=${value}&disable_guild_select=true`;
      window.open(inviteUrl, "_blank");
    }
    currentSession.selectedGuildId = value;
    localStorage.setItem("auth_session", JSON.stringify(currentSession));
    window.dispatchEvent(new CustomEvent("guilds-changed"));
    window.dispatchEvent(new CustomEvent("dashboard-mode-change"));
    setLocation(`/dashboard/${value}/overview`);
  };

  const rawDiscordCategories = [
    {
      category: lang === "ar" ? "عام" : "GENERAL",
      items: [
        { title: lang === "ar" ? "نظرة عامة" : "Overview",         url: `/dashboard/${guildId}/overview`,    icon: IconDashboard, requiredPerm: "view_overview" },
        { title: lang === "ar" ? "إعداد السيرفر" : "Server Setup", url: `/dashboard/${guildId}/server-setup`, icon: IconSetup, requiredPerm: "manage_server_setup" },
        { title: lang === "ar" ? "ملف البوت" : "Bot Profile",           url: `/dashboard/${guildId}/botprofile`,  icon: IconBotProfile, requiredPerm: "manage_botprofile" },
        { title: lang === "ar" ? "شخصية الذكاء" : "AI Character",    url: `/dashboard/${guildId}/characterai`, icon: IconCharacterAI, requiredPerm: "manage_character" },
        { title: lang === "ar" ? "الاستخدام" : "Usage",              url: `/dashboard/${guildId}/usage`,       icon: IconUsage, requiredPerm: "view_usage" },
        { title: lang === "ar" ? "الفواتير والاشتراك" : "Billing",   url: `/dashboard/${guildId}/billing`,     icon: IconBilling, requiredPerm: "view_overview" },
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
          children: [
            { title: lang === "ar" ? "الإعدادات العامة" : "General",  url: `/dashboard/${guildId}/server-logs`,                 icon: ({ active }: { active?: boolean }) => <SlidersHorizontal className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />, requiredPerm: "manage_logs" },
            { title: lang === "ar" ? "تحديد القنوات" : "Channels",     url: `/dashboard/${guildId}/server-logs?tab=channels`,    icon: ({ active }: { active?: boolean }) => <Hash className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,              requiredPerm: "manage_logs" },
            { title: lang === "ar" ? "الأحداث" : "Events",             url: `/dashboard/${guildId}/server-logs?tab=events`,      icon: ({ active }: { active?: boolean }) => <ListChecks className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,        requiredPerm: "manage_logs" },
            { title: lang === "ar" ? "الاستثناءات" : "Ignore Lists",   url: `/dashboard/${guildId}/server-logs?tab=ignores`,     icon: ({ active }: { active?: boolean }) => <Filter className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,            requiredPerm: "manage_logs" },
            { title: lang === "ar" ? "القوالب الجاهزة" : "Presets",    url: `/dashboard/${guildId}/server-logs?tab=presets`,     icon: ({ active }: { active?: boolean }) => <LayoutGrid className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,        requiredPerm: "manage_logs" },
            { title: lang === "ar" ? "حالة النظام" : "Diagnostics",    url: `/dashboard/${guildId}/server-logs?tab=health`,      icon: ({ active }: { active?: boolean }) => <HeartPulse className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,        requiredPerm: "manage_logs" },
          ],
        },
        { title: lang === "ar" ? "الحماية" : "Protection",                  url: `/dashboard/${guildId}/protection`,      icon: IconProtection, requiredPerm: "manage_protection" },
        { title: lang === "ar" ? "نسخ احتياطي" : "Rollback",               url: `/dashboard/${guildId}/rollback`,         icon: IconRollback, requiredPerm: "manage_rollback" },
        { title: lang === "ar" ? "إدارة الصلاحيات" : "Permissions",       url: `/dashboard/${guildId}/permissions`,      icon: IconPermissions, requiredPerm: "manage_permissions" },
      ],
    },
    {
      category: lang === "ar" ? "التفاعل والأنظمة" : "ENGAGEMENT",
      items: [
        { title: lang === "ar" ? "نظام المستويات" : "Leveling",             url: `/dashboard/${guildId}/levels`,           icon: IconLevels, requiredPerm: "manage_levels" },
        {
          title: lang === "ar" ? "إعدادات الترحيب" : "Welcome Settings",
          url: `/dashboard/${guildId}/welcome`,
          icon: IconWelcome,
          requiredPerm: "manage_welcome",
          children: [
            { title: lang === "ar" ? "الترحيب" : "Welcome",   url: `/dashboard/${guildId}/welcome`,               icon: ({ active }: { active?: boolean }) => <UserPlus className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,  requiredPerm: "manage_welcome" },
            { title: lang === "ar" ? "الصورة" : "Image",       url: `/dashboard/${guildId}/welcome?tab=image`,    icon: ({ active }: { active?: boolean }) => <ImageIcon className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />, requiredPerm: "manage_welcome" },
            { title: lang === "ar" ? "المغادرة" : "Goodbye",   url: `/dashboard/${guildId}/welcome?tab=goodbye`,  icon: ({ active }: { active?: boolean }) => <LogOut className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,    requiredPerm: "manage_welcome" },
            { title: "Greet",                                   url: `/dashboard/${guildId}/welcome?tab=greet`,    icon: ({ active }: { active?: boolean }) => <Bell className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,      requiredPerm: "manage_welcome" },
            { title: "Boost",                                   url: `/dashboard/${guildId}/welcome?tab=boost`,    icon: ({ active }: { active?: boolean }) => <Zap className="w-4 h-4" style={{ color: active ? ORANGE : undefined }} />,       requiredPerm: "manage_welcome" },
          ],
        },
        { title: lang === "ar" ? "الرتب التلقائية" : "Auto Role",          url: `/dashboard/${guildId}/autorole`,         icon: IconAutoRole, requiredPerm: "manage_autorole" },
        { title: lang === "ar" ? "الأنظمة التلقائية" : "Auto Systems",    url: `/dashboard/${guildId}/auto-systems`,     icon: IconAutoSystems,   requiredPerm: "manage_auto_systems" },
        { title: lang === "ar" ? "تخصيص الرسائل" : "Customize Messages", url: `/dashboard/${guildId}/customize-msg`,    icon: IconCustomizeMsg,  requiredPerm: "manage_custom_messages" },
      ],
    },
    {
      category: lang === "ar" ? "الأدوات والخدمات" : "UTILITIES",
      items: [
        { title: lang === "ar" ? "نظام التذاكر" : "Tickets",                url: `/dashboard/${guildId}/tickets`,          icon: IconTickets, requiredPerm: "manage_tickets" },
        { title: lang === "ar" ? "الرومات المؤقتة" : "Temp Voice",          url: `/dashboard/${guildId}/tempvoice`,        icon: IconTempVoice, requiredPerm: "manage_tempvoice" },
        { title: lang === "ar" ? "جدولة المهام" : "Task Scheduler",         url: `/dashboard/${guildId}/scheduler`,        icon: IconScheduler, requiredPerm: "manage_scheduler" },
        { title: lang === "ar" ? "الإجراءات المخصصة" : "Custom Actions",  url: `/dashboard/${guildId}/custom-actions`,   icon: IconCustomActions, requiredPerm: "manage_custom_actions" },
      ],
    },
    // Applications is its own top-level category: one page, three sub-pages
    // addressed by `?tab=`. `section: true` makes each leaf match on the tab
    // param, so exactly one of the three highlights at a time.
    {
      category: lang === "ar" ? "التقديمات" : "APPLICATIONS",
      items: [
        { title: lang === "ar" ? "اللوحات" : "Panels",           url: `/dashboard/${guildId}/applications`,                   icon: IconAppPanels,      section: true, requiredPerm: "manage_applications" },
        { title: lang === "ar" ? "الطلبات" : "Submissions",      url: `/dashboard/${guildId}/applications?tab=submissions`,   icon: IconAppSubmissions, section: true, requiredPerm: "manage_applications" },
        { title: lang === "ar" ? "الإحصائيات" : "Analytics",     url: `/dashboard/${guildId}/applications?tab=analytics`,     icon: IconAppAnalytics,   section: true, requiredPerm: "manage_applications" },
      ],
    },
    {
      category: lang === "ar" ? "ستريمنغ" : "STREAMING",
      items: [
        { title: "YouTube",   url: `/dashboard/${guildId}/youtube`,   icon: IconYouTube, requiredPerm: "manage_notifications" },
        { title: "TikTok",    url: `/dashboard/${guildId}/tiktok`,    icon: IconTikTok, requiredPerm: "manage_notifications" },
        { title: "Twitch",    url: `/dashboard/${guildId}/twitch`,    icon: IconTwitch, requiredPerm: "manage_notifications" },
        { title: "Kick",      url: `/dashboard/${guildId}/kick`,      icon: IconKick, requiredPerm: "manage_notifications" },
      ],
    },
  ];

  // Filter each category's items by the user's permissions. Full-access users
  // (owner / Discord admin) see everything. While permissions are still loading
  // we optimistically show all items to avoid a flash of an empty sidebar.
  // Groups (items with children) filter their children too and drop out when
  // every child is hidden.
  const canSee = (perm?: string) => isFullAccess || permsLoading || canView(perm) || canManage(perm);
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

  const discordCategories = rawDiscordCategories
    .map((cat) => ({ ...cat, items: filterEntries(cat.items as NavEntry[]) }))
    .filter((cat) => cat.items.length > 0);

  const personalCategories = [
    {
      category: lang === "ar" ? "الرئيسية" : "MAIN",
      items: [
        { title: lang === "ar" ? "الرئيسية" : "Dashboard",        url: "/dashboard",            icon: IconHome },
        { title: lang === "ar" ? "عضوية السيرفر" : "Membership",  url: "/dashboard/membership", icon: IconMembership },
      ],
    },
    // Admin Panel nav items are only shown when the user has explicitly
    // switched to admin mode via the sidebar's Switch Account dropdown.
    ...(isAdminMode && isAdmin && adminCheckDone ? [{
      category: lang === "ar" ? "لوحة الأدمن" : "ADMIN PANEL",
      items: [
        { title: lang === "ar" ? "نظرة عامة" : "Overview",          url: "/admin?tab=overview",       icon: IconDashboard,    section: true },
        { title: lang === "ar" ? "حالة النماذج" : "Model Status",  url: "/admin?tab=models",         icon: IconUsage,        section: true },
        { title: lang === "ar" ? "سجل النماذج" : "Model Registry", url: "/admin?tab=registry",       icon: IconSetup,        section: true },
        { title: lang === "ar" ? "المزودون" : "AI Providers",      url: "/admin?tab=providers",      icon: IconProtection,   section: true },
        { title: lang === "ar" ? "عقد لافالين" : "Lavalink Nodes",url: "/admin?tab=lavalink",       icon: IconTempVoice,    section: true },
        { title: lang === "ar" ? "الخطط والحدود" : "Plans",       url: "/admin?tab=plans",          icon: IconLevels,       section: true },
        { title: lang === "ar" ? "التسعير" : "Pricing",            url: "/admin?tab=pricing",        icon: IconBilling,      section: true },
        { title: lang === "ar" ? "أكواد الخصم" : "Discount Codes",url: "/admin?tab=discounts",      icon: IconTickets,      section: true },
        { title: lang === "ar" ? "تكوين الفوترة" : "Billing Config",url: "/admin?tab=billing-config", icon: IconHome,         section: true },
        { title: lang === "ar" ? "السيرفرات" : "Guilds",          url: "/admin?tab=guilds",         icon: IconDashboard,    section: true },
        { title: lang === "ar" ? "أكواد الاشتراكات" : "Sub Codes",url: "/admin?tab=codes",          icon: IconTickets,      section: true },
        { title: lang === "ar" ? "المستخدمين" : "Users",          url: "/admin?tab=users",          icon: IconMembership,   section: true },
        { title: lang === "ar" ? "قائمة الحظر" : "Bans",          url: "/admin?tab=bans",           icon: IconProtection,   section: true },
        { title: lang === "ar" ? "سجل الرقابة" : "Audit Logs",    url: "/admin?tab=logs",           icon: IconLogs,         section: true },
        { title: lang === "ar" ? "إعدادات البوت" : "Bot Config",  url: "/admin?tab=config",         icon: IconSetup,        section: true },
      ],
    }] : []),
  ];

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
      className="flex flex-col h-full w-64 select-none overflow-hidden my-0 mr-3 rtl:mr-0 rtl:ml-3 rounded-r-3xl rtl:rounded-r-none rtl:rounded-l-3xl"
      style={{
        background: theme.isDark
          ? "linear-gradient(180deg, hsl(0 0% 8%) 0%, hsl(0 0% 5%) 100%)"
          : "linear-gradient(180deg, hsl(0 0% 100%) 0%, hsl(0 0% 97%) 100%)",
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
          {categories.map((cat, i) => (
            <AccordionCategory
              key={cat.category}
              category={cat.category}
              items={cat.items}
              location={location}
              search={search}
              theme={theme}
              defaultOpen={true}
              onOpenChat={onOpenChat}
              onClose={onCloseSidebar}
            />
          ))}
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
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[70] flex items-end justify-center"
            style={{ background: "rgba(0,0,0,0.5)" }}
            onClick={(e) => { if (e.target === e.currentTarget) setShowSettings(false); }}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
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
