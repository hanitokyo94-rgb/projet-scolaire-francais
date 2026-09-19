import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams } from "wouter";
import {
  Sunrise,
  SunMedium,
  Sun,
  SunDim,
  Sunset,
  Moon,
  MapPin,
  Clock,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  Compass,
  Bell,
  Check,
  Globe,
  SlidersHorizontal,
  Sparkles,
  Calendar,
  Volume2,
  Share2,
  Search,
  CheckCircle2,
  Pencil,
  Info,
  ShieldAlert,
} from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { LayoutTemplate } from "@/components/ui/glass-icons";
import { TimePicker } from "@/components/date-time";
import { PageShell, PageHeader, SectionCard, SubTabs, SaveBar, SettingRow } from "@/components/dashboard";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useGuildData } from "@/hooks/useGuildData";
import { useToast } from "@/hooks/use-toast";
import { EmbedModeSelector } from "@/components/embed-editor/EmbedModeSelector";
import type { IslamicConfig } from "@shared/config/islamic-defaults";
import {
  COUNTRIES_DATA,
  getCountryByCode,
  getCountryByName,
  type CountryInfo,
} from "./countries-data";

// ─── Prayer Definitions with Professional Lucide Icons (NO EMOJIS) ──────────

interface PrayerDef {
  id: string;
  ar: string;
  en: string;
  apiField: string;
  icon: typeof Sunrise;
  color: string;
  bg: string;
  border: string;
}

const PRAYER_DEFS: PrayerDef[] = [
  {
    id: "fajr",
    ar: "الفجر",
    en: "Fajr",
    apiField: "Fajr",
    icon: Sunrise,
    color: "#10b981",
    bg: "rgba(16, 185, 129, 0.1)",
    border: "rgba(16, 185, 129, 0.25)",
  },
  {
    id: "sunrise",
    ar: "الشروق",
    en: "Sunrise",
    apiField: "Sunrise",
    icon: SunMedium,
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.1)",
    border: "rgba(245, 158, 11, 0.25)",
  },
  {
    id: "dhuhr",
    ar: "الظهر",
    en: "Dhuhr",
    apiField: "Dhuhr",
    icon: Sun,
    color: "#f97316",
    bg: "rgba(249, 115, 22, 0.1)",
    border: "rgba(249, 115, 22, 0.25)",
  },
  {
    id: "asr",
    ar: "العصر",
    en: "Asr",
    apiField: "Asr",
    icon: SunDim,
    color: "#eab308",
    bg: "rgba(234, 179, 8, 0.1)",
    border: "rgba(234, 179, 8, 0.25)",
  },
  {
    id: "maghrib",
    ar: "المغرب",
    en: "Maghrib",
    apiField: "Maghrib",
    icon: Sunset,
    color: "#f43f5e",
    bg: "rgba(244, 63, 94, 0.1)",
    border: "rgba(244, 63, 94, 0.25)",
  },
  {
    id: "isha",
    ar: "العشاء",
    en: "Isha",
    apiField: "Isha",
    icon: Moon,
    color: "#6366f1",
    bg: "rgba(99, 102, 241, 0.1)",
    border: "rgba(99, 102, 241, 0.25)",
  },
];

const CALC_METHODS = [
  { id: "UmmAlQura", ar: "أم القرى (مكة المكرمة)", en: "Umm Al-Qura (Makkah)" },
  { id: "MWL", ar: "رابطة العالم الإسلامي", en: "Muslim World League" },
  { id: "Egyptian", ar: "الهيئة المصرية العامة للمساحة", en: "Egyptian General Authority" },
  { id: "ISNA", ar: "الجمعية الإسلامية لأمريكا الشمالية (ISNA)", en: "North America (ISNA)" },
  { id: "Karachi", ar: "جامعة العلوم الإسلامية بكراتشي", en: "Karachi University" },
  { id: "Tehran", ar: "معهد لواء الجيوفيزيائي بطهران", en: "Tehran University" },
  { id: "Gulf", ar: "منطقة الخليج العربي", en: "Gulf Region" },
  { id: "Kuwait", ar: "دولة الكويت", en: "Kuwait" },
  { id: "Qatar", ar: "دولة قطر", en: "Qatar" },
  { id: "Singapore", ar: "مجلس أوغاما إسلام سينغافورا (MUIS)", en: "Singapore" },
  { id: "France", ar: "مسلمو فرنسا (UOIF)", en: "France (UOIF)" },
  { id: "Turkey", ar: "رئاسة الشؤون الدينية (ديانت)", en: "Turkey (Diyanet)" },
  { id: "Russia", ar: "الإدارة الدينية لمسلمي روسيا", en: "Russia" },
];

const ADAN_TABS = ["timings", "alerts", "overrides", "appearance"] as const;
type AdanTab = (typeof ADAN_TABS)[number];

export default function AdanPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr } = useTranslation();
  const { toast } = useToast();
  const { channels, roles } = useGuildData(guildId);

  // ── Config State ──────────────────────────────────────────────────────────
  const [cfg, setCfg] = useState<IslamicConfig | null>(null);
  const [initialCfg, setInitialCfg] = useState<IslamicConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<AdanTab>("timings");

  // ── Location State ────────────────────────────────────────────────────────
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>("SA");
  const [customSearchQuery, setCustomSearchQuery] = useState("");
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);

  // ── Live Prayer Times from Aladhan API ────────────────────────────────────
  const [prayerTimes, setPrayerTimes] = useState<Record<string, string>>({});
  const [loadingPrayerTimes, setLoadingPrayerTimes] = useState(false);
  const [prayerTimesError, setPrayerTimesError] = useState(false);
  const [testSending, setTestSending] = useState(false);

  // Load configuration from server
  useEffect(() => {
    if (!guildId) return;
    api.get(`/islamic/${guildId}`)
      .then((res) => {
        setCfg(res.data);
        setInitialCfg(res.data);
        if (res.data?.adan?.country) {
          const matched = getCountryByName(res.data.adan.country) || getCountryByCode(res.data.adan.country);
          if (matched) setSelectedCountryCode(matched.code);
        }
      })
      .catch(() => {
        toast({
          title: isAr ? "خطأ في تحميل الإعدادات" : "Failed to load settings",
          variant: "destructive",
        });
      });
  }, [guildId, isAr, toast]);

  const adan = cfg?.adan;

  const patchAdan = useCallback((patch: Partial<NonNullable<typeof adan>>) => {
    setCfg((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        adan: {
          ...prev.adan,
          ...patch,
        },
      };
    });
    setDirty(true);
  }, []);

  // ── Live Timings Fetcher ──────────────────────────────────────────────────
  const fetchPrayerTimes = useCallback(async () => {
    if (!adan || !adan.lat || !adan.lng) return;
    setLoadingPrayerTimes(true);
    setPrayerTimesError(false);

    try {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      const dateStr = `${dd}-${mm}-${yyyy}`;

      try {
        const res = await api.get("/islamic/proxy/prayer-times", {
          params: {
            latitude: adan.lat,
            longitude: adan.lng,
            date: dateStr,
            method: adan.method || "UmmAlQura",
            timezone: adan.timezone || "Asia/Riyadh",
          },
        });
        if (res.data) {
          setPrayerTimes(res.data);
          return;
        }
      } catch {}

      // Fallback directly to Aladhan API if proxy fails
      const methodParam = encodeURIComponent(adan.method || "UmmAlQura");
      const tzParam = adan.timezone ? `&timezonestring=${encodeURIComponent(adan.timezone)}` : "";
      const url = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${adan.lat}&longitude=${adan.lng}&method=${methodParam}${tzParam}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error("Aladhan API response not ok");
      const json = await res.json();

      if (json?.data?.timings) {
        setPrayerTimes(json.data.timings);
      } else {
        setPrayerTimesError(true);
      }
    } catch {
      setPrayerTimesError(true);
    } finally {
      setLoadingPrayerTimes(false);
    }
  }, [adan?.lat, adan?.lng, adan?.method, adan?.timezone]);

  useEffect(() => {
    if (adan?.lat && adan?.lng) {
      fetchPrayerTimes();
    }
  }, [fetchPrayerTimes, adan?.lat, adan?.lng, adan?.method]);

  // ── Location Change Handlers ──────────────────────────────────────────────
  const activeCountry = useMemo<CountryInfo>(() => {
    return getCountryByCode(selectedCountryCode) || COUNTRIES_DATA[0];
  }, [selectedCountryCode]);

  const handleCountryChange = (code: string) => {
    setSelectedCountryCode(code);
    const country = getCountryByCode(code);
    if (!country) return;

    const firstCity = country.cities[0];
    patchAdan({
      country: country.name,
      state: "",
      cityName: firstCity ? firstCity.name : "",
      city: firstCity ? `${firstCity.name}, ${country.name}` : country.name,
      lat: firstCity?.lat ?? adan?.lat ?? 21.4225,
      lng: firstCity?.lng ?? adan?.lng ?? 39.8262,
      timezone: country.timezone || adan?.timezone || "Asia/Riyadh",
      method: country.defaultMethod || adan?.method || "MWL",
    });
  };

  const handleCitySelect = (cityName: string) => {
    const city = activeCountry.cities.find((c) => c.name === cityName);
    if (!city) return;

    patchAdan({
      cityName: city.name,
      city: `${city.name}, ${activeCountry.name}`,
      lat: city.lat ?? adan?.lat ?? 21.4225,
      lng: city.lng ?? adan?.lng ?? 39.8262,
    });
  };

  // ── Universal OpenStreetMap Geocoding Search ──────────────────────────────
  const handleUniversalSearch = async () => {
    if (!customSearchQuery.trim()) return;
    setIsSearchingLocation(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        customSearchQuery
      )}&limit=1`;
      const res = await fetch(url, { headers: { "User-Agent": "DorxBot/1.0" } });
      const data = await res.json();

      if (data && data[0]) {
        const item = data[0];
        const newLat = parseFloat(item.lat);
        const newLng = parseFloat(item.lon);
        const displayLabel = item.display_name.split(",").slice(0, 3).join(", ");

        patchAdan({
          city: displayLabel,
          cityName: customSearchQuery.trim(),
          lat: newLat,
          lng: newLng,
        });

        toast({
          title: isAr ? "تم تحديد الموقع بدقة" : "Location resolved successfully",
          description: displayLabel,
        });
      } else {
        toast({
          title: isAr ? "لم يتم العثور على المدينة" : "City not found",
          description: isAr
            ? "يرجى التحقق من صحة اسم المدينة والمحاولة مجددًا."
            : "Please verify the spelling and try again.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: isAr ? "فشل البحث عن الموقع" : "Search failed",
        variant: "destructive",
      });
    } finally {
      setIsSearchingLocation(false);
    }
  };

  // ── Manual Overrides Helpers ──────────────────────────────────────────────
  const adjustPrayerMinutes = (prayerId: string, deltaMinutes: number) => {
    if (!adan) return;
    const baseTime = adan.manualOverrides?.[prayerId] || (prayerTimes[prayerId] ? prayerTimes[prayerId].split(" ")[0] : "12:00");
    const [hStr, mStr] = baseTime.split(":");
    let h = parseInt(hStr || "12", 10);
    let m = parseInt(mStr || "0", 10);

    let total = h * 60 + m + deltaMinutes;
    total = (total + 1440) % 1440;
    const newH = String(Math.floor(total / 60)).padStart(2, "0");
    const newM = String(total % 60).padStart(2, "0");
    const newTime = `${newH}:${newM}`;

    const updated = { ...(adan.manualOverrides || {}) };
    updated[prayerId] = newTime;
    patchAdan({ manualOverrides: updated });
  };

  const resetPrayerOverride = (prayerId: string) => {
    if (!adan) return;
    const updated = { ...(adan.manualOverrides || {}) };
    delete updated[prayerId];
    patchAdan({ manualOverrides: updated });
  };

  // ── Save Changes ──────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!guildId || !cfg) return;
    setSaving(true);
    try {
      const res = await api.post(`/islamic/${guildId}/update`, { settings: cfg });
      if (res.data?.config) {
        setCfg(res.data.config);
        setInitialCfg(res.data.config);
      }
      setDirty(false);
      toast({
        title: isAr ? "تم حفظ إعدادات الأذان بنجاح" : "Adan settings saved successfully",
      });
    } catch {
      toast({
        title: isAr ? "فشل حفظ الإعدادات" : "Save failed",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (initialCfg) {
      setCfg(JSON.parse(JSON.stringify(initialCfg)));
      setDirty(false);
    }
  };

  // ── Test Adan Broadcast ───────────────────────────────────────────────────
  const triggerTestBroadcast = async () => {
    if (!guildId) return;
    setTestSending(true);
    try {
      await api.post(`/islamic/${guildId}/test-adan`);
      toast({
        title: isAr ? "تم إرسال تنبيه الأذان التجريبي" : "Test Adan broadcast sent",
      });
    } catch {
      toast({
        title: isAr ? "فشل إرسال التنبيه التجريبي" : "Failed to dispatch test broadcast",
        variant: "destructive",
      });
    } finally {
      setTestSending(false);
    }
  };

  // Channel & Role Options
  const channelOptions: SelectOption[] = useMemo(
    () =>
      channels
        .filter((c) => c.type === 0 || c.type === "GUILD_TEXT" || c.type === "text")
        .map((c) => ({ value: c.id, label: `# ${c.name}` })),
    [channels]
  );

  const roleOptions: SelectOption[] = useMemo(
    () => [
      { value: "", label: isAr ? "— بدون رتبة (إشعار عام) —" : "— None (General alert) —" },
      ...roles.map((r) => ({ value: r.id, label: `@ ${r.name}` })),
    ],
    [roles, isAr]
  );

  const countrySelectOptions: SelectOption[] = useMemo(
    () =>
      COUNTRIES_DATA.map((c) => ({
        value: c.code,
        label: isAr ? `${c.nameAr} (${c.name})` : `${c.name} (${c.nameAr})`,
      })),
    [isAr]
  );

  const citySelectOptions: SelectOption[] = useMemo(
    () =>
      activeCountry.cities.map((c) => ({
        value: c.name,
        label: isAr ? `${c.nameAr} (${c.name})` : `${c.name} (${c.nameAr})`,
      })),
    [activeCountry, isAr]
  );

  // Qibla Direction Computation
  const qiblaDeg = useMemo(() => {
    if (!adan?.lat || !adan?.lng) return 0;
    const lat1 = (adan.lat * Math.PI) / 180;
    const lng1 = (adan.lng * Math.PI) / 180;
    const lat2 = (21.4225 * Math.PI) / 180;
    const lng2 = (39.8262 * Math.PI) / 180;
    const y = Math.sin(lng2 - lng1);
    const x = Math.cos(lat1) * Math.tan(lat2) - Math.sin(lat1) * Math.cos(lng2 - lng1);
    const q = (Math.atan2(y, x) * 180) / Math.PI;
    return Math.round((q + 360) % 360);
  }, [adan?.lat, adan?.lng]);

  if (!cfg || !adan) {
    return <PageShell loading />;
  }

  const displayedPrayers = adan.showSunrise !== false ? PRAYER_DEFS : PRAYER_DEFS.filter((p) => p.id !== "sunrise");

  const tabs = [
    { key: "timings", label: isAr ? "مواقيت الصلاة والموقع" : "Timings & Location" },
    { key: "alerts", label: isAr ? "تنبيهات ورتب الأذان" : "Alerts & Roles" },
    { key: "overrides", label: isAr ? "التعديل اليدوي والقبلة" : "Overrides & Qibla" },
    { key: "appearance", label: isAr ? "المظهر ورسالة التنبيه" : "Appearance & Testing" },
  ];

  return (
    <PageShell>
      {/* ── Page Header with Master Switch ──────────────────────────────── */}
      <PageHeader
        title={isAr ? "مواقيت الصلاة والأذان" : "Prayer Times & Adan"}
        description={
          isAr
            ? "حساب مواقيت الصلاة بدقة فائقة عبر Aladhan API، تنبيهات الأذان التلقائية، والرتب المخصصة."
            : "Precision prayer calculations via Aladhan API, automated adan alerts, and role mentions."
        }
        actions={
          <div className="flex items-center gap-3 bg-secondary/40 px-3 py-1.5 rounded-xl border border-border/60">
            <span
              className="text-xs font-semibold"
              style={{ color: adan.enabled ? "#10b981" : colors.sub }}
            >
              {adan.enabled ? (isAr ? "النظام نشط" : "System Active") : isAr ? "معطل" : "Disabled"}
            </span>
            <Switch
              checked={adan.enabled}
              onCheckedChange={(v) => patchAdan({ enabled: v })}
              className="data-[state=checked]:bg-emerald-500"
            />
          </div>
        }
      />

      {/* ── Navigation SubTabs ─────────────────────────────────────────── */}
      <SubTabs
        tabs={tabs}
        active={activeTab}
        onChange={(k) => setActiveTab(k as AdanTab)}
      />

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: TIMINGS & LOCATION                                           */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === "timings" && (
        <div className="space-y-4">
          {/* Live Prayer Times Cards Grid */}
          <SectionCard
            icon={<Clock className="w-4 h-4" />}
            iconColor="#10b981"
            title={isAr ? "مواقيت اليوم المباشرة" : "Today's Live Timings"}
            description={
              adan.city
                ? isAr
                  ? `الموقع المعتمد: ${adan.city}`
                  : `Configured Location: ${adan.city}`
                : isAr
                ? "يرجى اختيار الدولة والمدينة لحساب المواقيت"
                : "Select country & city below to calculate prayer times"
            }
            actions={
              <Button
                variant="ghost"
                size="sm"
                onClick={fetchPrayerTimes}
                disabled={loadingPrayerTimes}
                className="text-xs flex items-center gap-1.5 hover:bg-secondary"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingPrayerTimes ? "animate-spin" : ""}`} />
                {isAr ? "تحديث" : "Refresh"}
              </Button>
            }
          >
            {loadingPrayerTimes ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl animate-pulse bg-secondary/50 border border-border/40"
                  />
                ))}
              </div>
            ) : prayerTimesError ? (
              <div className="p-4 rounded-2xl flex items-center justify-between mt-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                <div className="flex items-center gap-2 font-medium">
                  <AlertCircle className="w-4 h-4" />
                  {isAr ? "تعذر جلب المواقيت من Aladhan API" : "Failed to load timings from API"}
                </div>
                <Button size="sm" variant="outline" onClick={fetchPrayerTimes}>
                  {isAr ? "إعادة المحاولة" : "Retry"}
                </Button>
              </div>
            ) : Object.keys(prayerTimes).length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-3">
                {displayedPrayers.map((p) => {
                  const Icon = p.icon;
                  const apiTime = prayerTimes[p.apiField] ? prayerTimes[p.apiField].split(" ")[0] : "—";
                  const hasOverride = Boolean(adan.manualOverrides?.[p.id]);
                  const effectiveTime = hasOverride ? adan.manualOverrides[p.id] : apiTime;

                  return (
                    <div
                      key={p.id}
                      className="relative p-4 rounded-2xl flex flex-col justify-between transition-all bg-secondary/30 hover:bg-secondary/50"
                      style={{
                        border: hasOverride ? "1px solid #10b981" : `1px solid ${colors.border}`,
                      }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{ background: p.bg, color: p.color, border: `1px solid ${p.border}` }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        {hasOverride && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md text-emerald-400 bg-emerald-500/15 border border-emerald-500/30">
                            {isAr ? "معدل" : "Custom"}
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-xs font-bold block" style={{ color: colors.text }}>
                          {isAr ? p.ar : p.en}
                        </span>
                        <div
                          className="text-xl font-bold tracking-tight font-mono mt-1"
                          style={{ color: p.color }}
                          dir="ltr"
                        >
                          {effectiveTime}
                        </div>
                        {hasOverride && (
                          <div className="text-[10px] text-muted-foreground line-through opacity-70 mt-0.5" dir="ltr">
                            API: {apiTime}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-muted-foreground">
                {isAr ? "حدد الدولة والمدينة بالأسفل لعرض المواقيت" : "Select country & city below to view timings"}
              </div>
            )}
          </SectionCard>

          {/* Location Selector (Instant Curated Database + Custom Search) */}
          <SectionCard
            icon={<MapPin className="w-4 h-4" />}
            iconColor="#3b82f6"
            title={isAr ? "تحديد الدولة والمدينة" : "Location & City Selector"}
            description={
              isAr
                ? "قائمة فورية سريعة بجميع الدول العربية والإسلامية وعواصم العالم، مع إمكانية البحث عن أي مدينة."
                : "Instant directory of all Arab and major worldwide cities, with universal location search."
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
              {/* Country Select */}
              <div>
                <label className="text-xs font-semibold mb-1.5 block" style={{ color: colors.sub }}>
                  {isAr ? "الدولة" : "Country"}
                </label>
                <CustomSelect
                  value={selectedCountryCode}
                  onChange={handleCountryChange}
                  options={countrySelectOptions}
                  placeholder={isAr ? "اختر الدولة..." : "Select country..."}
                />
              </div>

              {/* City Select */}
              <div>
                <label className="text-xs font-semibold mb-1.5 block" style={{ color: colors.sub }}>
                  {isAr ? "المدينة الرئيسية" : "Major City"}
                </label>
                <CustomSelect
                  value={adan.cityName || activeCountry.cities[0]?.name || ""}
                  onChange={handleCitySelect}
                  options={citySelectOptions}
                  placeholder={isAr ? "اختر المدينة..." : "Select city..."}
                />
              </div>
            </div>

            {/* Universal Search Option */}
            <div className="mt-4 pt-4 border-t border-border/50">
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: colors.sub }}>
                {isAr ? "أو ابحث عن أي مدينة/بلدة في العالم:" : "Or search any city or town worldwide:"}
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={customSearchQuery}
                    onChange={(e) => setCustomSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleUniversalSearch()}
                    placeholder={isAr ? "اكتب اسم المدينة (مثال: طنطا، فاس، الخبر، مانشستر...)" : "Enter city name (e.g. Manchester, Dearborn...)"}
                    className="w-full h-10 ps-9 pe-3 rounded-xl border border-border bg-secondary/50 text-sm outline-none focus:border-primary transition-all"
                  />
                </div>
                <Button
                  onClick={handleUniversalSearch}
                  disabled={isSearchingLocation || !customSearchQuery.trim()}
                  className="px-4"
                >
                  {isSearchingLocation ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    isAr ? "بحث وتحديد" : "Search"
                  )}
                </Button>
              </div>
            </div>

            {/* Resolved Location Badge */}
            {adan.lat !== 0 && (
              <div className="mt-4 p-3 rounded-xl bg-secondary/40 border border-border/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-foreground font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    {isAr ? "الموقع المعتمد حالياً:" : "Current Location:"}{" "}
                    <strong className="text-foreground">{adan.city || adan.cityName}</strong>
                  </span>
                </div>
                <div className="font-mono text-muted-foreground flex gap-3 text-[11px]" dir="ltr">
                  <span>Lat: {adan.lat.toFixed(4)}</span>
                  <span>Lng: {adan.lng.toFixed(4)}</span>
                  <span>TZ: {adan.timezone || "Auto"}</span>
                </div>
              </div>
            )}
          </SectionCard>

          {/* Calculation Method */}
          <SectionCard
            icon={<SlidersHorizontal className="w-4 h-4" />}
            iconColor="#8b5cf6"
            title={isAr ? "طريقة الحساب الفلكي" : "Astronomical Calculation Method"}
            description={
              isAr
                ? "تحديد المنهجية الفقهية لحساب زوايا الفجر والعشاء المعتمدة في منطقتك الجغرافية."
                : "Calculation method for Fajr and Isha prayer angles recognized in your region."
            }
          >
            <div className="mt-3">
              <CustomSelect
                value={adan.method || "UmmAlQura"}
                onChange={(val) => patchAdan({ method: val })}
                options={CALC_METHODS.map((m) => ({
                  value: m.id,
                  label: isAr ? `${m.ar} — ${m.en}` : `${m.en} — ${m.ar}`,
                }))}
              />
            </div>
          </SectionCard>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: ALERTS & ROLES                                               */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === "alerts" && (
        <div className="space-y-4">
          {/* Notification Mode Selection */}
          <SectionCard
            icon={<Bell className="w-4 h-4" />}
            iconColor="#f59e0b"
            title={isAr ? "نمط إشعارات الأذان" : "Adan Notification Mode"}
            description={
              isAr
                ? "اختر ما إذا كان النظام يرسل تنبيهاً عاماً أو يمنشن رتب محددة لكل صلاة."
                : "Choose whether the bot posts general alerts or mentions specific roles per prayer."
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
              {[
                {
                  id: "none",
                  titleAr: "معطل (بدون إشعارات)",
                  titleEn: "Disabled (No alerts)",
                  descAr: "حساب المواقيت فقط داخل اللوحة بدون إرسال رسائل في الديسكورد.",
                  descEn: "Calculates timings only without sending messages to Discord.",
                },
                {
                  id: "simple",
                  titleAr: "إشعار بسيط (بدون رتب)",
                  titleEn: "Simple Alert (No roles)",
                  descAr: "إرسال بطاقة الأذان في الروم المحدد دون عمل Mention لأي رتبة.",
                  descEn: "Broadcasts adan card without pinging any server roles.",
                },
                {
                  id: "with_roles",
                  titleAr: "إشعار مخصص مع رتب",
                  titleEn: "Custom Alert with Roles",
                  descAr: "منشن رتب ديسكورد مخصصة لكل صلاة حسب رغبة الأعضاء.",
                  descEn: "Pings dedicated Discord roles per prayer as configured below.",
                },
              ].map((mode) => {
                const isSelected = (adan.notificationMode || "simple") === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => patchAdan({ notificationMode: mode.id as any })}
                    className="p-4 rounded-2xl text-start transition-all flex flex-col justify-between"
                    style={{
                      background: isSelected ? "rgba(16, 185, 129, 0.08)" : colors.card,
                      border: isSelected ? "1px solid #10b981" : `1px solid ${colors.border}`,
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold" style={{ color: isSelected ? "#10b981" : colors.text }}>
                          {isAr ? mode.titleAr : mode.titleEn}
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: colors.sub }}>
                        {isAr ? mode.descAr : mode.descEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Broadcast Channel */}
            <div className="mt-5 pt-4 border-t border-border/50">
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: colors.sub }}>
                {isAr ? "روم إرسال تنبيهات الأذان" : "Adan Broadcast Channel"}
              </label>
              <CustomSelect
                value={adan.channelId || ""}
                onChange={(val) => patchAdan({ channelId: val })}
                options={channelOptions}
                placeholder={isAr ? "اختر روم الأذان..." : "Select adan channel..."}
              />
            </div>
          </SectionCard>

          {/* Per-Prayer Role Selectors (Active when with_roles) */}
          {adan.notificationMode === "with_roles" && (
            <SectionCard
              icon={<ShieldAlert className="w-4 h-4" />}
              iconColor="#10b981"
              title={isAr ? "تحديد رتب التنبيه لكل صلاة" : "Per-Prayer Role Mentions"}
              description={
                isAr
                  ? "حدد الرتبة التي سيتم عمل Mention لها عند دخول موعد كل صلاة (اختياري بالكامل)."
                  : "Specify which Discord role gets pinged for each prayer (fully optional)."
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-3">
                {displayedPrayers.map((p) => {
                  const Icon = p.icon;
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-secondary/30 border border-border/50 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: p.bg, color: p.color }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-bold" style={{ color: colors.text }}>
                          {isAr ? `رتبة تنبيه ${p.ar}` : `${p.en} Alert Role`}
                        </span>
                      </div>
                      <CustomSelect
                        value={adan.prayerRoleIds?.[p.id] || ""}
                        onChange={(val) => {
                          const updated = { ...(adan.prayerRoleIds || {}) };
                          if (val) updated[p.id] = val;
                          else delete updated[p.id];
                          patchAdan({ prayerRoleIds: updated });
                        }}
                        options={roleOptions}
                        placeholder={isAr ? "اختر رتبة أو اتركها فارغة..." : "Select role or leave empty..."}
                      />
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          )}

          {/* Extra Islamic Reminders */}
          <SectionCard
            icon={<Calendar className="w-4 h-4" />}
            iconColor="#3b82f6"
            title={isAr ? "تنبيهات إسلامية إضافية" : "Additional Islamic Reminders"}
            description={
              isAr
                ? "تذكيرات تلقائية بصلاة الجمعة وسورة الكهف وإظهار وقت الشروق."
                : "Automated Friday khutbah reminders, Surat Al-Kahf, and Sunrise display."
            }
          >
            <div className="space-y-4 mt-2">
              <SettingRow
                label={isAr ? "إظهار وقت الشروق في اللوحة" : "Show Sunrise in Timings"}
                hint={isAr ? "إدراج وقت الشروق ضمن قائمة الصلوات اليومية" : "Include sunrise in the daily timings card"}
              >
                <Switch
                  checked={adan.showSunrise !== false}
                  onCheckedChange={(v) => patchAdan({ showSunrise: v })}
                />
              </SettingRow>

              <SettingRow
                label={isAr ? "تذكير صلاة الجمعة" : "Friday Prayer Reminder"}
                hint={isAr ? "إرسال تذكير أسبوعي قبل صلاة الجمعة بساعة" : "Dispatch weekly reminder 1h before Jumu'ah prayer"}
              >
                <Switch
                  checked={adan.jumuahReminder || false}
                  onCheckedChange={(v) => patchAdan({ jumuahReminder: v })}
                />
              </SettingRow>

              <SettingRow
                label={isAr ? "تضمين اتجاه القبلة في الإشعار" : "Include Qibla in Embed"}
                hint={isAr ? "عرض زاوية القبلة المحسوبة في بطاقة الأذان" : "Display computed Kaaba angle in the adan embed"}
              >
                <Switch
                  checked={adan.qiblaDirection || false}
                  onCheckedChange={(v) => patchAdan({ qiblaDirection: v })}
                />
              </SettingRow>
            </div>
          </SectionCard>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: MANUAL OVERRIDES & QIBLA                                     */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === "overrides" && (
        <div className="space-y-4">
          <SectionCard
            icon={<SlidersHorizontal className="w-4 h-4" />}
            iconColor="#10b981"
            title={isAr ? "تعديل مواقيت الصلوات يدوياً" : "Manual Prayer Time Overrides"}
            description={
              isAr
                ? "يمكنك تقديم أو تأخير أي صلاة بالدقائق لمطابقة تقويم مسجدك المحلي بدقة 100%."
                : "Shift any prayer time by minutes to match your local mosque calendar exactly."
            }
          >
            <div className="space-y-3 mt-3">
              {displayedPrayers.map((p) => {
                const Icon = p.icon;
                const apiTime = prayerTimes[p.apiField] ? prayerTimes[p.apiField].split(" ")[0] : "—";
                const hasOverride = Boolean(adan.manualOverrides?.[p.id]);
                const effectiveTime = hasOverride ? adan.manualOverrides[p.id] : apiTime;

                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl bg-secondary/30 border border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: p.bg, color: p.color }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold" style={{ color: colors.text }}>
                            {isAr ? p.ar : p.en}
                          </span>
                          {hasOverride && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded text-emerald-400 bg-emerald-500/10 border border-emerald-500/25">
                              {isAr ? "معدل" : "Custom"}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {isAr ? "وقت الـ API الأصلي:" : "Original API:"} <strong className="font-mono">{apiTime}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      {/* Effective Time Display / Custom Input — shared TimePicker */}
                      <div className="w-28 shrink-0">
                        <TimePicker
                          value={effectiveTime}
                          onChange={(val) => {
                            const updated = { ...(adan.manualOverrides || {}) };
                            if (val) updated[p.id] = val;
                            else delete updated[p.id];
                            patchAdan({ manualOverrides: updated });
                          }}
                          className="[&>button]:h-8 [&>button]:rounded-lg [&>button]:px-2.5 [&>button]:font-mono [&>button]:text-sm [&>button]:font-bold"
                          testId={`adan-time-${p.id}`}
                        />
                      </div>

                      {/* Minute quick buttons */}
                      <button
                        type="button"
                        onClick={() => adjustPrayerMinutes(p.id, -5)}
                        className="h-8 px-2 rounded-lg bg-secondary/60 hover:bg-secondary border border-border text-xs font-mono"
                        title={isAr ? "تأخير 5 دقائق" : "-5 mins"}
                      >
                        -5m
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustPrayerMinutes(p.id, 5)}
                        className="h-8 px-2 rounded-lg bg-secondary/60 hover:bg-secondary border border-border text-xs font-mono"
                        title={isAr ? "تقديم 5 دقائق" : "+5 mins"}
                      >
                        +5m
                      </button>

                      {/* Reset override button */}
                      {hasOverride && (
                        <button
                          type="button"
                          onClick={() => resetPrayerOverride(p.id)}
                          className="h-8 px-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10 transition-all flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {isAr ? "استعادة" : "Reset"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          {/* Qibla Direction Compass Card */}
          <SectionCard
            icon={<Compass className="w-4 h-4" />}
            iconColor="#f59e0b"
            title={isAr ? "اتجاه القبلة نحو مكة المكرمة" : "Qibla Direction to Makkah"}
            description={
              isAr
                ? "حساب الزاوية الجغرافية الدقيقة للقبلة استناداً إلى إحداثيات موقعك الحالي."
                : "Precise astronomical compass bearing toward the Kaaba based on your coordinates."
            }
          >
            <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-4">
              {/* Visual Compass */}
              <div className="relative w-36 h-36 rounded-full border-2 border-border bg-secondary/30 flex items-center justify-center shadow-inner">
                <span className="absolute top-1 text-[10px] font-bold text-primary">N</span>
                <span className="absolute bottom-1 text-[10px] font-bold text-muted-foreground">S</span>
                <span className="absolute end-1 text-[10px] font-bold text-muted-foreground">E</span>
                <span className="absolute start-1 text-[10px] font-bold text-muted-foreground">W</span>

                {/* Kaaba pointer needle */}
                <div
                  className="absolute w-full h-full flex items-center justify-center transition-transform duration-700 pointer-events-none"
                  style={{ transform: `rotate(${qiblaDeg}deg)` }}
                >
                  <div className="w-1.5 h-16 bg-gradient-to-t from-transparent via-amber-500 to-emerald-400 rounded-full shadow-lg" />
                </div>

                <div className="w-4 h-4 rounded-full bg-primary/20 border border-primary z-10 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                </div>
              </div>

              {/* Compass Details */}
              <div className="space-y-2 text-center sm:text-start">
                <div className="text-2xl font-black font-mono tracking-tight text-foreground" dir="ltr">
                  {qiblaDeg}° <span className="text-xs text-muted-foreground font-sans">{isAr ? "من الشمال" : "from North"}</span>
                </div>
                <p className="text-xs text-muted-foreground max-w-sm">
                  {isAr
                    ? `تبعد الكعبة المشرفة في مكة المكرمة بزاوية ${qiblaDeg} درجة في اتجاه عقارب الساعة من الشمال الحقيقي.`
                    : `The Holy Kaaba in Makkah is positioned at ${qiblaDeg}° clockwise bearing from true North.`}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: APPEARANCE & TESTING                                         */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === "appearance" && (
        <div className="space-y-4">
          <SectionCard
            icon={<LayoutTemplate className="w-4 h-4" />}
            iconColor="#a855f7"
            title={isAr ? "شكل إشعار الأذان في ديسكورد" : "Adan Discord Message Style"}
            description={
              isAr
                ? "تحديد النمط الجمالي لرسالة الأذان (إيمبيد عادي، حاويات v2، صورة فقط، أو رسالة عادية)."
                : "Choose visual presentation format for prayer notification broadcasts."
            }
          >
            <div className="pt-2">
              <EmbedModeSelector
                mode={(adan.embedStyle as any) || "classic"}
                onChange={(m) => patchAdan({ embedStyle: m })}
                isAr={isAr}
                supported={["classic"]}
              />
            </div>
          </SectionCard>

          <SectionCard
            icon={<Sparkles className="w-4 h-4" />}
            iconColor="#10b981"
            title={isAr ? "إرسال تنبيه أذان تجريبي" : "Test Adan Broadcast"}
            description={
              isAr
                ? "اختبار إرسال بطاقة الأذان فورياً إلى الروم المحدد للتأكد من المظهر والتنبيهات."
                : "Dispatch a live test Adan card to the broadcast channel to verify appearance and mentions."
            }
            actions={
              <Button
                onClick={triggerTestBroadcast}
                disabled={testSending || !adan.channelId}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testSending ? "animate-spin" : ""}`} />
                {isAr ? "إرسال إشعار تجريبي الآن" : "Send Test Alert Now"}
              </Button>
            }
          >
            {!adan.channelId ? (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                {isAr
                  ? "يرجى تحديد روم إرسال الأذان في تبويب (تنبيهات ورتب الأذان) أولاً للتمكن من الاختبار."
                  : "Please select an adan channel in the (Alerts & Roles) tab first before testing."}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                {isAr
                  ? `سيتم إرسال تنبيه تجريبي لصلاة الظهر إلى القناة المحددة مع التأكد من كافة الصلاحيات.`
                  : `A sample Dhuhr prayer alert will be broadcasted to the designated channel.`}
              </p>
            )}
          </SectionCard>
        </div>
      )}

      {/* ── Fixed SaveBar when changes exist ─────────────────────────────── */}
      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={handleSave}
        onReset={handleReset}
      />
    </PageShell>
  );
}
