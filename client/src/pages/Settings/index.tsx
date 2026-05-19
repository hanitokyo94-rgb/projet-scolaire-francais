import { useState, useEffect } from "react";
import { getSession, clearSession } from "@/lib/auth";
import { CreditCard, LogOut, ChevronRight, ChevronLeft, ArrowLeft, ArrowRight } from "lucide-react";
import axios from "axios";
import { SettingsSelect } from "@/components/ui/select";
import { motion } from "framer-motion";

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
    // Align with app accent (see Dashboard.tsx)
    accent:  "#E8380D",
    accentBg: isDark ? "rgba(232,56,13,0.12)" : "rgba(232,56,13,0.10)",
  };
}
type C = ReturnType<typeof useColors>;

function Divider({ c }: { c: C }) {
  return <div className="h-px" style={{ background: c.border }} />;
}

function SectionTitle({ title, subtitle, c, isAr }: { title: string; subtitle?: string; c: C; isAr?: boolean }) {
  return (
    <div className={`px-4 pt-4 pb-2 ${isAr ? "" : ""}`}>
      <div className={`text-xs font-semibold uppercase ${isAr ? "" : "tracking-wider"}`} style={{ color: c.sub }}>
        {title}
      </div>
      {subtitle ? (
        <div className="text-[11px] mt-1" style={{ color: c.muted, lineHeight: 1.35 }}>
          {subtitle}
        </div>
      ) : null}
    </div>
  );
}

function Row({ icon, label, right, onClick, danger, disabled, c, isAr }: {
  icon: React.ReactNode; label: string; right?: React.ReactNode;
  onClick?: () => void; danger?: boolean; disabled?: boolean; c: C; isAr?: boolean;
}) {
  return (
    <button
      className="w-full flex items-center gap-3 px-4 py-3 active:opacity-60"
      style={{ opacity: disabled ? 0.35 : 1, textAlign: isAr ? "right" : "left" }}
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
      <div className="flex items-center gap-3 px-4 pt-5 pb-3">
        <button
          onClick={onBack}
          className="w-9 h-9 flex items-center justify-center rounded-xl"
          style={{ background: c.input, border: `1px solid ${c.border}` }}
        >
          <BackIcon className="w-4 h-4" style={{ color: c.sub }} />
        </button>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold truncate" style={{ color: c.text }}>
            {isAr ? "اشتراكاتي" : "My Subscriptions"}
          </h2>
          <div className="text-[11px]" style={{ color: c.muted }}>
            {isAr ? "ملخص حالة الباقات" : "Status and renewal summary"}
          </div>
        </div>
      </div>
      <div className="px-4 pb-6 flex flex-col gap-2">
        {loading && <div className="py-8 text-center text-xs" style={{ color: c.sub }}>Loading...</div>}
        {!loading && subs.length === 0 && (
          <p className="py-8 text-center text-xs" style={{ color: c.sub }}>{isAr ? "لا يوجد اشتراكات" : "No subscriptions"}</p>
        )}
        {!loading && subs.map((sub: any) => {
          const left = daysLeft(sub.expiresAt);
          const isExpired = sub.status !== "active" || left === 0;
          const progress = Math.max(0, Math.min(100, (left / sub.durationDays) * 100));
          return (
            <div key={sub.id} className="p-3 rounded-2xl" style={{ background: c.input, border: `1px solid ${c.border}` }}>
              <div className="flex items-center gap-2.5">
                {sub.guildIcon ? (
                  <img src={sub.guildIcon} alt="" className="w-9 h-9 rounded-xl object-cover flex-shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-semibold" style={{ background: c.isDark ? "#2A2A30" : "#E5E7EB", color: c.sub }}>
                    {(sub.guildName || "?")[0]}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm truncate" style={{ color: c.text }}>{sub.guildName}</span>
                    <PlanBadge plan={sub.plan} c={c} />
                  </div>
                  <div className="text-[10px] mt-0.5" style={{ color: c.muted }}>
                    {isExpired ? (isAr ? "منتهية" : "Expired") : (isAr ? "قيد التجديد" : "Renews")}
                  </div>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded" style={{
                  background: isExpired ? "rgba(239,68,68,0.10)" : "rgba(232,56,13,0.10)",
                  color: isExpired ? "#EF4444" : "#E8380D",
                }}>{isExpired ? "Expired" : "Active"}</span>
              </div>
              {!isExpired && (
                <div className="mt-2.5">
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: c.border }}>
                    <div className="h-full rounded-full" style={{ width: `${progress}%`, background: c.accent }} />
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

function SettingsCard({ c, children, dir }: { c: C; children: React.ReactNode; dir: "rtl" | "ltr" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="w-full max-w-sm rounded-[28px] overflow-hidden"
      style={{ background: c.card, border: `1px solid ${c.border}` }}
      dir={dir}
    >
      {children}
    </motion.div>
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
        <SettingsCard c={c} dir={isAr ? "rtl" : "ltr"}>
          <BillingView c={c} isAr={isAr} onBack={() => setView("main")} />
        </SettingsCard>
      </div>
    );
  }

  return (
    <div className="flex justify-center pt-8 px-4" dir={isAr ? "rtl" : "ltr"}>
      <SettingsCard c={c} dir={isAr ? "rtl" : "ltr"}>
        <div className="px-5 pt-5 pb-4 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-2xl overflow-hidden flex-shrink-0"
            style={{
              border: `1px solid ${c.border}`,
              boxShadow: `0 18px 55px rgba(0,0,0,${c.isDark ? 0.32 : 0.10})`,
            }}
          >
            {avatarSrc
              ? <img src={avatarSrc} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-xs font-semibold" style={{ background: c.accentBg, color: c.accent }}>{initials}</div>
            }
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-semibold truncate" style={{ color: c.text }}>{user?.globalName || user?.username}</h1>
            <p className="text-[11px] truncate" style={{ color: c.sub }}>
              {isAr ? "الإعدادات" : "Settings"}
              {saved ? <span className={isAr ? "mr-2" : "ml-2"} style={{ color: c.accent }}>✓</span> : null}
            </p>
          </div>
        </div>

        <Divider c={c} />

        <SectionTitle c={c} isAr={isAr} title={isAr ? "المظهر" : "Appearance"} subtitle={isAr ? "عدّل شكل الموقع" : "Tune the look & feel"} />

        <SettingsSelect
          label={""}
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
          label={""}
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
          <div style={{ background: c.input, border: `1px solid ${c.border}`, borderRadius: 18 }} className="mx-4 px-1">
            <Row
              c={c}
              isAr={isAr}
              icon={<CreditCard className="w-[15px] h-[15px]" />}
              label={isAr ? "اشتراكاتي" : "My Subscriptions"}
              right={isAr
                ? <ChevronLeft className="w-3.5 h-3.5" style={{ color: c.muted }} />
                : <ChevronRight className="w-3.5 h-3.5" style={{ color: c.muted }} />
              }
              onClick={() => setView("billing")}
            />
            <Divider c={c} />
            <Row
              c={c}
              isAr={isAr}
              icon={<LogOut className="w-[15px] h-[15px]" />}
              label={isAr ? "تسجيل الخروج" : "Sign Out"}
              onClick={() => { clearSession(); window.location.href = "/home"; }}
              danger
            />
          </div>
        </div>

        <Divider c={c} />

        <div className="pb-3" />
      </SettingsCard>
    </div>
  );
}
