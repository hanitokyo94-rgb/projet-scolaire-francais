import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ChevronDown, LogOut, Shield, Mail, Bell, Tag, CreditCard, Clock, User, AtSign, Calendar, Github, Server, Volume2 } from "lucide-react";
import { getSession, clearSession } from "@/lib/auth";
import { toast } from "@/hooks/use-toast";

function cl(isDark: boolean, light: string, dark: string) {
  return isDark ? dark : light;
}

function ToggleSwitch({ enabled, onChange, isDark }: { enabled: boolean; onChange: (v: boolean) => void; isDark: boolean }) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className="relative w-[51px] h-[31px] rounded-full shrink-0 transition-colors duration-200"
      style={{ background: enabled ? "#34C759" : cl(isDark, "#E9E9EA", "#39393D") }}
    >
      <motion.div
        className="absolute top-[2px] left-[2px] w-[27px] h-[27px] bg-white rounded-full shadow-sm"
        animate={{ x: enabled ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      />
    </button>
  );
}

function ColorSwatch({ color, selected, onClick, custom, isDark }: { color?: string; selected: boolean; onClick: () => void; custom?: boolean; isDark: boolean }) {
  if (custom) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          onClick={onClick}
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          style={{
            background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
            border: selected ? "2px solid #E8380D" : "2px solid transparent",
            boxShadow: selected ? "0 0 0 3px rgba(232,56,13,0.2)" : "none",
          }}
        >
          <span className="bg-white/80 rounded-full w-4 h-4 flex items-center justify-center text-[8px] font-bold" style={{ color: "#3A3A3C" }}>+</span>
        </button>
        <input
          type="text"
          defaultValue="#000000"
          className="w-[72px] h-7 rounded-lg text-xs px-2 outline-none border font-mono"
          style={{
            borderColor: cl(isDark, "#D1D1D6", "#48484A"),
            background: cl(isDark, "#F5F5F7", "#2C2C2E"),
            color: cl(isDark, "#3A3A3C", "#EBEBF0"),
          }}
        />
      </div>
    );
  }
  return (
    <button
      onClick={onClick}
      className="w-7 h-7 rounded-full shrink-0 transition-transform hover:scale-110 active:scale-95"
      style={{
        background: color,
        border: selected ? `2px solid ${ACCENT}` : "2px solid transparent",
        boxShadow: selected ? `0 0 0 3px ${ACCENT}33` : "none",
      }}
    />
  );
}

function ThemeCard({ label, preview, selected, onClick, isDark }: { label: string; preview: React.ReactNode; selected: boolean; onClick: () => void; isDark: boolean }) {
  return (
    <button
      onClick={onClick}
      className="relative flex-1 rounded-xl overflow-hidden border-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
      style={{
        borderColor: selected ? ACCENT : cl(isDark, "#E5E5EA", "#38383A"),
        boxShadow: selected ? "0 0 0 3px rgba(232,56,13,0.15)" : "none",
      }}
    >
      {selected && (
        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center z-10" style={{ background: ACCENT }}>
          <Check className="w-3 h-3 text-white" />
        </div>
      )}
      <div className="p-2.5 pb-1.5">{preview}</div>
      <div className="text-[11px] font-medium text-center pb-2" style={{ color: cl(isDark, "#3A3A3C", "#EBEBF0") }}>{label}</div>
    </button>
  );
}

function FontToggle({ label, selected, onClick, isDark }: { label: string; selected: boolean; onClick: () => void; isDark: boolean }) {
  return (
    <button
      onClick={onClick}
      className="flex-1 py-2 rounded-lg text-xs font-medium transition-all active:scale-95"
      style={{
        background: selected ? ACCENT : cl(isDark, "#F2F2F7", "#3A3A3C"),
        color: selected ? "#FFFFFF" : cl(isDark, "#3A3A3C", "#EBEBF0"),
        fontSize: "15px",
      }}
    >
      {label}
    </button>
  );
}

function Divider({ isDark }: { isDark: boolean }) {
  return <div className="h-px my-4" style={{ background: cl(isDark, "#E5E5EA", "#38383A") }} />;
}

function SectionLabel({ title, subtitle, isDark }: { title: string; subtitle?: string; isDark: boolean }) {
  return (
    <div className="mb-2.5">
      <div className="text-[13px] font-semibold" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>{title}</div>
      {subtitle && <div className="text-[11px] mt-0.5" style={{ color: "#8E8E93" }}>{subtitle}</div>}
    </div>
  );
}

function Dropdown({ value, options, icon, onChange, isDark }: { value: string; options: { value: string; label: string }[]; icon?: React.ReactNode; onChange: (v: string) => void; isDark: boolean }) {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.value === value);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm transition-colors"
        style={{
          background: cl(isDark, "#F2F2F7", "#3A3A3C"),
          color: cl(isDark, "#1C1C1E", "#FFFFFF"),
        }}
      >
        <span className="flex items-center gap-2 text-[13px]">
          {icon}{selected?.label || value}
        </span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.15 }}>
          <ChevronDown className="w-4 h-4" style={{ color: "#8E8E93" }} />
        </motion.div>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute top-full left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-20 shadow-lg"
            style={{
              background: cl(isDark, "#FFFFFF", "#2C2C2E"),
              border: `1px solid ${cl(isDark, "#E5E5EA", "#38383A")}`,
              boxShadow: "0 8px 30px rgba(0,0,0,0.08)",
            }}
          >
            {options.map(opt => (
              <button
                key={opt.value}
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className="w-full text-left px-3.5 py-2.5 text-[13px] transition-colors"
                style={{
                  color: opt.value === value ? ACCENT : cl(isDark, "#1C1C1E", "#FFFFFF"),
                  fontWeight: opt.value === value ? 600 : 400,
                }}
                onMouseEnter={e => { e.currentTarget.style.background = cl(isDark, "#F2F2F7", "#3A3A3C"); }}
                onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
              >
                {opt.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const contentStyle = { fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif" };

const ACCENT = "#E8380D";

/* ── Tab: Profile ── */
function ProfileTab({ isDark, session }: { isDark: boolean; session: any }) {
  const user = session?.user;
  const initials = user?.username?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "?";
  const avatarSrc = user?.avatar && user?.discordId
    ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
    : undefined;

  const rows = [
    { icon: <User className="w-3.5 h-3.5" />, label: "Username", value: user?.username || "—" },
    { icon: <AtSign className="w-3.5 h-3.5" />, label: "Email", value: user?.email || "—" },
    { icon: <Tag className="w-3.5 h-3.5" />, label: "Discord ID", value: user?.discordId || "—" },
    { icon: <Calendar className="w-3.5 h-3.5" />, label: "Member since", value: user?.createdAt ? new Date(user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "—" },
  ];

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 ring-2" style={{ ringColor: ACCENT, boxShadow: `0 0 0 3px ${ACCENT}22` }}>
          {avatarSrc
            ? <img src={avatarSrc} className="w-full h-full object-cover" />
            : <div className="w-full h-full flex items-center justify-center text-lg font-bold" style={{ background: cl(isDark, "#F2F2F7", "#3A3A3C"), color: ACCENT }}>{initials}</div>
          }
        </div>
        <div className="min-w-0">
          <div className="text-lg font-bold" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>{user?.globalName || user?.username || "User"}</div>
          {user?.email && <div className="text-[13px] mt-0.5" style={{ color: "#8E8E93" }}>{user.email}</div>}
        </div>
      </div>

      <div className="rounded-xl overflow-hidden" style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}>
        {rows.map((r, i) => (
          <div key={r.label}>
            <div className="flex items-center gap-3 px-4 py-3">
              <span style={{ color: "#8E8E93" }}>{r.icon}</span>
              <span className="text-[13px]" style={{ color: "#8E8E93" }}>{r.label}</span>
              <span className="ml-auto text-[13px] font-medium truncate max-w-[180px]" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>{r.value}</span>
            </div>
            {i < rows.length - 1 && <div className="h-px mx-4" style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Tab: Notification ── */
function NotificationTab({ isDark }: { isDark: boolean }) {
  const [email, setEmail] = useState("");
  const [notifs, setNotifs] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem("notif-prefs") || "{}"); }
    catch { return {}; }
  });

  useEffect(() => {
    const session = getSession();
    if (session?.user?.email) setEmail(session.user.email);
  }, []);

  const toggleNotif = (key: string) => {
    const next = { ...notifs, [key]: !notifs[key] };
    setNotifs(next);
    localStorage.setItem("notif-prefs", JSON.stringify(next));
    const session = getSession();
    if (session?.token) {
      fetch("/api/user/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ notifPrefs: next }),
      }).catch(() => {});
    }
  };

  const items = [
    { key: "updates", icon: <Bell className="w-4 h-4" />, label: "Updates & Product News", desc: "New features, improvements, and product announcements" },
    { key: "billing", icon: <CreditCard className="w-4 h-4" />, label: "Subscription & Billing", desc: "Payment confirmations, renewal reminders, and invoices" },
    { key: "security", icon: <Shield className="w-4 h-4" />, label: "Security Alerts", desc: "Login alerts, password changes, and suspicious activity" },
    { key: "server", icon: <Server className="w-4 h-4" />, label: "Server Activity", desc: "Bot status changes, downtime alerts, and usage reports" },
    { key: "marketing", icon: <Volume2 className="w-4 h-4" />, label: "Marketing & Promotions", desc: "Special offers, discounts, and community events" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}>
        <Mail className="w-5 h-5 shrink-0" style={{ color: ACCENT }} />
        <div className="min-w-0">
          <div className="text-[13px] font-medium" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>Email notifications sent to</div>
          <div className="text-[13px] truncate" style={{ color: "#8E8E93" }}>{email || "No email on file"}</div>
        </div>
      </div>

      <Divider isDark={isDark} />

      <SectionLabel title="Notification Preferences" subtitle="Choose which updates you'd like to receive" isDark={isDark} />

      <div className="rounded-xl overflow-hidden" style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}>
        {items.map((item, i) => (
          <div key={item.key}>
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="shrink-0" style={{ color: "#8E8E93" }}>{item.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-medium" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>{item.label}</div>
                <div className="text-[11px] mt-0.5" style={{ color: "#8E8E93" }}>{item.desc}</div>
              </div>
              <ToggleSwitch enabled={!!notifs[item.key]} onChange={() => toggleNotif(item.key)} isDark={isDark} />
            </div>
            {i < items.length - 1 && <div className="h-px mx-4" style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Tab: Account ── */
function AccountTab({ isDark, session }: { isDark: boolean; session: any }) {
  const user = session?.user;

  const handleSignOut = () => {
    clearSession();
    window.location.href = "/home";
  };

  return (
    <div className="space-y-5">
      <SectionLabel title="Account Details" subtitle="Your account information" isDark={isDark} />

      <div className="rounded-xl overflow-hidden" style={{ background: cl(isDark, "#F2F2F7", "#2C2C2E") }}>
        <div className="px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            <User className="w-4 h-4 shrink-0" style={{ color: "#8E8E93" }} />
            <div className="min-w-0">
              <div className="text-[11px]" style={{ color: "#8E8E93" }}>Username</div>
              <div className="text-[14px] font-medium" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>{user?.username || "—"}</div>
            </div>
          </div>
          <div className="h-px" style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }} />
          <div className="flex items-center gap-3 mt-3">
            <Mail className="w-4 h-4 shrink-0" style={{ color: "#8E8E93" }} />
            <div className="min-w-0">
              <div className="text-[11px]" style={{ color: "#8E8E93" }}>Email</div>
              <div className="text-[14px] font-medium" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>{user?.email || "—"}</div>
            </div>
          </div>
          <div className="h-px mt-3" style={{ background: cl(isDark, "#E5E5EA", "#3A3A3C") }} />
          <div className="flex items-center gap-3 mt-3">
            <Calendar className="w-4 h-4 shrink-0" style={{ color: "#8E8E93" }} />
            <div className="min-w-0">
              <div className="text-[11px]" style={{ color: "#8E8E93" }}>Member since</div>
              <div className="text-[14px] font-medium" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "—"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Divider isDark={isDark} />

      <SectionLabel title="Actions" isDark={isDark} />

      <button
        onClick={handleSignOut}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-[15px] transition-all active:scale-[0.98]"
        style={{ background: "rgba(255,59,48,0.10)", color: "#FF3B30" }}
      >
        <LogOut className="w-4 h-4" />
        Sign Out
      </button>
    </div>
  );
}

function applyTheme(theme: "light" | "dark") {
  if (theme === "dark") document.documentElement.setAttribute("data-app-theme", "dark");
  else document.documentElement.removeAttribute("data-app-theme");
  localStorage.setItem("app-theme", theme);
  window.dispatchEvent(new CustomEvent("app-theme-change", { detail: { theme } }));
}

const WIDTH_OPTIONS = [
  { key: "compact", value: "760px", label: "Compact" },
  { key: "comfortable", value: "960px", label: "Comfortable" },
  { key: "wide", value: "1200px", label: "Wide" },
  { key: "full", value: "100%", label: "Full" },
];
function applyContentWidth(value: string) {
  document.documentElement.style.setProperty("--page-max-width", value);
  localStorage.setItem("content-width", value);
}
function applyLang(lang: string) {
  localStorage.setItem("ui-lang", lang);
  window.dispatchEvent(new CustomEvent("lang-change", { detail: { lang } }));
}

const themeMap: Record<string, "light" | "dark"> = { light: "light", dark: "dark", system: "light" };

export default function SettingsPage({ onClose }: { onClose?: () => void }) {
  const [activeTab, setActiveTab] = useState("Appearance");
  const [selectedColor, setSelectedColor] = useState("orange");
  const [interfaceTheme, setInterfaceTheme] = useState(
    () => localStorage.getItem("app-theme") === "dark" || document.documentElement.getAttribute("data-app-theme") === "dark" ? "dark" : "light"
  );
  const [transparentSidebar, setTransparentSidebar] = useState(false);
  const [sidebarFeature, setSidebarFeature] = useState("recent");
  const [fontStyle, setFontStyle] = useState("default");
  const [language, setLanguage] = useState(
    () => localStorage.getItem("ui-lang") || "en"
  );
  const [contentWidth, setContentWidth] = useState(
    () => localStorage.getItem("content-width") || "960px"
  );
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("app-theme") === "dark" || document.documentElement.getAttribute("data-app-theme") === "dark"
  );

  const session = getSession();
  const user = session?.user;

  const savePrefs = (theme: string, lang: string) => {
    const session = getSession();
    if (session?.token) {
      fetch("/api/user/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ theme, language: lang }),
      }).catch(() => {});
    }
  };

  const handleInterfaceChange = (val: string) => {
    setInterfaceTheme(val);
    const mapped = themeMap[val] || "light";
    setIsDark(mapped === "dark");
    applyTheme(mapped);
    savePrefs(mapped, language);
    toast({ title: "Saved", description: "Theme updated" });
  };

  const handleLangChange = (val: string) => {
    setLanguage(val);
    applyLang(val);
    savePrefs(themeMap[interfaceTheme] || "light", val);
    toast({ title: "Saved", description: "Language updated" });
  };

  const handleWidthChange = (val: string) => {
    setContentWidth(val);
    applyContentWidth(val);
  };

  const tabs = ["Profile", "Appearance", "Notification", "Account"];
  const swatches = [
    { key: "black", value: "#000000" },
    { key: "blue", value: "#007AFF" },
    { key: "purple", value: "#AF52DE" },
    { key: "pink", value: "#FF2D55" },
    { key: "red", value: "#FF3B30" },
    { key: "orange", value: "#FF9500" },
    { key: "yellow", value: "#FFCC00" },
    { key: "green", value: "#34C759" },
  ];

  return (
    <div className="flex flex-col h-full w-full" style={{ background: "var(--app-surface)", ...contentStyle }}>
      <div className="sticky top-0 z-10 pt-4 pb-1 px-5" style={{ background: "var(--app-surface)" }}>
        <div className="flex items-center justify-between">
          <h1 className="text-[22px] font-bold" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>Settings</h1>
          {onClose && (
            <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-black/10" style={{ color: cl(isDark, "#8E8E93", "#8E8E93") }}>
              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          )}
        </div>
        <div className="flex gap-5 mt-2 pb-3 border-b" style={{ borderColor: cl(isDark, "#E5E5EA", "#38383A") }}>
          {tabs.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="relative pb-1.5 text-[13px] font-medium transition-colors"
              style={{ color: activeTab === tab ? cl(isDark, "#1C1C1E", "#FFFFFF") : "#8E8E93" }}
            >
              {tab}
              {activeTab === tab && (
                <motion.div
                  layoutId="tab-underline"
                  className="absolute bottom-0 left-0 right-0 h-[3px] rounded-full"
                  style={{ background: ACCENT }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-4 space-y-5">
        {activeTab === "Appearance" && (
          <>
            <div>
              <SectionLabel title="Theme Color" subtitle="Personalize your dashboard using your brand palette" isDark={isDark} />
              <div className="flex items-center gap-2.5 flex-wrap">
                {swatches.map(c => (
                  <ColorSwatch key={c.key} color={c.value} selected={selectedColor === c.key} onClick={() => setSelectedColor(c.key)} isDark={isDark} />
                ))}
                <ColorSwatch selected={false} onClick={() => {}} custom isDark={isDark} />
              </div>
            </div>
            <Divider isDark={isDark} />
            <div>
              <SectionLabel title="Interface Theme" subtitle="Select or customize your UI theme" isDark={isDark} />
              <div className="flex gap-2.5">
                <ThemeCard label="Light" selected={interfaceTheme === "light"} onClick={() => handleInterfaceChange("light")} isDark={isDark}
                  preview={<div className="rounded-lg overflow-hidden" style={{ background: "#F5F5F7", border: "1px solid #E5E5EA" }}>
                    <div className="h-1.5 bg-white" /><div className="flex gap-1 p-1.5">
                      <div className="w-4 h-2 rounded-sm bg-white" />
                      <div className="flex-1 space-y-1"><div className="h-1 rounded-full w-3/4" style={{ background: "#D1D1D6" }} /><div className="h-1 rounded-full w-1/2" style={{ background: "#E5E5EA" }} /></div>
                    </div>
                  </div>}
                />
                <ThemeCard label="Dark" selected={interfaceTheme === "dark"} onClick={() => handleInterfaceChange("dark")} isDark={isDark}
                  preview={<div className="rounded-lg overflow-hidden" style={{ background: "#1C1C1E", border: "1px solid #2C2C2E" }}>
                    <div className="h-1.5" style={{ background: "#2C2C2E" }} /><div className="flex gap-1 p-1.5">
                      <div className="w-4 h-2 rounded-sm" style={{ background: "#2C2C2E" }} />
                      <div className="flex-1 space-y-1"><div className="h-1 rounded-full w-3/4" style={{ background: "#3A3A3C" }} /><div className="h-1 rounded-full w-1/2" style={{ background: "#48484A" }} /></div>
                    </div>
                  </div>}
                />
                <ThemeCard label="System" selected={interfaceTheme === "system"} onClick={() => handleInterfaceChange("system")} isDark={isDark}
                  preview={<div className="rounded-lg overflow-hidden" style={{ border: "1px solid #E5E5EA" }}>
                    <div className="flex">
                      <div className="flex-1 p-1.5" style={{ background: "#F5F5F7" }}><div className="h-1 rounded-full w-full" style={{ background: "#D1D1D6" }} /></div>
                      <div className="flex-1 p-1.5" style={{ background: "#1C1C1E" }}><div className="h-1 rounded-full w-full" style={{ background: "#3A3A3C" }} /></div>
                    </div>
                    <div className="flex justify-center py-1.5" style={{ background: "#F5F5F7" }}>
                      <div className="w-3 h-3 rounded-full" style={{ background: "linear-gradient(135deg, #F5F5F7 50%, #1C1C1E 50%)", border: "1px solid #D1D1D6" }} />
                    </div>
                  </div>}
                />
              </div>
            </div>
            <Divider isDark={isDark} />
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold" style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}>Transparent Sidebar</div>
                <div className="text-[13px] mt-0.5" style={{ color: "#8E8E93" }}>Make sidebar background transparent</div>
              </div>
              <ToggleSwitch enabled={transparentSidebar} onChange={setTransparentSidebar} isDark={isDark} />
            </div>
            <Divider isDark={isDark} />
            <div>
              <SectionLabel title="Content Width" subtitle="Set how wide pages appear on large screens" isDark={isDark} />
              <div className="flex gap-2">
                {WIDTH_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    onClick={() => handleWidthChange(opt.value)}
                    className="flex-1 py-2 rounded-lg text-[13px] font-medium transition-all active:scale-95"
                    style={{
                      background: contentWidth === opt.value ? ACCENT : cl(isDark, "#F2F2F7", "#3A3A3C"),
                      color: contentWidth === opt.value ? "#FFFFFF" : cl(isDark, "#3A3A3C", "#EBEBF0"),
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <Divider isDark={isDark} />
            <div>
              <SectionLabel title="Sidebar Feature" subtitle="Choose what to highlight in sidebar" isDark={isDark} />
              <Dropdown value={sidebarFeature} onChange={setSidebarFeature} isDark={isDark}
                options={[
                  { value: "recent", label: "Recent changes" },
                  { value: "frequent", label: "Most frequent" },
                  { value: "favorites", label: "Favorites" },
                ]}
              />
            </div>
            <Divider isDark={isDark} />
            <div>
              <SectionLabel title="Font Style" subtitle="Adjust text appearance" isDark={isDark} />
              <div className="flex gap-2">
                <FontToggle label="Aa" selected={fontStyle === "default"} onClick={() => setFontStyle("default")} isDark={isDark} />
                <FontToggle label="Aa" selected={fontStyle === "medium"} onClick={() => setFontStyle("medium")} isDark={isDark} />
                <FontToggle label="Aa" selected={fontStyle === "bold"} onClick={() => setFontStyle("bold")} isDark={isDark} />
              </div>
            </div>
            <Divider isDark={isDark} />
            <div>
              <SectionLabel title="Language" subtitle="Choose interface language" isDark={isDark} />
              <Dropdown value={language} onChange={handleLangChange} isDark={isDark}
                icon={<span className="text-base leading-none">🇬🇧</span>}
                options={[
                  { value: "en", label: "🇬🇧 English" },
                  { value: "ar", label: "🇸🇦 العربية" },
                  { value: "fr", label: "🇫🇷 Français" },
                ]}
              />
            </div>
          </>
        )}

        {activeTab === "Profile" && <ProfileTab isDark={isDark} session={session} />}
        {activeTab === "Notification" && <NotificationTab isDark={isDark} />}
        {activeTab === "Account" && <AccountTab isDark={isDark} session={session} />}

        <div className="h-32" />
      </div>
    </div>
  );
}
