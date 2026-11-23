import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  CreditCard,
  Globe,
  Sun,
  Moon,
  LogOut,
  Check,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getSession, clearSession, type User } from "@/lib/auth";

/* ── UserMenu ────────────────────────────────────────────────────────
   ReUI c-dropdown-menu-5 inspired avatar menu, re-imagined as a quiet
   glassmorphism panel that picks up the page's own surface colour.

   • Trigger  = ONLY the user's avatar picture (no frame pill, no name,
     no chevron) — a soft hover halo is the sole affordance.
   • Panel    = frosted glass, theme-aware (dark glass on dark theme,
     light glass on light theme). Position is ANCHORED PHYSICALLY by
     measuring the trigger against the viewport on every open — so the
     panel always opens straight under the avatar, extending toward
     the screen centre, and can NEVER fall off-screen regardless of
     page direction (rtl/ltr) or the menu language.
   • Items    = Dashboard · Pricing · Language (عربي/English/Français,
     expandable group) · Theme (Dark/Light, expandable group) · Logout.
     The selected option carries a leading Check mark.

   Self-contained: reads the session itself, so pages only pass a
   navigate callback.                                              */

const EASE = [0.23, 1, 0.32, 1] as const;

const PANEL_W = 256; /* w-64 — keep in sync with the class below */

/* glass tokens per app theme */
const GLASS = {
  dark: {
    panel: "rgba(18,18,22,0.72)",
    border: "rgba(255,255,255,0.10)",
    shadow: "0 18px 50px rgba(0,0,0,0.45), 0 2px 10px rgba(0,0,0,0.30)",
  },
  light: {
    panel: "rgba(255,255,255,0.86)",
    border: "rgba(0,0,0,0.10)",
    shadow: "0 18px 50px rgba(0,0,0,0.16), 0 2px 10px rgba(0,0,0,0.08)",
  },
} as const;

type Props = {
  navigate?: (path: string) => void;
  className?: string;
};

const LANGS = [
  { key: "ar", label: "عربي" },
  { key: "en", label: "English" },
  { key: "fr", label: "Français" },
] as const;

export function UserMenu({ navigate, className }: Props) {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [avatar, setAvatar] = useState("");
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const [theme, setTheme] = useState<"dark" | "light">(
    () => (localStorage.getItem("app-theme") as "dark" | "light") || "dark",
  );
  /* physical anchor: which edge of the trigger the panel hugs */
  const [anchor, setAnchor] = useState<"left" | "right">("right");
  /* which option group is expanded (null = both collapsed) */
  const [expanded, setExpanded] = useState<null | "lang" | "theme">(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const dark = theme === "dark";
  const g = dark ? GLASS.dark : GLASS.light;

  /* session — read once (header identity never changes mid-page) */
  useEffect(() => {
    const s = getSession();
    const u = s?.user ?? null;
    setUser(u);
    const id = u?.discordId || u?.id || "0";
    setAvatar(
      u?.avatar
        ? `https://cdn.discordapp.com/avatars/${id}/${u.avatar}.png?size=64`
        : `https://cdn.discordapp.com/embed/avatars/${parseInt(id, 10) % 5 || 0}.png`,
    );
  }, []);

  /* ── physical anchoring: always under the avatar, never off-screen ── */
  const measureAnchor = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const centre = r.left + r.width / 2;
    const fitsRight = r.left + PANEL_W <= vw - 8; /* opens left→right  */
    const fitsLeft = r.right - PANEL_W >= 8; /* opens right→left */
    if (centre <= vw / 2) setAnchor(fitsRight ? "left" : "right");
    else setAnchor(fitsLeft ? "right" : "left");
  }, []);

  /* follow global theme/language changes coming from other surfaces */
  useEffect(() => {
    const onTheme = (e: Event) =>
      setTheme(((e as CustomEvent).detail?.theme as "dark" | "light") || "dark");
    const onLang = (e: Event) => {
      setLang(((e as CustomEvent).detail?.lang as string) || "en");
      /* page direction may flip with the language — re-anchor if open */
      measureAnchor();
    };
    window.addEventListener("app-theme-change", onTheme);
    window.addEventListener("lang-change", onLang);
    return () => {
      window.removeEventListener("app-theme-change", onTheme);
      window.removeEventListener("lang-change", onLang);
    };
  }, [measureAnchor]);

  /* re-anchor on resize / orientation change while open */
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", measureAnchor);
    return () => window.removeEventListener("resize", measureAnchor);
  }, [open, measureAnchor]);

  /* collapse option groups whenever the menu closes */
  useEffect(() => {
    if (!open) setExpanded(null);
  }, [open]);

  /* outside click + escape */
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (path: string) => {
    setOpen(false);
    if (navigate) navigate(path);
    else window.location.href = path;
  };

  const setLangNext = (next: string) => {
    setLang(next);
    localStorage.setItem("ui-lang", next);
    window.dispatchEvent(new CustomEvent("lang-change", { detail: { lang: next } }));
  };

  const setThemeNext = (next: "dark" | "light") => {
    setTheme(next);
    if (next === "dark")
      document.documentElement.setAttribute("data-app-theme", "dark");
    else document.documentElement.removeAttribute("data-app-theme");
    localStorage.setItem("app-theme", next);
    window.dispatchEvent(new CustomEvent("app-theme-change", { detail: { theme: next } }));
  };

  const logout = () => {
    setOpen(false);
    clearSession();
    window.location.href = "/";
  };

  const L = (ar: string, en: string) => (lang === "ar" ? ar : en);

  /* theme-paired class helpers */
  const hoverRow = dark
    ? "text-white/80 hover:bg-white/[0.07] hover:text-white"
    : "text-black/75 hover:bg-black/[0.05] hover:text-black";
  const tile = dark
    ? "border-white/[0.08] bg-white/[0.04] group-hover/row:border-white/[0.14] group-hover/row:bg-white/[0.09]"
    : "border-black/[0.08] bg-black/[0.04] group-hover/row:border-black/[0.14] group-hover/row:bg-black/[0.06]";
  const tileStatic = dark
    ? "border-white/[0.08] bg-white/[0.04]"
    : "border-black/[0.08] bg-black/[0.04]";
  const tileOpen = dark
    ? "border-white/[0.14] bg-white/[0.09]"
    : "border-black/[0.14] bg-black/[0.06]";
  const optHover = dark ? "hover:bg-white/[0.06]" : "hover:bg-black/[0.05]";
  const divider = dark ? "bg-white/[0.08]" : "bg-black/[0.08]";
  const strong = dark ? "text-white" : "text-black";

  const Row = ({
    icon: Icon,
    label,
    onClick,
    danger,
  }: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    onClick: () => void;
    danger?: boolean;
  }) => (
    <button
      onClick={onClick}
      className={cn(
        "group/row flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13px] font-medium outline-none transition-colors",
        "focus-visible:ring-1 focus-visible:ring-current/40",
        danger
          ? dark
            ? "text-red-400 hover:bg-red-500/10"
            : "text-red-600 hover:bg-red-500/10"
          : hoverRow,
      )}
    >
      <span
        className={cn(
          "grid h-7 w-7 place-items-center rounded-lg border transition-colors",
          danger
            ? dark
              ? "border-red-400/20 bg-red-500/5 group-hover/row:border-red-400/30 group-hover/row:bg-red-500/10"
              : "border-red-500/20 bg-red-500/5 group-hover/row:border-red-500/30 group-hover/row:bg-red-500/10"
            : tile,
        )}
      >
        <Icon className="h-3.5 w-3.5 opacity-80" />
      </span>
      {label}
    </button>
  );

  /* expandable group header — shows the current value on the far side */
  const GroupRow = ({
    icon: Icon,
    label,
    value,
    section,
  }: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    value: string;
    section: "lang" | "theme";
  }) => {
    const isOpen = expanded === section;
    return (
      <button
        onClick={() => setExpanded(isOpen ? null : section)}
        aria-expanded={isOpen}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13px] font-medium outline-none transition-colors",
          hoverRow,
        )}
      >
        <span
          className={cn(
            "grid h-7 w-7 place-items-center rounded-lg border transition-colors",
            isOpen ? tileOpen : tileStatic,
          )}
        >
          <Icon className="h-3.5 w-3.5 opacity-80" />
        </span>
        {label}
        <span className={cn("ms-auto flex items-center gap-1 text-[11px] font-semibold", dark ? "text-white/45" : "text-black/45")}>
          {value}
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 transition-transform duration-200",
              isOpen && "rotate-180",
            )}
          />
        </span>
      </button>
    );
  };

  /* selectable option — leading Check marks the active choice */
  const OptionRow = ({
    active,
    label,
    onClick,
  }: {
    active: boolean;
    label: string;
    onClick: () => void;
  }) => (
    <button
      onClick={onClick}
      role="menuitemradio"
      aria-checked={active}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-[10px] py-2 ps-[1.75rem] pe-3 text-[13px] font-medium transition-colors",
        optHover,
        active ? strong : dark ? "text-white/55" : "text-black/55",
      )}
    >
      <Check
        className={cn(
          "h-3.5 w-3.5 shrink-0 transition-opacity duration-150",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      {label}
    </button>
  );

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {/* ── trigger: ONLY the avatar picture ── */}
      <button
        onClick={() => {
          if (!open) measureAnchor();
          setOpen((o) => !o);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={user?.username || "Account"}
        className={cn(
          "group relative block rounded-full outline-none transition-transform duration-200",
          "hover:scale-[1.06] active:scale-[0.97]",
          "focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
        )}
      >
        <img
          src={avatar}
          alt={user?.username || "avatar"}
          className="h-10 w-10 rounded-full object-cover"
          draggable={false}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src =
              "https://cdn.discordapp.com/embed/avatars/0.png";
          }}
        />
        {/* soft halo that fades in on hover / open — the only affordance */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute -inset-[3px] rounded-full ring-1 transition-opacity duration-200",
            dark ? "ring-white/40" : "ring-black/30",
            open ? "opacity-100" : "opacity-0 group-hover:opacity-70",
          )}
        />
      </button>

      {/* ── glass panel — physically anchored under the avatar ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            dir={lang === "ar" ? "rtl" : "ltr"}
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.18, ease: EASE }}
            className={cn(
              "absolute top-full z-[80] mt-3 w-64 max-w-[calc(100vw-1rem)] origin-top overflow-hidden rounded-2xl p-1.5",
              anchor === "left" ? "left-0" : "right-0",
            )}
            style={{
              background: g.panel,
              border: `1px solid ${g.border}`,
              boxShadow: g.shadow,
              backdropFilter: "blur(22px) saturate(1.5)",
              WebkitBackdropFilter: "blur(22px) saturate(1.5)",
            }}
          >
            {/* identity — quiet, no frame, just who you are */}
            <div className="flex items-center gap-3 px-3 pb-2 pt-2.5">
              <img
                src={avatar}
                alt=""
                className="h-8 w-8 rounded-full object-cover"
                draggable={false}
              />
              <div className={cn("min-w-0 leading-tight", strong)}>
                <div className="truncate text-[13px] font-semibold">
                  {user?.username || "—"}
                </div>
                <div className={cn("text-[11px]", dark ? "text-white/45" : "text-black/45")}>
                  Discord
                </div>
              </div>
            </div>

            <div className={cn("my-1 h-px", divider)} />

            <Row
              icon={LayoutDashboard}
              label={L("لوحة التحكم", "Dashboard")}
              onClick={() => go("/dashboard")}
            />
            <Row
              icon={CreditCard}
              label={L("الأسعار", "Pricing")}
              onClick={() => go("/pricing")}
            />

            <div className={cn("my-1 h-px", divider)} />

            {/* ── language group ── */}
            <GroupRow
              icon={Globe}
              label={L("اللغة", "Language")}
              value={LANGS.find((l) => l.key === lang)?.label ?? lang}
              section="lang"
            />
            <AnimatePresence initial={false}>
              {expanded === "lang" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className="relative overflow-hidden"
                >
                  {LANGS.map((l) => (
                    <OptionRow
                      key={l.key}
                      active={lang === l.key}
                      label={l.label}
                      onClick={() => setLangNext(l.key)}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── theme group ── */}
            <GroupRow
              icon={theme === "dark" ? Moon : Sun}
              label={L("المظهر", "Theme")}
              value={theme === "dark" ? L("داكن", "Dark") : L("فاتح", "Light")}
              section="theme"
            />
            <AnimatePresence initial={false}>
              {expanded === "theme" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className="relative overflow-hidden"
                >
                  <OptionRow
                    active={theme === "dark"}
                    label={L("داكن", "Dark")}
                    onClick={() => setThemeNext("dark")}
                  />
                  <OptionRow
                    active={theme === "light"}
                    label={L("فاتح", "Light")}
                    onClick={() => setThemeNext("light")}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <div className={cn("my-1 h-px", divider)} />
            <Row
              icon={LogOut}
              label={L("تسجيل الخروج", "Logout")}
              onClick={logout}
              danger
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
