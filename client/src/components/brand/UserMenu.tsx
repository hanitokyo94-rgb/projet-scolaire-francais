import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  CreditCard,
  Globe,
  Sun,
  Moon,
  LogOut,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getSession, clearSession, type User } from "@/lib/auth";

/* ── UserMenu ────────────────────────────────────────────────────────
   ReUI c-dropdown-menu-5 inspired avatar menu, re-imagined as a quiet
   glassmorphism panel that picks up the page's own surface colour.

   • Trigger  = ONLY the user's avatar picture (no frame pill, no name,
     no chevron) — a soft hover halo is the sole affordance.
   • Panel    = frosted glass tinted from the page background
     (landing / pricing are dark canvases → dark glass), hairline
     border, deep soft shadow, spring scale-in from the avatar corner.
   • Items    = Dashboard · Pricing · Language (عربي/EN/FR chips) ·
     Theme (Dark/Light chips) · Logout.

   Self-contained: reads the session itself, so pages only pass a
   navigate callback (+ optional alignment for RTL/LTR headers).     */

const EASE = [0.23, 1, 0.32, 1] as const;

/* glass tokens tuned to the dark page canvas of landing/pricing */
const GLASS = {
  panel: "rgba(18,18,22,0.68)",
  border: "rgba(255,255,255,0.10)",
  shadow: "0 18px 50px rgba(0,0,0,0.45), 0 2px 10px rgba(0,0,0,0.30)",
};

type Props = {
  navigate?: (path: string) => void;
  /** which edge of the trigger the panel hugs (header dependent) */
  align?: "start" | "end";
  className?: string;
};

const LANGS = [
  { key: "ar", label: "عربي" },
  { key: "en", label: "EN" },
  { key: "fr", label: "FR" },
] as const;

export function UserMenu({ navigate, align = "end", className }: Props) {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [avatar, setAvatar] = useState("");
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const [theme, setTheme] = useState<"dark" | "light">(
    () => (localStorage.getItem("app-theme") as "dark" | "light") || "dark",
  );
  const rootRef = useRef<HTMLDivElement>(null);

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

  /* follow global theme/language changes coming from other surfaces */
  useEffect(() => {
    const onTheme = (e: Event) =>
      setTheme(((e as CustomEvent).detail?.theme as "dark" | "light") || "dark");
    const onLang = (e: Event) =>
      setLang(((e as CustomEvent).detail?.lang as string) || "en");
    window.addEventListener("app-theme-change", onTheme);
    window.addEventListener("lang-change", onLang);
    return () => {
      window.removeEventListener("app-theme-change", onTheme);
      window.removeEventListener("lang-change", onLang);
    };
  }, []);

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
        "group/row flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium outline-none transition-colors",
        "focus-visible:ring-1 focus-visible:ring-white/40",
        danger
          ? "text-red-400 hover:bg-red-500/10"
          : "text-white/80 hover:bg-white/[0.07] hover:text-white",
      )}
    >
      <span
        className={cn(
          "grid h-7 w-7 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04] transition-colors",
          danger
            ? "group-hover/row:border-red-400/30 group-hover/row:bg-red-500/10"
            : "group-hover/row:border-white/[0.14] group-hover/row:bg-white/[0.09]",
        )}
      >
        <Icon className="h-3.5 w-3.5 opacity-80" />
      </span>
      {label}
    </button>
  );

  const Chip = ({
    active,
    children,
    onClick,
    label,
  }: {
    active: boolean;
    children: React.ReactNode;
    onClick: () => void;
    label: string;
  }) => (
    <button
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      className={cn(
        "flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-all",
        active
          ? "bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.18)]"
          : "text-white/55 hover:bg-white/[0.08] hover:text-white/90",
      )}
    >
      {active && <Check className="h-3 w-3" />}
      {children}
    </button>
  );

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {/* ── trigger: ONLY the avatar picture ── */}
      <button
        onClick={() => setOpen((o) => !o)}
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
            "pointer-events-none absolute -inset-[3px] rounded-full ring-1 ring-white/40 transition-opacity duration-200",
            open ? "opacity-100" : "opacity-0 group-hover:opacity-70",
          )}
        />
      </button>

      {/* ── glass panel ── */}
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
              "absolute top-full z-[80] mt-3 w-64 origin-top overflow-hidden rounded-2xl p-1.5",
              align === "end" ? "end-0" : "start-0",
            )}
            style={{
              background: GLASS.panel,
              border: `1px solid ${GLASS.border}`,
              boxShadow: GLASS.shadow,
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
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[13px] font-semibold text-white">
                  {user?.username || "—"}
                </div>
                <div className="text-[11px] text-white/45">Discord</div>
              </div>
            </div>

            <div className="my-1 h-px bg-white/[0.08]" />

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

            <div className="my-1 h-px bg-white/[0.08]" />

            {/* language */}
            <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2">
              <span className="flex items-center gap-2.5 text-[13px] font-medium text-white/80">
                <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04]">
                  <Globe className="h-3.5 w-3.5 opacity-80" />
                </span>
                {L("اللغة", "Language")}
              </span>
              <span className="flex items-center gap-1">
                {LANGS.map((l) => (
                  <Chip
                    key={l.key}
                    active={lang === l.key}
                    onClick={() => setLangNext(l.key)}
                    label={l.label}
                  >
                    {l.label}
                  </Chip>
                ))}
              </span>
            </div>

            {/* theme */}
            <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2">
              <span className="flex items-center gap-2.5 text-[13px] font-medium text-white/80">
                <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04]">
                  {theme === "dark" ? (
                    <Moon className="h-3.5 w-3.5 opacity-80" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 opacity-80" />
                  )}
                </span>
                {L("المظهر", "Theme")}
              </span>
              <span className="flex items-center gap-1">
                <Chip
                  active={theme === "dark"}
                  onClick={() => setThemeNext("dark")}
                  label="Dark"
                >
                  {L("داكن", "Dark")}
                </Chip>
                <Chip
                  active={theme === "light"}
                  onClick={() => setThemeNext("light")}
                  label="Light"
                >
                  {L("فاتح", "Light")}
                </Chip>
              </span>
            </div>

            <div className="my-1 h-px bg-white/[0.08]" />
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
