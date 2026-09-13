import { useState, useEffect } from "react";
import { useLocation } from "wouter";

interface AdanConfig {
  enabled: boolean;
  city: string;
  latitude: number;
  longitude: number;
  timezone: string;
  calculationMethod: string;
  notifyChannel: string;
  notifyRole: string;
  azanAudio: string;
  prayerRoles: Record<string, string>;
  jumuahReminder: boolean;
  qiblaDirection: boolean;
}

const PRAYERS = [
  { id: "fajr", ar: "الفجر", en: "Fajr", icon: "🌅" },
  { id: "dhuhr", ar: "الظهر", en: "Dhuhr", icon: "☀️" },
  { id: "asr", ar: "العصر", en: "Asr", icon: "🌇" },
  { id: "maghrib", ar: "المغرب", en: "Maghrib", icon: "🌆" },
  { id: "isha", ar: "العشاء", en: "Isha", icon: "🌙" },
];

const CALC_METHODS = [
  { id: "UmmAlQura", ar: "أم القرى (مكة)" },
  { id: "MWL", ar: "رابطة العالم الإسلامي" },
  { id: "Egyptian", ar: "الهيئة المصرية العامة" },
  { id: "ISNA", ar: "أمريكا الشمالية" },
  { id: "Karachi", ar: "كراتشي" },
  { id: "Tehran", ar: "طهران" },
];

export default function AdanPage() {
  const [location] = useLocation();
  const guildId = location.split("/")[2];
  const [cfg, setCfg] = useState<AdanConfig>({
    enabled: false,
    city: "",
    latitude: 0,
    longitude: 0,
    timezone: "auto",
    calculationMethod: "UmmAlQura",
    notifyChannel: "",
    notifyRole: "",
    azanAudio: "default",
    prayerRoles: {},
    jumuahReminder: true,
    qiblaDirection: true,
  });
  const [prayerTimes, setPrayerTimes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!cfg.latitude || !cfg.longitude) return;
    fetch(
      `https://api.aladhan.com/v1/timings?latitude=${cfg.latitude}&longitude=${cfg.longitude}&method=${cfg.calculationMethod}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.data?.timings) {
          setPrayerTimes(d.data.timings);
        }
      })
      .catch(() => {});
  }, [cfg.latitude, cfg.longitude, cfg.calculationMethod]);

  const searchCity = async (query: string) => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`
      );
      const data = await r.json();
      if (data?.[0]) {
        setCfg((c) => ({
          ...c,
          city: query,
          latitude: parseFloat(data[0].lat),
          longitude: parseFloat(data[0].lon),
        }));
        setDirty(true);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const update = <K extends keyof AdanConfig>(key: K, value: AdanConfig[K]) => {
    setCfg((c) => ({ ...c, [key]: value }));
    setDirty(true);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6" dir="rtl" style={{ background: "var(--ap-bg)", color: "var(--ap-text)", minHeight: "100vh" }}>
      <div>
        <h2 className="text-2xl font-bold text-[var(--ap-text)]">🕌 مواقيت الصلاة والأذان</h2>
        <p className="text-sm text-[var(--ap-muted)] mt-1">إدارة أوقات الصلاة، تنبيهات الأذان، أدوار الصلاة، واتجاه القبلة.</p>
      </div>

      {Object.keys(prayerTimes).length > 0 && (
        <div className="rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-5">
          <h3 className="text-lg font-bold mb-4">مواقيت اليوم — {cfg.city}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {PRAYERS.map((p) => (
              <div key={p.id} className="rounded-xl border border-[var(--ap-border)] bg-[var(--ap-active-bg)] p-4 text-center">
                <div className="text-2xl mb-1">{p.icon}</div>
                <div className="text-sm font-bold text-[var(--ap-text)]">{p.ar}</div>
                <div className="text-lg font-bold text-emerald-500 mt-1">
                  {prayerTimes[p.id.charAt(0).toUpperCase() + p.id.slice(1)] || prayerTimes[p.id] || "—"}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-5 space-y-5">
        <h3 className="text-lg font-bold">الإعدادات</h3>

        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">تفعيل نظام الأذان</span>
          <button
            onClick={() => update("enabled", !cfg.enabled)}
            className={`relative w-11 h-6 rounded-full transition-all ${cfg.enabled ? "bg-emerald-500" : "bg-[var(--ap-active-border)]"}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${cfg.enabled ? "start-[22px]" : "start-0.5"}`} />
          </button>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">المدينة</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={cfg.city}
              onChange={(e) => update("city", e.target.value)}
              placeholder="ابحث عن مدينتك..."
              className="flex-1 min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none focus:border-[var(--ap-active-border)]"
            />
            <button
              onClick={() => searchCity(cfg.city)}
              disabled={loading}
              className="px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all disabled:opacity-40"
            >
              {loading ? "..." : "بحث"}
            </button>
          </div>
          {cfg.latitude !== 0 && (
            <div className="text-[10px] text-[var(--ap-muted)] mt-1">
              الإحداثيات: {cfg.latitude.toFixed(4)}, {cfg.longitude.toFixed(4)}
            </div>
          )}
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">طريقة الحساب</label>
          <select
            value={cfg.calculationMethod}
            onChange={(e) => update("calculationMethod", e.target.value)}
            className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none cursor-pointer"
          >
            {CALC_METHODS.map((m) => (
              <option key={m.id} value={m.id}>{m.ar}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">قناة تنبيهات الأذان</label>
          <input
            type="text"
            value={cfg.notifyChannel}
            onChange={(e) => update("notifyChannel", e.target.value)}
            placeholder="#أذان أو معرف القناة"
            className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none focus:border-[var(--ap-active-border)]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">أدوار أوقات الصلاة (إعطاء رتبة تلقائياً)</label>
          <div className="space-y-2">
            {PRAYERS.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <span className="text-sm w-20 shrink-0">{p.icon} {p.ar}</span>
                <input
                  type="text"
                  value={cfg.prayerRoles[p.id] || ""}
                  onChange={(e) => update("prayerRoles", { ...cfg.prayerRoles, [p.id]: e.target.value })}
                  placeholder="معرف الرتبة (اختياري)"
                  className="flex-1 min-h-[36px] rounded-lg px-2 py-1.5 text-xs bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
            <input type="checkbox" checked={cfg.jumuahReminder} onChange={(e) => update("jumuahReminder", e.target.checked)} className="accent-emerald-500 w-4 h-4" />
            تذكير صلاة الجمعة
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
            <input type="checkbox" checked={cfg.qiblaDirection} onChange={(e) => update("qiblaDirection", e.target.checked)} className="accent-emerald-500 w-4 h-4" />
            اتجاه القبلة
          </label>
        </div>
      </div>

      {dirty && (
        <div className="sticky bottom-0 flex items-center gap-2 p-3 rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)]">
          <button onClick={() => { setDirty(false); }} className="flex-1 py-3 rounded-xl text-sm font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all">
            حفظ الإعدادات
          </button>
          <button onClick={() => setDirty(false)} className="px-4 py-3 rounded-xl text-sm font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border border-[var(--ap-border)]">
            تراجع
          </button>
        </div>
      )}
    </div>
  );
}
