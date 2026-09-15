import { useEffect, useMemo, useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, SectionCard, SaveBar } from "@/components/dashboard";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Play, Star, Search, Settings } from "lucide-react";
import { api } from "@/lib/api";
import { useGuildData } from "@/hooks/useGuildData";
import type { IslamicConfig } from "@shared/config/islamic-defaults";

interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

interface Ayah {
  numberInSurah: number;
  text: string;
  number: number;
}

const RECITERS = [
  { id: "ar.alafasy", ar: "مشاري العفاسي", en: "Mishary Alafasy" },
  { id: "ar.abdurrahmaansudais", ar: "عبد الرحمن السديس", en: "Abdurrahmaan Sudais" },
  { id: "ar.minshawi", ar: "محمد المنشاوي", en: "Mohamed Minshawi" },
  { id: "ar.abdulbasitmurattal", ar: "عبد الباسط (مرتل)", en: "Abdul Basit (Murattal)" },
  { id: "ar.husary", ar: "محمود الحصري", en: "Mahmoud Husary" },
  { id: "ar.mahermuaiqly", ar: "ماهر المعيقلي", en: "Maher Al Muaiqly" },
  { id: "ar.ahmedajamy", ar: "أحمد العجمي", en: "Ahmed Al Ajamy" },
  { id: "ar.hanirifai", ar: "هاني الرفاعي", en: "Hani Ar-Rifai" },
];

export default function QuranPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr } = useTranslation();
  const { channels } = useGuildData(guildId);
  const [cfg, setCfg] = useState<IslamicConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);

  // Load live config
  useEffect(() => {
    if (!guildId) return;
    api.get(`/islamic/${guildId}`).then((res) => setCfg(res.data)).catch(() => {});
  }, [guildId]);

  useEffect(() => {
    fetch("https://api.alquran.cloud/v1/surah")
      .then((r) => r.json())
      .then((d) => { if (d?.data) setSurahs(d.data); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedSurah) return;
    setLoading(true);
    setAyahs([]);
    fetch(`https://api.alquran.cloud/v1/surah/${selectedSurah}/quran-uthmani`)
      .then((r) => r.json())
      .then((d) => { if (d?.data?.ayahs) setAyahs(d.data.ayahs); setLoading(false); })
      .catch(() => setLoading(false));
  }, [selectedSurah]);

  // stop audio when leaving the reader
  useEffect(() => () => { audio?.pause(); }, [audio]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter((s) => s.name.includes(q) || s.englishName.toLowerCase().includes(q) || String(s.number) === q);
  }, [surahs, search]);

  const quran = cfg?.quran;
  const patchQuran = (patch: Partial<NonNullable<typeof quran>>) => {
    if (!cfg) return;
    setCfg({ ...cfg, quran: { ...cfg.quran, ...patch } });
    setDirty(true);
  };

  const save = async () => {
    if (!guildId || !cfg) return;
    setSaving(true);
    try {
      const res = await api.post(`/islamic/${guildId}/update`, { settings: cfg });
      setCfg(res.data.config);
      setDirty(false);
    } catch {} finally { setSaving(false); }
  };

  const toggleBookmark = (sn: number, an: number) => {
    const key = `${sn}:${an}`;
    setBookmarks((b) => { const n = new Set(b); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  };

  const playAyah = (sn: number, an: number) => {
    audio?.pause();
    const a = new Audio(`https://cdn.islamic.network/quran/audio/128/${cfg?.quran.reciter || "ar.alafasy"}/${sn}${an.toString().padStart(3, "0")}.mp3`);
    a.play().catch(() => {});
    setAudio(a);
  };

  const channelOptions: SelectOption[] = channels
    .filter((c) => c.type === 0 || c.type === "GUILD_TEXT" || c.type === "text")
    .map((c) => ({ value: c.id, label: `#${c.name}` }));

  const currentSurah = surahs.find((s) => s.number === selectedSurah);

  return (
    <PageShell loading={loading && !selectedSurah}>
      <PageHeader
        title={isAr ? "المصحف الشريف" : "Holy Quran"}
        description={isAr ? "قراءة واستماع للقرآن الكريم مع التفسير وإشارات المرجعية وآية اليوم." : "Read and listen to the Holy Quran with bookmarks and Ayah of the day."}
        actions={
          <button onClick={() => setShowSettings((s) => !s)} className="inline-flex items-center gap-2 px-3 h-10 rounded-xl text-sm font-semibold border border-card-border bg-secondary text-foreground hover:border-[hsl(var(--brand)/0.4)] transition-all">
            <Settings size={14} /> {isAr ? "إعدادات" : "Settings"}
          </button>
        }
      />

      {/* Settings Panel — real, saved config */}
      {showSettings && cfg && quran && (
        <SectionCard title={isAr ? "الإعدادات" : "Settings"}>
          <div className="mt-3 space-y-4">
            <div>
              <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "القارئ" : "Reciter"}</label>
              <CustomSelect
                value={quran.reciter}
                onChange={(v) => patchQuran({ reciter: v })}
                options={RECITERS.map((r) => ({ value: r.id, label: isAr ? r.ar : r.en }))}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "آية اليوم" : "Ayah of the day"}</span>
              <Switch checked={quran.ayahOfDayEnabled} onCheckedChange={(v) => patchQuran({ ayahOfDayEnabled: v })} />
            </div>
            {quran.ayahOfDayEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "قناة النشر" : "Post channel"}</label>
                  <CustomSelect
                    value={quran.channelId}
                    onChange={(v) => patchQuran({ channelId: v })}
                    placeholder={isAr ? "اختر قناة..." : "Select a channel..."}
                    options={channelOptions}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "وقت النشر اليومي" : "Daily post time"}</label>
                  <input type="time" value={quran.postTime} onChange={(e) => patchQuran({ postTime: e.target.value })} className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border, colorScheme: "light dark" }} />
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      )}

      {/* Surah List or Ayah Reader */}
      {!selectedSurah ? (
        <SectionCard>
          {/* Search */}
          <div className="relative mb-4">
            <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3" style={{ color: colors.sub }} />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={isAr ? "ابحث عن سورة..." : "Search surah..."} className="w-full h-10 rounded-xl ps-9 pe-3 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border }} />
          </div>
          {/* Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSurahs.map((s) => (
              <button key={s.number} onClick={() => setSelectedSurah(s.number)} className="p-4 rounded-xl text-start transition-all hover:border-[hsl(var(--brand)/0.4)]" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid rgba(16,185,129,0.3)" }}>{s.number}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold" style={{ color: colors.text }}>{s.name}</div>
                    <div className="text-xs" style={{ color: colors.sub }}>{s.englishName} · {s.numberOfAyahs} · {s.revelationType === "Meccan" ? "مكية" : "مدنية"}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </SectionCard>
      ) : (
        <SectionCard>
          {/* Surah header */}
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => { setSelectedSurah(null); setAyahs([]); }} className="inline-flex items-center gap-2 px-3 h-10 rounded-xl text-sm font-semibold border border-card-border bg-secondary text-foreground hover:border-[hsl(var(--brand)/0.4)] transition-all">
              <ArrowLeft size={14} /> {isAr ? "رجوع" : "Back"}
            </button>
            <div className="text-center">
              <div className="text-xl font-bold" style={{ color: colors.text }}>{currentSurah?.name}</div>
              <div className="text-xs" style={{ color: colors.sub }}>{currentSurah?.numberOfAyahs} {isAr ? "آية" : "ayahs"} · {currentSurah?.revelationType === "Meccan" ? "مكية" : "مدنية"}</div>
            </div>
            <div className="w-20" />
          </div>

          {/* Ayahs */}
          {loading ? (
            <div className="text-center py-12" style={{ color: colors.sub }}>{isAr ? "جاري التحميل..." : "Loading..."}</div>
          ) : (
            <div className="text-lg leading-loose" style={{ color: colors.text, textAlign: "justify" }}>
              {ayahs.map((a) => (
                <span key={a.numberInSurah}>
                  {a.text}{" "}
                  <button onClick={() => playAyah(selectedSurah!, a.numberInSurah)} className="inline-flex items-center justify-center w-6 h-6 rounded-full mx-1 transition-all" style={{ background: "rgba(16,185,129,0.15)", color: "#10b981" }} title="استماع"><Play size={10} /></button>
                  <button onClick={() => toggleBookmark(selectedSurah!, a.numberInSurah)} className="inline-flex items-center justify-center w-6 h-6 rounded-full mx-0.5 transition-all" style={{ background: bookmarks.has(`${selectedSurah}:${a.numberInSurah}`) ? "rgba(245,158,11,0.2)" : "var(--ap-active-bg)", color: bookmarks.has(`${selectedSurah}:${a.numberInSurah}`) ? "#f59e0b" : colors.sub }} title="حفظ"><Star size={10} /></button>
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full mx-1 text-[10px] font-bold" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", color: colors.sub }}>{a.numberInSurah}</span>
                  {" "}
                </span>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setDirty(false)} />
    </PageShell>
  );
}
