import { useState, useEffect, useMemo } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, SectionCard, SubTabs } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Play, Star, Search, Settings } from "lucide-react";

interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

const RECITERS = [
  { id: "ar.alafasy", ar: "مشاري العفاسي" },
  { id: "ar.abdurrahmaansudais", ar: "عبد الرحمن السديس" },
  { id: "ar.minshawi", ar: "محمد المنشاوي" },
  { id: "ar.abdulbasitmurattal", ar: "عبد الباسط (مرتل)" },
  { id: "ar.husary", ar: "محمود الحصري" },
  { id: "ar.mahermuaiqly", ar: "ماهر المعيقلي" },
  { id: "ar.ahmedajamy", ar: "أحمد العجمي" },
  { id: "ar.hanirifai", ar: "هاني الرفاعي" },
];

const TAFSIR_EDITIONS = [
  { id: "ar.muyassar", ar: "التفسير الميسر" },
  { id: "ar.jalalayn", ar: "تفسير الجلالين" },
  { id: "ar.tabari", ar: "تفسير الطبري" },
  { id: "ar.qurtubi", ar: "تفسير القرطبي" },
];

export default function QuranPage() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr, t } = useTranslation();
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [ayahs, setAyahs] = useState<any[]>([]);
  const [tafsir, setTafsir] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const [reciter, setReciter] = useState("ar.alafasy");
  const [showTafsir, setShowTafsir] = useState(false);
  const [tafsirEdition, setTafsirEdition] = useState("ar.muyassar");
  const [autoPost, setAutoPost] = useState(false);
  const [autoPostChannel, setAutoPostChannel] = useState("");

  useEffect(() => {
    fetch("https://api.alquran.cloud/v1/surah")
      .then((r) => r.json())
      .then((d) => { if (d?.data) setSurahs(d.data); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedSurah) return;
    setLoading(true);
    setAyahs([]); setTafsir({});
    fetch(`https://api.alquran.cloud/v1/surah/${selectedSurah}/quran-uthmani`)
      .then((r) => r.json())
      .then((d) => { if (d?.data?.ayahs) setAyahs(d.data.ayahs); setLoading(false); })
      .catch(() => setLoading(false));
  }, [selectedSurah]);

  useEffect(() => {
    if (!selectedSurah || !showTafsir) return;
    fetch(`https://api.alquran.cloud/v1/surah/${selectedSurah}/${tafsirEdition}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.data?.ayahs) {
          const t: Record<number, string> = {};
          d.data.ayahs.forEach((a: any) => { t[a.numberInSurah] = a.text; });
          setTafsir(t);
        }
      })
      .catch(() => {});
  }, [selectedSurah, showTafsir, tafsirEdition]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter((s) => s.name.includes(q) || s.englishName.toLowerCase().includes(q) || String(s.number) === q);
  }, [surahs, search]);

  const toggleBookmark = (sn: number, an: number) => {
    const key = `${sn}:${an}`;
    setBookmarks((b) => { const n = new Set(b); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  };

  const playAyah = (sn: number, an: number) => {
    const audio = new Audio(`https://cdn.islamic.network/quran/audio/128/${reciter}/${sn}${an.toString().padStart(3, "0")}.mp3`);
    audio.play().catch(() => {});
  };

  const currentSurah = surahs.find((s) => s.number === selectedSurah);

  return (
    <PageShell loading={loading && !selectedSurah}>
      <PageHeader
        title={isAr ? "المصحف الشريف" : "Holy Quran"}
        description={isAr ? "قراءة واستماع للقرآن الكريم مع التفسير والترجمة والإشارات." : "Read and listen to the Holy Quran with Tafsir, translation, and bookmarks."}
        actions={
          <button onClick={() => setShowSettings((s) => !s)} className="inline-flex items-center gap-2 px-3 h-10 rounded-xl text-sm font-semibold border border-card-border bg-secondary text-foreground hover:border-[hsl(var(--brand)/0.4)] transition-all">
            <Settings size={14} /> {isAr ? "إعدادات" : "Settings"}
          </button>
        }
      />

      {/* Settings Panel */}
      {showSettings && (
        <SectionCard title={isAr ? "الإعدادات" : "Settings"}>
          <div className="mt-3 space-y-4">
            <div>
              <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "القارئ" : "Reciter"}</label>
              <select value={reciter} onChange={(e) => setReciter(e.target.value)} className="w-full h-10 rounded-xl px-3.5 text-sm outline-none cursor-pointer border bg-secondary text-foreground" style={{ borderColor: colors.border }}>
                {RECITERS.map((r) => <option key={r.id} value={r.id}>{r.ar}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold mr-3" style={{ color: colors.text }}>{isAr ? "إظهار التفسير" : "Show Tafsir"}</span>
                <Switch checked={showTafsir} onChange={setShowTafsir} />
              </div>
            </div>
            {showTafsir && (
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "التفسير" : "Tafsir"}</label>
                <select value={tafsirEdition} onChange={(e) => setTafsirEdition(e.target.value)} className="w-full h-10 rounded-xl px-3.5 text-sm outline-none cursor-pointer border bg-secondary text-foreground" style={{ borderColor: colors.border }}>
                  {TAFSIR_EDITIONS.map((t2) => <option key={t2.id} value={t2.id}>{t2.ar}</option>)}
                </select>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "آية اليوم" : "Ayah of the day"}</span>
              <Switch checked={autoPost} onChange={setAutoPost} />
            </div>
            {autoPost && (
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "قناة النشر" : "Post channel"}</label>
                <input type="text" value={autoPostChannel} onChange={(e) => setAutoPostChannel(e.target.value)} placeholder="#قرآن" className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border }} />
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
              <div className="text-xs" style={{ color: colors.sub }}>{currentSurah?.numberOfAyahs} آية · {currentSurah?.revelationType === "Meccan" ? "مكية" : "مدنية"}</div>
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
                  <button onClick={() => toggleBookmark(selectedSurah!, a.numberInSurah)} className="inline-flex items-center justify-center w-6 h-6 rounded-full mx-0.5 transition-all" style={{ background: bookmarks.has(`${selectedSurah}:${a.numberInSurah}`) ? "rgba(245,158,11,0.2)" : colors.hoverBg || "var(--ap-active-bg)", color: bookmarks.has(`${selectedSurah}:${a.numberInSurah}`) ? "#f59e0b" : colors.sub }} title="حفظ"><Star size={10} /></button>
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full mx-1 text-[10px] font-bold" style={{ background: colors.hoverBg || "var(--ap-active-bg)", color: colors.sub }}>{a.numberInSurah}</span>
                  {" "}
                  {showTafsir && tafsir[a.numberInSurah] && (
                    <span className="block text-xs leading-relaxed mb-2 mt-1 ps-4 border-s-2" style={{ color: colors.sub, borderColor: colors.border }}>📝 {tafsir[a.numberInSurah]}</span>
                  )}
                </span>
              ))}
            </div>
          )}
        </SectionCard>
      )}
    </PageShell>
  );
}
