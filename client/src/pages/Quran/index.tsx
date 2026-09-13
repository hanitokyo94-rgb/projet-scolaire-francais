import { useState, useEffect, useMemo } from "react";
import { useLocation } from "wouter";

interface QuranConfig {
  reciter: string;
  showTafsir: boolean;
  tafsirEdition: string;
  showTranslation: boolean;
  translationLang: string;
  autoPostAyah: boolean;
  autoPostChannel: string;
  readingReminder: boolean;
}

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
  const [location] = useLocation();
  const guildId = location.split("/")[2];
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [ayahs, setAyahs] = useState<any[]>([]);
  const [tafsir, setTafsir] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [currentAyah, setCurrentAyah] = useState<number>(0);
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [cfg, setCfg] = useState<QuranConfig>({
    reciter: "ar.alafasy",
    showTafsir: false,
    tafsirEdition: "ar.muyassar",
    showTranslation: false,
    translationLang: "en.sahih",
    autoPostAyah: false,
    autoPostChannel: "",
    readingReminder: false,
  });
  const [showSettings, setShowSettings] = useState(false);

  // Load surah list on mount
  useEffect(() => {
    fetch("https://api.alquran.cloud/v1/surah")
      .then((r) => r.json())
      .then((d) => {
        if (d?.data) setSurahs(d.data);
      })
      .catch(() => {});
  }, []);

  // Load ayahs when a surah is selected
  useEffect(() => {
    if (!selectedSurah) return;
    setLoading(true);
    setAyahs([]);
    setTafsir({});
    fetch(`https://api.alquran.cloud/v1/surah/${selectedSurah}/quran-uthmani`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.data?.ayahs) setAyahs(d.data.ayahs);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [selectedSurah]);

  // Load tafsir when toggled
  useEffect(() => {
    if (!selectedSurah || !cfg.showTafsir) return;
    fetch(`https://api.alquran.cloud/v1/surah/${selectedSurah}/${cfg.tafsirEdition}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.data?.ayahs) {
          const t: Record<number, string> = {};
          d.data.ayahs.forEach((a: any) => { t[a.numberInSurah] = a.text; });
          setTafsir(t);
        }
      })
      .catch(() => {});
  }, [selectedSurah, cfg.showTafsir, cfg.tafsirEdition]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) => s.name.includes(q) || s.englishName.toLowerCase().includes(q) || s.englishNameTranslation.toLowerCase().includes(q) || String(s.number) === q
    );
  }, [surahs, search]);

  const toggleBookmark = (surahNum: number, ayahNum: number) => {
    const key = `${surahNum}:${ayahNum}`;
    setBookmarks((b) => {
      const next = new Set(b);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const playAyah = (surahNum: number, ayahNum: number) => {
    const audioUrl = `https://cdn.islamic.network/quran/audio/128/${cfg.reciter}/${surahNum}${ayahNum.toString().padStart(3, "0")}.mp3`;
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {});
  };

  const currentSurah = surahs.find((s) => s.number === selectedSurah);

  return (
    <div className="p-4 sm:p-6 space-y-6" dir="rtl" style={{ background: "var(--ap-bg)", color: "var(--ap-text)", minHeight: "100vh" }}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[var(--ap-text)]">📖 المصحف الشريف</h2>
          <p className="text-sm text-[var(--ap-muted)] mt-1">قراءة واستماع للقرآن الكريم مع التفسير والترجمة والإشارات.</p>
        </div>
        <button onClick={() => setShowSettings((s) => !s)} className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)] hover:bg-[var(--ap-surface-hover)]">
          ⚙️ إعدادات
        </button>
      </div>

      {/* Settings panel */}
      {showSettings && (
        <div className="rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-5 space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">القارئ</label>
            <select value={cfg.reciter} onChange={(e) => setCfg((c) => ({ ...c, reciter: e.target.value }))} className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] cursor-pointer">
              {RECITERS.map((r) => <option key={r.id} value={r.id}>{r.ar}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
              <input type="checkbox" checked={cfg.showTafsir} onChange={(e) => setCfg((c) => ({ ...c, showTafsir: e.target.checked }))} className="accent-emerald-500 w-4 h-4" /> إظهار التفسير
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
              <input type="checkbox" checked={cfg.showTranslation} onChange={(e) => setCfg((c) => ({ ...c, showTranslation: e.target.checked }))} className="accent-emerald-500 w-4 h-4" /> إظهار الترجمة
            </label>
          </div>
          {cfg.showTafsir && (
            <div>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">تفسير</label>
              <select value={cfg.tafsirEdition} onChange={(e) => setCfg((c) => ({ ...c, tafsirEdition: e.target.value }))} className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] cursor-pointer">
                {TAFSIR_EDITIONS.map((t) => <option key={t.id} value={t.id}>{t.ar}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">آية اليوم (قناة النشر)</label>
              <input type="text" value={cfg.autoPostChannel} onChange={(e) => setCfg((c) => ({ ...c, autoPostChannel: e.target.value }))} placeholder="#قرآن" className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none" />
            </div>
            <div className="flex items-center gap-4 pt-4">
              <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
                <input type="checkbox" checked={cfg.autoPostAyah} onChange={(e) => setCfg((c) => ({ ...c, autoPostAyah: e.target.checked }))} className="accent-emerald-500 w-4 h-4" /> آية يومية
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
                <input type="checkbox" checked={cfg.readingReminder} onChange={(e) => setCfg((c) => ({ ...c, readingReminder: e.target.checked }))} className="accent-emerald-500 w-4 h-4" /> تذكير القراءة
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Main content: surah list OR ayah reader */}
      {!selectedSurah ? (
        <div className="space-y-4">
          {/* Search */}
          <div className="relative">
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن سورة بالاسم أو الرقم..." className="w-full min-h-[44px] rounded-xl px-4 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none focus:border-[var(--ap-active-border)]" />
          </div>
          {/* Surah grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSurahs.map((s) => (
              <button
                key={s.number}
                onClick={() => setSelectedSurah(s.number)}
                className="rounded-xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-4 text-start hover:border-[var(--ap-active-border)] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 text-sm font-bold shrink-0">
                    {s.number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold text-[var(--ap-text)]">{s.name}</div>
                    <div className="text-xs text-[var(--ap-muted)]">{s.englishName} · {s.numberOfAyahs} آية · {s.revelationType === "Meccan" ? "مكية" : "مدنية"}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Surah header */}
          <div className="flex items-center justify-between rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-4">
            <button onClick={() => { setSelectedSurah(null); setAyahs([]); }} className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)] hover:bg-[var(--ap-surface-hover)]">
              ← رجوع للسور
            </button>
            <div className="text-center">
              <div className="text-xl font-bold">{currentSurah?.name}</div>
              <div className="text-xs text-[var(--ap-muted)]">{currentSurah?.numberOfAyahs} آية · {currentSurah?.revelationType === "Meccan" ? "مكية" : "مدنية"}</div>
            </div>
            <div className="w-20" />
          </div>

          {/* Ayahs */}
          {loading ? (
            <div className="text-center py-12 text-[var(--ap-muted)]">جاري التحميل...</div>
          ) : (
            <div className="rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-5">
              <p className="text-lg leading-loose text-[var(--ap-text)]" style={{ textAlign: "justify" }}>
                {ayahs.map((a, i) => (
                  <span key={a.numberInSurah}>
                    {a.text}{" "}
                    <button
                      onClick={() => playAyah(selectedSurah, a.numberInSurah)}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold mx-1 hover:bg-emerald-500/25 transition-all"
                      title="استماع"
                    >
                      ▶
                    </button>
                    <button
                      onClick={() => toggleBookmark(selectedSurah, a.numberInSurah)}
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold mx-0.5 transition-all ${bookmarks.has(`${selectedSurah}:${a.numberInSurah}`) ? "bg-amber-500/20 text-amber-500" : "bg-[var(--ap-active-bg)] text-[var(--ap-muted)]"}`}
                      title="حفظ"
                    >
                      ★
                    </button>
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--ap-active-bg)] text-[var(--ap-muted)] text-[10px] font-bold mx-1">
                      {a.numberInSurah}
                    </span>
                    {" "}
                    {cfg.showTafsir && tafsir[a.numberInSurah] && (
                      <span className="block text-xs text-[var(--ap-muted)] leading-relaxed mb-2 mt-1 ps-4 border-s-2 border-[var(--ap-border)]">
                        📝 {tafsir[a.numberInSurah]}
                      </span>
                    )}
                  </span>
                ))}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
