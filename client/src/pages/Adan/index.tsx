import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, SectionCard, SaveBar } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import { Clock, Hash, MapPin, Navigation, Bell, Users } from "@/components/ui/glass-icons";

const PRAYERS = [
  { id: "fajr", ar: "الفجر", icon: "🌅" },
  { id: "dhuhr", ar: "الظهر", icon: "☀️" },
  { id: "asr", ar: "العصر", icon: "🌇" },
  { id: "maghrib", ar: "المغرب", icon: "🌆" },
  { id: "isha", ar: "العشاء", icon: "🌙" },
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
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr, t } = useTranslation();
  const [enabled, setEnabled] = useState(false);
  const [city, setCity] = useState("");
  const [lat, setLat] = useState(0);
  const [lng, setLng] = useState(0);
  const [method, setMethod] = useState("UmmAlQura");
  const [channel, setChannel] = useState("");
  const [prayerRoles, setPrayerRoles] = useState<Record<string, string>>({});
  const [jumuah, setJumuah] = useState(true);
  const [qibla, setQibla] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [prayerTimes, setPrayerTimes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!lat || !lng) return;
    fetch(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=${method}`)
      .then((r) => r.json())
      .then((d) => { if (d?.data?.timings) setPrayerTimes(d.data.timings); })
      .catch(() => {});
  }, [lat, lng, method]);

  const searchCity = async (query: string) => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`);
      const data = await r.json();
      if (data?.[0]) {
        setLat(parseFloat(data[0].lat));
        setLng(parseFloat(data[0].lon));
        setDirty(true);
      }
    } catch {} finally { setLoading(false); }
  };

  const touch = () => setDirty(true);

  return (
    <PageShell loading={loading}>
      <PageHeader
        title={isAr ? "مواقيت الصلاة والأذان" : "Prayer Times & Adan"}
        description={isAr ? "إدارة أوقات الصلاة، تنبيهات الأذان، أدوار الصلاة، واتجاه القبلة." : "Manage prayer times, Adan notifications, prayer roles, and Qibla direction."}
      />

      {/* Prayer Times Display */}
      {Object.keys(prayerTimes).length > 0 && (
        <SectionCard title={isAr ? `مواقيت اليوم — ${city}` : `Today — ${city}`}>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-3">
            {PRAYERS.map((p) => (
              <div key={p.id} className="text-center p-3 rounded-xl" style={{ background: colors.hoverBg || "var(--ap-active-bg)", border: `1px solid ${colors.border}` }}>
                <div className="text-xl mb-1">{p.icon}</div>
                <div className="text-sm font-bold" style={{ color: colors.text }}>{p.ar}</div>
                <div className="text-base font-bold mt-1" style={{ color: "#10b981" }}>
                  {prayerTimes[p.id.charAt(0).toUpperCase() + p.id.slice(1)] || prayerTimes[p.id] || "—"}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Enable Toggle */}
      <SectionCard>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold" style={{ color: colors.text }}>
            {isAr ? "تفعيل نظام الأذان" : "Enable Adan system"}
          </span>
          <Switch checked={enabled} onChange={(v) => { setEnabled(v); touch(); }} />
        </div>
      </SectionCard>

      {/* City + Method */}
      <SectionCard title={isAr ? "الموقع وطريقة الحساب" : "Location & Calculation Method"}>
        <div className="space-y-4 mt-2">
          <div>
            <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>
              {isAr ? "المدينة" : "City"}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={city}
                onChange={(e) => { setCity(e.target.value); touch(); }}
                placeholder={isAr ? "ابحث عن مدينتك..." : "Search your city..."}
                className="flex-1 h-10 rounded-xl px-3.5 text-sm outline-none transition-all border bg-secondary text-foreground focus:ring-2 focus:ring-[hsl(var(--brand)/0.2)] focus:border-[hsl(var(--brand)/0.4)]"
                style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text }}
              />
              <button
                onClick={() => searchCity(city)}
                disabled={loading}
                className="px-4 h-10 rounded-xl text-xs font-bold text-brand-foreground bg-brand hover:brightness-110 transition-all disabled:opacity-40"
              >
                {loading ? "..." : isAr ? "بحث" : "Search"}
              </button>
            </div>
            {lat !== 0 && (
              <div className="text-[10px] mt-1" style={{ color: colors.sub }}>
                {isAr ? `الإحداثيات: ${lat.toFixed(4)}, ${lng.toFixed(4)}` : `Coords: ${lat.toFixed(4)}, ${lng.toFixed(4)}`}
              </div>
            )}
          </div>

          <div>
            <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>
              {isAr ? "طريقة الحساب" : "Calculation Method"}
            </label>
            <select
              value={method}
              onChange={(e) => { setMethod(e.target.value); touch(); }}
              className="w-full h-10 rounded-xl px-3.5 text-sm outline-none cursor-pointer border bg-secondary text-foreground"
              style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text }}
            >
              {CALC_METHODS.map((m) => <option key={m.id} value={m.id}>{m.ar}</option>)}
            </select>
          </div>
        </div>
      </SectionCard>

      {/* Notification Channel */}
      <SectionCard title={isAr ? "قناة التنبيهات" : "Notification Channel"}>
        <div className="mt-2">
          <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>
            {isAr ? "قناة إرسال تنبيهات الأذان" : "Channel for Adan notifications"}
          </label>
          <input
            type="text"
            value={channel}
            onChange={(e) => { setChannel(e.target.value); touch(); }}
            placeholder="#أذان"
            className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground focus:ring-2 focus:ring-[hsl(var(--brand)/0.2)] focus:border-[hsl(var(--brand)/0.4)]"
            style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text }}
          />
        </div>
      </SectionCard>

      {/* Prayer Roles */}
      <SectionCard title={isAr ? "أدوار أوقات الصلاة" : "Prayer-Time Roles"}>
        <div className="space-y-2 mt-2">
          {PRAYERS.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <span className="text-sm w-24 shrink-0" style={{ color: colors.text }}>{p.icon} {p.ar}</span>
              <input
                type="text"
                value={prayerRoles[p.id] || ""}
                onChange={(e) => { setPrayerRoles((r) => ({ ...r, [p.id]: e.target.value })); touch(); }}
                placeholder={isAr ? "معرف الرتبة (اختياري)" : "Role ID (optional)"}
                className="flex-1 h-9 rounded-lg px-3 text-xs outline-none border bg-secondary text-foreground"
                style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text }}
              />
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Toggles */}
      <SectionCard title={isAr ? "خيارات إضافية" : "Additional Options"}>
        <div className="space-y-3 mt-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold" style={{ color: colors.text }}>
              {isAr ? "تذكير صلاة الجمعة" : "Jumu'ah reminder"}
            </span>
            <Switch checked={jumuah} onChange={(v) => { setJumuah(v); touch(); }} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold" style={{ color: colors.text }}>
              {isAr ? "اتجاه القبلة" : "Qibla direction"}
            </span>
            <Switch checked={qibla} onChange={(v) => { setQibla(v); touch(); }} />
          </div>
        </div>
      </SectionCard>

      <SaveBar dirty={dirty} onSave={() => setDirty(false)} onReset={() => setDirty(false)} />
    </PageShell>
  );
}
