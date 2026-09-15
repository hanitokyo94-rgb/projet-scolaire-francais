import { useEffect, useMemo, useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, SectionCard, SaveBar } from "@/components/dashboard";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { useGuildData } from "@/hooks/useGuildData";
import type { IslamicConfig } from "@shared/config/islamic-defaults";

const PRAYERS = [
  { id: "fajr", ar: "الفجر", en: "Fajr", icon: "🌅" },
  { id: "dhuhr", ar: "الظهر", en: "Dhuhr", icon: "☀️" },
  { id: "asr", ar: "العصر", en: "Asr", icon: "🌇" },
  { id: "maghrib", ar: "المغرب", en: "Maghrib", icon: "🌆" },
  { id: "isha", ar: "العشاء", en: "Isha", icon: "🌙" },
];

const CALC_METHODS = [
  { id: "UmmAlQura", ar: "أم القرى (مكة)", en: "Umm Al-Qura (Makkah)" },
  { id: "MWL", ar: "رابطة العالم الإسلامي", en: "Muslim World League" },
  { id: "Egyptian", ar: "الهيئة المصرية العامة", en: "Egyptian General Authority" },
  { id: "ISNA", ar: "أمريكا الشمالية", en: "North America (ISNA)" },
  { id: "Karachi", ar: "كراتشي", en: "Karachi" },
  { id: "Tehran", ar: "طهران", en: "Tehran" },
];

export default function AdanPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr } = useTranslation();
  const { channels } = useGuildData(guildId);
  const [cfg, setCfg] = useState<IslamicConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searching, setSearching] = useState(false);
  const [prayerTimes, setPrayerTimes] = useState<Record<string, string>>({});
  const [cityInput, setCityInput] = useState("");

  // Load the live config
  useEffect(() => {
    if (!guildId) return;
    api.get(`/islamic/${guildId}`)
      .then((res) => { setCfg(res.data); setCityInput(res.data?.adan?.city || ""); })
      .catch(() => {});
  }, [guildId]);

  // Live prayer-times preview once coordinates are known
  useEffect(() => {
    const adan = cfg?.adan;
    if (!adan?.lat || !adan?.lng) return;
    const tz = adan.timezone ? `&timezonestring=${encodeURIComponent(adan.timezone)}` : "";
    fetch(`https://api.aladhan.com/v1/timings?latitude=${adan.lat}&longitude=${adan.lng}&method=${encodeURIComponent(adan.method)}${tz}`)
      .then((r) => r.json())
      .then((d) => { if (d?.data?.timings) setPrayerTimes(d.data.timings); })
      .catch(() => {});
  }, [cfg?.adan?.lat, cfg?.adan?.lng, cfg?.adan?.method, cfg?.adan?.timezone]);

  const channelOptions: SelectOption[] = useMemo(
    () => channels
      .filter((c) => c.type === 0 || c.type === "GUILD_TEXT" || c.type === "text")
      .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [channels],
  );

  if (!cfg) {
    return (
      <PageShell loading>
        <PageHeader title={isAr ? "مواقيت الصلاة والأذان" : "Prayer Times & Adan"} description="" />
      </PageShell>
    );
  }

  const adan = cfg.adan;
  const patchAdan = (patch: Partial<typeof adan>) => {
    setCfg({ ...cfg, adan: { ...adan, ...patch } });
    setDirty(true);
  };

  const searchCity = async () => {
    const query = cityInput.trim();
    if (!query) return;
    setSearching(true);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`);
      const data = await r.json();
      if (data?.[0]) {
        patchAdan({
          city: query,
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
        });
      }
    } catch {} finally { setSearching(false); }
  };

  const save = async () => {
    if (!guildId) return;
    setSaving(true);
    try {
      const res = await api.post(`/islamic/${guildId}/update`, { settings: cfg });
      setCfg(res.data.config);
      setDirty(false);
    } catch {} finally { setSaving(false); }
  };

  const inputClass = `flex-1 h-10 rounded-xl px-3.5 text-sm outline-none transition-all border bg-secondary text-foreground focus:ring-2 focus:ring-[hsl(var(--brand)/0.2)] focus:border-[hsl(var(--brand)/0.4)]`;

  return (
    <PageShell loading={searching}>
      <PageHeader
        title={isAr ? "مواقيت الصلاة والأذان" : "Prayer Times & Adan"}
        description={isAr ? "إدارة أوقات الصلاة، تنبيهات الأذان، أدوار الصلاة، واتجاه القبلة." : "Manage prayer times, Adan notifications, prayer roles, and Qibla direction."}
      />

      {/* Prayer Times Display */}
      {Object.keys(prayerTimes).length > 0 && (
        <SectionCard title={isAr ? "مواقيت اليوم" : "Today's Prayer Times"}>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-3">
            {PRAYERS.map((p) => (
              <div key={p.id} className="text-center p-3 rounded-xl" style={{ background: "var(--ap-active-bg)", border: `1px solid ${colors.border}` }}>
                <div className="text-xl mb-1">{p.icon}</div>
                <div className="text-sm font-bold" style={{ color: colors.text }}>{isAr ? p.ar : p.en}</div>
                <div className="text-base font-bold mt-1" style={{ color: "#10b981" }}>
                  {prayerTimes[p.id.charAt(0).toUpperCase() + p.id.slice(1)] || "—"}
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
          <Switch checked={adan.enabled} onCheckedChange={(v) => patchAdan({ enabled: v })} />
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
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") searchCity(); }}
                placeholder={isAr ? "ابحث عن مدينتك..." : "Search your city..."}
                className={inputClass}
                style={{ borderColor: colors.border, background: "var(--ap-active-bg)", color: colors.text }}
              />
              <button
                onClick={searchCity}
                disabled={searching}
                className="px-4 h-10 rounded-xl text-xs font-bold text-brand-foreground bg-brand hover:brightness-110 transition-all disabled:opacity-40"
              >
                {searching ? "..." : isAr ? "بحث" : "Search"}
              </button>
            </div>
            {adan.lat !== 0 && (
              <div className="text-[10px] mt-1" style={{ color: colors.sub }}>
                {isAr ? `الإحداثيات: ${adan.lat.toFixed(4)}, ${adan.lng.toFixed(4)}` : `Coords: ${adan.lat.toFixed(4)}, ${adan.lng.toFixed(4)}`}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>
                {isAr ? "طريقة الحساب" : "Calculation Method"}
              </label>
              <CustomSelect
                value={adan.method}
                onChange={(v) => patchAdan({ method: v })}
                options={CALC_METHODS.map((m) => ({ value: m.id, label: isAr ? m.ar : m.en }))}
              />
            </div>
            <div>
              <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>
                {isAr ? "المنطقة الزمنية (اختياري)" : "Timezone (optional)"}
              </label>
              <input
                type="text"
                value={adan.timezone}
                onChange={(e) => patchAdan({ timezone: e.target.value })}
                placeholder="Africa/Cairo"
                dir="ltr"
                className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground"
                style={{ borderColor: colors.border, background: "var(--ap-active-bg)", color: colors.text }}
              />
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Notification Channel */}
      <SectionCard title={isAr ? "قناة التنبيهات" : "Notification Channel"}>
        <div className="mt-2">
          <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>
            {isAr ? "قناة إرسال تنبيهات الأذان" : "Channel for Adan notifications"}
          </label>
          <CustomSelect
            value={adan.channelId}
            onChange={(v) => patchAdan({ channelId: v })}
            placeholder={isAr ? "اختر قناة..." : "Select a channel..."}
            options={channelOptions}
          />
        </div>
      </SectionCard>

      {/* Prayer Roles */}
      <SectionCard title={isAr ? "أدوار أوقات الصلاة" : "Prayer-Time Roles"}>
        <div className="space-y-2 mt-2">
          {PRAYERS.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <span className="text-sm w-28 shrink-0" style={{ color: colors.text }}>{p.icon} {isAr ? p.ar : p.en}</span>
              <input
                type="text"
                value={adan.prayerRoleIds?.[p.id] || ""}
                onChange={(e) => patchAdan({ prayerRoleIds: { ...adan.prayerRoleIds, [p.id]: e.target.value.replace(/\D/g, "") } })}
                placeholder={isAr ? "معرف الرتبة (اختياري)" : "Role ID (optional)"}
                dir="ltr"
                className="flex-1 h-9 rounded-lg px-3 text-xs outline-none border bg-secondary text-foreground"
                style={{ borderColor: colors.border, background: "var(--ap-active-bg)", color: colors.text }}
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
            <Switch checked={adan.jumuahReminder} onCheckedChange={(v) => patchAdan({ jumuahReminder: v })} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold" style={{ color: colors.text }}>
                {isAr ? "اتجاه القبلة" : "Qibla direction"}
              </span>
              <p className="text-[11px]" style={{ color: colors.sub }}>
                {isAr ? "تُضاف زاوية القبلة إلى تنبيه الأذان" : "Qibla bearing is added to the Adan embed"}
              </p>
            </div>
            <Switch checked={adan.qiblaDirection} onCheckedChange={(v) => patchAdan({ qiblaDirection: v })} />
          </div>
          {adan.qiblaDirection && adan.lat !== 0 && (
            <p className="text-[11px]" style={{ color: isDark ? "#9aa0a6" : "#5f6368" }} dir="ltr">
              Qibla: {qibla(adan.lat, adan.lng).toFixed(1)}° from North
            </p>
          )}
        </div>
      </SectionCard>

      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setDirty(false)} />
    </PageShell>
  );
}

/** Qibla bearing via the great-circle formula toward the Kaaba. */
function qibla(lat: number, lng: number): number {
  const K = { lat: 21.4224779, lng: 39.8251832 };
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLng = toRad(K.lng - lng);
  const y = Math.sin(dLng);
  const x = Math.cos(toRad(lat)) * Math.tan(toRad(K.lat)) - Math.sin(toRad(lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
