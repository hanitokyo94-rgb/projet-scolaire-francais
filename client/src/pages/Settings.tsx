import { useState, useEffect } from "react";
import { getSession, clearSession } from "@/lib/auth";
import { CreditCard, Bell, Shield, Link2, HardDrive, LogOut, ChevronRight, ArrowLeft, ArrowRight } from "lucide-react";
import axios from "axios";
import { SettingsSelect } from "@/components/ui/select";

function applyTheme(theme: "light" | "dark") {
  if (theme === "dark") document.documentElement.setAttribute("data-app-theme", "dark");
  else document.documentElement.removeAttribute("data-app-theme");
  localStorage.setItem("app-theme", theme);
  window.dispatchEvent(new CustomEvent("app-theme-change", { detail: { theme } }));
}
function applyLang(lang: string) {
  localStorage.setItem("ui-lang", lang);
  window.dispatchEvent(new CustomEvent("lang-change", { detail: { lang } }));
}

function useColors() {
  const [isDark, setIsDark] = useState(() => localStorage.getItem("app-theme") === "dark");
  useEffect(() => {
    const h = (e: Event) => setIsDark((e as CustomEvent).detail?.theme === "dark");
    window.addEventListener("app-theme-change", h);
    return () => window.removeEventListener("app-theme-change", h);
  }, []);
  return {
    isDark,
    card:    isDark ? "#1A1A1E" : "#FFFFFF",
    border:  isDark ? "#2A2A30" : "#E5E7EB",
    text:    isDark ? "#F5F5F5" : "#111827",
    sub:     isDark ? "#9CA3AF" : "#6B7280",
    muted:   isDark ? "#3F3F46" : "#D1D5DB",
    input:   isDark ? "#25252B" : "#F9FAFB",
    accent:  "#F97316",
    accentBg: isDark ? "rgba(249,115,22,0.1)" : "rgba(249,115,22,0.08)",
  };
}
type C = ReturnType<typeof useColors>;

function Divider({ c }: { c: C }) {
  return <div className="h-px" style={{ background: c.border }} />;
}

function Row({ icon, label, right, onClick, danger, disabled, c }: {
  icon: React.ReactNode; label: string; right?: React.ReactNode;
  onClick?: () => void; danger?: boolean; disabled?: boolean; c: C;
}) {
  return (
    <button
      className="w-full flex items-center gap-3 px-4 py-3 active:opacity-60 text-left"
      style={{ opacity: disabled ? 0.35 : 1 }}
      onClick={disabled ? undefined : onClick}
    >
      <span className="w-4 h-4 flex items-center justify-center" style={{ color: danger ? "#EF4444" : c.sub }}>{icon}</span>
      <span className="flex-1 text-sm" style={{ color: danger ? "#EF4444" : c.text }}>{label}</span>
      {right}
    </button>
  );
}

function PlanBadge({ plan, c }: { plan: string; c: C }) {
  if (plan === "max_monthly" || plan === "max_yearly")
    return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded" style={{ background: "rgba(139,92,246,0.12)", color: "#A78BFA" }}>MAX</span>;
  if (plan === "monthly" || plan === "yearly")
    return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded" style={{ background: c.accentBg, color: c.accent }}>PRO</span>;
  return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded" style={{ background: "rgba(156,163,175,0.1)", color: c.sub }}>FREE</span>;
}

function BillingView({ c, isAr, onBack }: { c: C; isAr: boolean; onBack: () => void }) {
  const session = getSession();
  const [subs, setSubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!session?.token) return;
    axios.get("/api/mybilling", { headers: { Authorization: `Bearer ${session.token}` } })
      .then(r => setSubs(r.data.subscriptions || []))
      .catch(() => setSubs([]))
      .finally(() => setLoading(false));
  }, []);
  const daysLeft = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  return (
    <div dir={isAr ? "rtl" : "ltr"}>
      <div className="flex items-center gap-3 px-4 pt-5 pb-4">
        <button onClick={onBack} className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: c.input }}>
          <BackIcon className="w-3.5 h-3.5" style={{ color: c.sub }} />
        </button>
        <h2 className="text-sm font-medium" style={{ color: c.text }}>{isAr ? "اشتراكاتي" : "My Subscriptions"}</h2>
      </div>
      <div className="px-4 pb-6 flex flex-col gap-2">
        {loading && <div className="py-8 text-center text-xs" style={{ color: c.sub }}>Loading...</div>}
        {!loading && subs.length === 0 && (
          <p className="py-8 text-center text-xs" style={{ color: c.sub }}>{isAr ? "لا يوجد اشتراكات" : "No subscriptions"}</p>
        )}
        {!loading && subs.map((sub: any) => {
          const left = daysLeft(sub.expiresAt);
          const isExpired = sub.status !== "active" || left === 0;
          return (
            <div key={sub.id} className="p-3 rounded-lg" style={{ background: c.input, border: `1px solid ${c.border}` }}>
              <div className="flex items-center gap-2.5">
                {sub.guildIcon ? (
                  <img src={sub.guildIcon} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold" style={{ background: c.isDark ? "#2A2A30" : "#E5E7EB", color: c.sub }}>
                    {(sub.guildName || "?")[0]}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm truncate" style={{ color: c.text }}>{sub.guildName}</span>
                    <PlanBadge plan={sub.plan} c={c} />
                  </div>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded" style={{
                  background: isExpired ? "rgba(239,68,68,0.1)" : "rgba(34,197,94,0.1)",
                  color: isExpired ? "#EF4444" : "#22C55E",
                }}>{isExpired ? "Expired" : "Active"}</span>
              </div>
              {!isExpired && (
                <div className="mt-2.5">
                  <div className="h-1 rounded-full overflow-hidden" style={{ background: c.input }}>
                    <div className="h-full rounded-full" style={{ width: `${(left / sub.durationDays) * 100}%`, background: c.accent }} />
                  </div>
                  <p className="text-[10px] mt-1" style={{ color: c.sub }}>{left} {isAr ? "يوم" : "days"}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const c = useColors();
  const session = getSession();
  const user = session?.user;
  const [view, setView] = useState<"main" | "billing">("main");
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("app-theme") as "light" | "dark") || "light"
  );
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const [saved, setSaved] = useState(false);
  const isAr = lang === "ar";

  const avatarSrc = user?.avatar && user?.discordId
    ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
    : undefined;
  const initials = user?.username?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "?";

  const savePrefs = async (t: string, l: string) => {
    applyTheme(t as "light" | "dark");
    applyLang(l);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    try {
      if (session?.token) {
        await fetch("/api/user/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
          body: JSON.stringify({ theme: t, language: l }),
        });
      }
    } catch {}
  };

  const handleThemeChange = (v: string) => {
    setTheme(v as "light" | "dark");
    savePrefs(v, lang);
  };

  const handleLangChange = (v: string) => {
    setLang(v);
    savePrefs(theme, v);
  };

  if (view === "billing") {
    return (
      <div className="flex justify-center pt-8 px-4">
        <div className="w-full max-w-sm rounded-xl overflow-hidden" style={{ background: c.card, border: `1px solid ${c.border}` }}>
          <BillingView c={c} isAr={isAr} onBack={() => setView("main")} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center pt-8 px-4" dir={isAr ? "rtl" : "ltr"}>
      <div className="w-full max-w-sm rounded-xl overflow-hidden" style={{ background: c.card, border: `1px solid ${c.border}` }}>
        <div className="px-4 pt-5 pb-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0" style={{ border: `2px solid ${c.border}` }}>
            {avatarSrc
              ? <img src={avatarSrc} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-xs font-medium" style={{ background: c.accentBg, color: c.accent }}>{initials}</div>
            }
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-medium truncate" style={{ color: c.text }}>{user?.globalName || user?.username}</h1>
            <p className="text-[11px] truncate" style={{ color: c.sub }}>{isAr ? "الإعدادات" : "Settings"}{saved && <span className="mr-1.5" style={{ color: c.accent }}>✓</span>}</p>
          </div>
        </div>

        <Divider c={c} />

        <SettingsSelect
          label={isAr ? "المظهر" : "Appearance"}
          value={theme}
          onChange={handleThemeChange}
          isDark={c.isDark}
          isAr={isAr}
          options={[
            { value: "light", label: isAr ? "فاتح" : "Light" },
            { value: "dark", label: isAr ? "داكن" : "Dark" },
          ]}
        />

        <Divider c={c} />

        <SettingsSelect
          label={isAr ? "اللغة" : "Language"}
          value={lang}
          onChange={handleLangChange}
          isDark={c.isDark}
          isAr={isAr}
          options={[
            { value: "ar", label: "🇸🇦 العربية" },
            { value: "en", label: "🇬🇧 English" },
          ]}
        />

        <Divider c={c} />

        <div className="py-1">
          <Row
            c={c}
            icon={<CreditCard className="w-[15px] h-[15px]" />}
            label={isAr ? "اشتراكاتي" : "My Subscriptions"}
            right={<ChevronRight className="w-3.5 h-3.5" style={{ color: c.muted }} />}
            onClick={() => setView("billing")}
          />
          <Divider c={c} />
          <Row
            c={c}
            icon={<LogOut className="w-[15px] h-[15px]" />}
            label={isAr ? "تسجيل الخروج" : "Sign Out"}
            onClick={() => { clearSession(); window.location.href = "/home"; }}
            danger
          />
        </div>

        <Divider c={c} />

        <div className="px-4 pt-3 pb-2">
          <p className="text-[10px] font-medium uppercase tracking-wider" style={{ color: c.sub }}>{isAr ? "قريباً" : "Coming Soon"}</p>
        </div>
        {[
          { icon: <Bell className="w-[15px] h-[15px]" />, label: isAr ? "الإشعارات" : "Notifications" },
          { icon: <Shield className="w-[15px] h-[15px]" />, label: isAr ? "الأمان" : "Security" },
          { icon: <Link2 className="w-[15px] h-[15px]" />, label: isAr ? "الحسابات المرتبطة" : "Connected Accounts" },
          { icon: <HardDrive className="w-[15px] h-[15px]" />, label: isAr ? "البيانات" : "Data & Privacy" },
        ].map((item, i) => (
          <div key={item.label}>
            {i > 0 && <Divider c={c} />}
            <Row c={c} icon={item.icon} label={item.label} disabled />
          </div>
        ))}
        <div className="pb-2" />
      </div>
    </div>
  );
}