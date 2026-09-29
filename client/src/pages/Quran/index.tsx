import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "wouter";
import {
  BookOpen,
  Headphones,
  Sparkles,
  Terminal,
  Search,
  Bookmark,
  Copy,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Send,
  Loader2,
  Settings,
  Radio,
  FileText,
} from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildData } from "@/hooks/useGuildData";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  PageShell,
  PageHeader,
  SectionCard,
  SubTabs,
  SaveBar,
  SettingRow,
} from "@/components/dashboard";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TimePicker } from "@/components/date-time";
import { Button } from "@/components/ui/button";
import { EmbedModeSelector } from "@/components/embed-editor/EmbedModeSelector";
import type { IslamicConfig } from "@shared/config/islamic-defaults";
import {
  ALL_SURAHS,
  FAMOUS_RECITERS,
  FALLBACK_FATIHA_AYAHS,
  type SurahMeta,
} from "./surahs-data";

// ─── Local Storage Keys ─────────────────────────────────────────────────────

const BOOKMARK_KEY = "drox_quran_bookmarks";
const LAST_RECITER_KEY = "drox_quran_reciter";

function loadBookmarks(): Set<string> {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveBookmarks(b: Set<string>) {
  try {
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify([...b]));
  } catch {}
}

const QURAN_TABS = ["mushaf", "image", "audio", "discord"] as const;
type QuranTab = (typeof QURAN_TABS)[number];

interface AyahItem {
  numberInSurah: number;
  text: string;
  number: number;
}

interface TafsirAyah {
  aya: number;
  translation: string;
}

interface ReciterItem {
  id: number;
  reciter_name: string;
  arabic_name?: string;
  style: string | null;
}

export default function QuranPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr } = useTranslation();
  const { channels } = useGuildData(guildId);
  const { toast } = useToast();

  // ── Tab State ─────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<QuranTab>("mushaf");

  // ── Guild Config State ────────────────────────────────────────────────────
  const [cfg, setCfg] = useState<IslamicConfig | null>(null);
  const [initialCfg, setInitialCfg] = useState<IslamicConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingAyah, setTestingAyah] = useState(false);

  // ── Surahs and Ayahs State ────────────────────────────────────────────────
  // Initialized with authenticated bundled dataset: ZERO LATENCY, NEVER EMPTY
  const [surahs, setSurahs] = useState<SurahMeta[]>(ALL_SURAHS);
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(1);
  const [ayahs, setAyahs] = useState<AyahItem[]>(FALLBACK_FATIHA_AYAHS);
  const [ayahsLoading, setAyahsLoading] = useState(false);
  const [ayahsError, setAyahsError] = useState("");
  const [surahSearch, setSurahSearch] = useState("");
  const [bookmarks, setBookmarks] = useState<Set<string>>(loadBookmarks);

  // ── Reader Preferences ────────────────────────────────────────────────────
  const [fontSize, setFontSize] = useState<"sm" | "md" | "lg" | "xl">("md");
  const [showTafsir, setShowTafsir] = useState(false);

  // ── Tafsir State ──────────────────────────────────────────────────────────
  const [tafsirData, setTafsirData] = useState<TafsirAyah[]>([]);
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [activeTafsirAyah, setActiveTafsirAyah] = useState<number | null>(null);

  // ── Mushaf Image State ────────────────────────────────────────────────────
  const [mushafPage, setMushafPage] = useState(1);
  const [mushafLayout, setMushafLayout] = useState<string>("madinah-1405");
  const [mushafImgKey, setMushafImgKey] = useState(0); // force re-render
  const [mushafLoading, setMushafLoading] = useState(true);
  const [mushafError, setMushafError] = useState("");
  const [sendingMushaf, setSendingMushaf] = useState(false);
  const mushafImgRef = useRef<HTMLImageElement | null>(null);

  const mushafLayouts = [
    { value: "madinah-1405", label: isAr ? "المدينة 1405" : "Madinah 1405" },
    { value: "madinah-1422", label: isAr ? "المدينة 1422" : "Madinah 1422" },
    { value: "madinah-1439", label: isAr ? "المدينة 1439" : "Madinah 1439" },
    { value: "madinah-tajweed", label: isAr ? "المجود" : "Madinah Tajweed" },
    { value: "warsh", label: isAr ? "رواية ورش" : "Warsh" },
    { value: "qalon", label: isAr ? "رواية قالون" : "Qalon" },
  ] as SelectOption[];

  const getMushafPageUrl = (page: number, layout: string) =>
    `/api/islamic/mushaf/page/${page}?layout=${layout}&t=${mushafImgKey}`;

  const navigateMushafPage = (delta: number) => {
    setMushafPage((p) => {
      const next = Math.max(1, Math.min(604, p + delta));
      setMushafLoading(true);
      setMushafError("");
      return next;
    });
  };

  const handleSendMushafToDiscord = async () => {
    if (!guildId || !cfg?.quran?.channelId) {
      toast({ title: isAr ? "حدد قناة النشر أولاً" : "Set a broadcast channel first", variant: "destructive" });
      return;
    }
    setSendingMushaf(true);
    try {
      await api.post(`/islamic/${guildId}/send-mushaf-page`, {
        page: mushafPage,
        layout: mushafLayout,
        channelId: cfg.quran.channelId,
      });
      toast({ title: isAr ? `✅ تم إرسال صفحة ${mushafPage} إلى ديسكورد` : `✅ Page ${mushafPage} sent to Discord` });
    } catch {
      toast({ title: isAr ? "فشل الإرسال" : "Send failed", variant: "destructive" });
    } finally {
      setSendingMushaf(false);
    }
  };

  // ── Reciters ──────────────────────────────────────────────────────────────
  // Initialized with famous authenticated reciters: ZERO DELAY
  const [reciters, setReciters] = useState<ReciterItem[]>(
    FAMOUS_RECITERS.map((r) => ({
      id: r.id,
      reciter_name: r.englishName || r.name,
      arabic_name: r.name,
      style: r.style,
    }))
  );
  const [selectedReciterId, setSelectedReciterId] = useState<number>(() => {
    const saved = localStorage.getItem(LAST_RECITER_KEY);
    return saved ? parseInt(saved, 10) : 7; // Default: Mishary Rashid Alafasy
  });

  // ── Audio Player State ────────────────────────────────────────────────────
  const [audioUrl, setAudioUrl] = useState<string>("");
  const [audioLoading, setAudioLoading] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Load config on mount
  useEffect(() => {
    if (!guildId) return;
    api.get(`/islamic/${guildId}`)
      .then((res) => {
        setCfg(res.data);
        setInitialCfg(res.data);
        if (res.data?.quran?.fontSize) setFontSize(res.data.quran.fontSize);
        if (typeof res.data?.quran?.showTranslation === "boolean") {
          setShowTafsir(res.data.quran.showTranslation);
        }
        if (res.data?.quran?.reciter) {
          const rId = parseInt(res.data.quran.reciter, 10);
          if (!isNaN(rId)) setSelectedReciterId(rId);
        }
      })
      .catch(() => {});
  }, [guildId]);

  const quran = cfg?.quran;

  const patchQuran = useCallback((patch: Partial<NonNullable<typeof quran>>) => {
    setCfg((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        quran: {
          ...prev.quran,
          ...patch,
        },
      };
    });
    setDirty(true);
  }, []);

  // Fetch full dynamic reciters in background (cached via proxy)
  useEffect(() => {
    api.get("/islamic/proxy/reciters")
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setReciters(
            res.data.map((r: any) => ({
              id: r.id,
              reciter_name: r.reciter_name,
              arabic_name: r.arabic_name || r.reciter_name,
              style: r.style || null,
            }))
          );
        }
      })
      .catch(() => {
        // Fallback to public endpoint
        fetch("https://api.quran.com/api/v4/resources/recitations?language=ar")
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.recitations)) {
              setReciters(
                d.recitations.map((r: any) => ({
                  id: r.id,
                  reciter_name: r.reciter_name,
                  arabic_name: r.translated_name?.name || r.reciter_name,
                  style: r.style || null,
                }))
              );
            }
          })
          .catch(() => {});
      });
  }, []);

  // Load Ayahs when Surah changes (Proxy first -> Public API -> Fallback)
  useEffect(() => {
    if (!selectedSurahNumber) return;
    setAyahsLoading(true);
    setAyahsError("");

    api.get(`/islamic/proxy/surah/${selectedSurahNumber}`)
      .then((res) => {
        if (res.data?.ayahs && Array.isArray(res.data.ayahs)) {
          setAyahs(res.data.ayahs);
        } else {
          throw new Error("Invalid ayahs payload");
        }
      })
      .catch(() => {
        fetch(`https://api.alquran.cloud/v1/surah/${selectedSurahNumber}/quran-uthmani`)
          .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          })
          .then((d) => {
            if (d?.data?.ayahs) {
              setAyahs(d.data.ayahs);
            } else {
              throw new Error("No ayahs");
            }
          })
          .catch((e) => {
            if (selectedSurahNumber === 1) {
              setAyahs(FALLBACK_FATIHA_AYAHS);
            } else {
              setAyahsError(e.message || "Failed to load ayahs");
            }
          });
      })
      .finally(() => setAyahsLoading(false));
  }, [selectedSurahNumber]);

  // Load Tafsir when toggled (Proxy first -> Public API)
  useEffect(() => {
    if (!showTafsir || !selectedSurahNumber) return;
    setTafsirLoading(true);

    api.get(`/islamic/proxy/tafsir/${selectedSurahNumber}`)
      .then((res) => {
        if (Array.isArray(res.data)) {
          setTafsirData(res.data);
        } else {
          throw new Error("Invalid tafsir format");
        }
      })
      .catch(() => {
        fetch(`https://quranenc.com/api/v1/translation/sura/arabic_moyassar/${selectedSurahNumber}`)
          .then((r) => {
            if (!r.ok) throw new Error("Failed to load tafsir");
            return r.json();
          })
          .then((d) => {
            if (Array.isArray(d?.result)) setTafsirData(d.result);
          })
          .catch(() => {});
      })
      .finally(() => setTafsirLoading(false));
  }, [showTafsir, selectedSurahNumber]);

  // Load Audio Chapter Stream (Proxy first -> Public API)
  useEffect(() => {
    if (!selectedSurahNumber || !selectedReciterId) return;

    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioLoading(true);
    setAudioError(null);

    let isMounted = true;

    api.get(`/islamic/proxy/audio/${selectedReciterId}/${selectedSurahNumber}`)
      .then((res) => {
        if (!isMounted) return;
        if (res.data?.audio_url) {
          const url = res.data.audio_url.startsWith("http://")
            ? res.data.audio_url.replace(/^http:\/\//, "https://")
            : res.data.audio_url;
          setAudioUrl(url);
        } else {
          throw new Error("No audio_url");
        }
      })
      .catch(() => {
        if (!isMounted) return;
        fetch(`https://api.quran.com/api/v4/chapter_recitations/${selectedReciterId}/${selectedSurahNumber}`)
          .then((r) => r.json())
          .then((d) => {
            if (!isMounted) return;
            if (d?.audio_file?.audio_url) {
              const url = d.audio_file.audio_url.startsWith("http://")
                ? d.audio_file.audio_url.replace(/^http:\/\//, "https://")
                : d.audio_file.audio_url;
              setAudioUrl(url);
            } else {
              throw new Error("Audio unavailable");
            }
          })
          .catch(() => {
            if (!isMounted) return;
            setAudioLoading(false);
            setAudioError(isAr ? "تعذر العثور على رابط التلاوة الصوتية" : "Audio recitation not available");
          });
      });

    return () => {
      isMounted = false;
    };
  }, [selectedSurahNumber, selectedReciterId, isAr]);

  // Handle Audio playback
  const togglePlayAudio = async () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      try {
        if (duration > 0 && currentTime >= duration - 0.5) {
          audioRef.current.currentTime = 0;
          setCurrentTime(0);
        }
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (err: any) {
        console.error("Audio playback error:", err);
        setIsPlaying(false);
        toast({
          title: isAr ? "تعذر تشغيل الصوت" : "Audio playback error",
          description: isAr
            ? "تأكد من اتصال الإنترنت أو اختر قارئاً آخر"
            : "Please check your network or select another reciter",
          variant: "destructive",
        });
      }
    }
  };

  const handleAudioSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const formatSeconds = (sec: number) => {
    if (isNaN(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // Bookmark Toggle
  const toggleBookmark = (surahNum: number, ayahNum: number) => {
    const key = `${surahNum}:${ayahNum}`;
    const next = new Set(bookmarks);
    if (next.has(key)) {
      next.delete(key);
      toast({ title: isAr ? "تمت إزالة العلامة المرجعية" : "Bookmark removed" });
    } else {
      next.add(key);
      toast({ title: isAr ? "تم حفظ الآية في العلامات المرجعية" : "Ayah bookmarked" });
    }
    setBookmarks(next);
    saveBookmarks(next);
  };

  const copyAyahText = (text: string, ayahNum: number) => {
    navigator.clipboard.writeText(`${text} ﴿${ayahNum}﴾`);
    toast({
      title: isAr ? "تم نسخ الآية الكريمة" : "Ayah copied to clipboard",
    });
  };

  // Selected Surah Details
  const activeSurah = useMemo(() => {
    return surahs.find((s) => s.number === selectedSurahNumber) || surahs[0];
  }, [surahs, selectedSurahNumber]);

  // Save Settings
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
        title: isAr ? "تم حفظ إعدادات القرآن بنجاح" : "Quran settings saved successfully",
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

  const handleTestAyah = async () => {
    if (!guildId) return;
    setTestingAyah(true);
    try {
      await api.post(`/islamic/${guildId}/test-ayah`);
      toast({
        title: isAr ? "تم إرسال الآية التجريبية إلى القناة بنجاح" : "Test Ayah sent successfully",
      });
    } catch {
      toast({
        title: isAr ? "فشل إرسال الآية التجريبية" : "Failed to send test Ayah",
        variant: "destructive",
      });
    } finally {
      setTestingAyah(false);
    }
  };

  const channelOptions: SelectOption[] = useMemo(
    () =>
      channels
        .filter((c) => c.type === 0 || c.type === "GUILD_TEXT" || c.type === "text")
        .map((c) => ({ value: c.id, label: `# ${c.name}` })),
    [channels]
  );

  // Guaranteed instant 114 options on mount
  const surahSelectOptions: SelectOption[] = useMemo(
    () =>
      surahs.map((s) => ({
        value: String(s.number),
        label: `${s.number}. ${s.name} (${s.englishName} - ${s.numberOfAyahs} آية)`,
      })),
    [surahs]
  );

  const reciterSelectOptions: SelectOption[] = useMemo(
    () =>
      reciters.map((r) => {
        const name = isAr ? (r.arabic_name || r.reciter_name) : r.reciter_name;
        const style = r.style ? ` (${r.style})` : "";
        return {
          value: String(r.id),
          label: `${name}${style}`,
        };
      }),
    [reciters, isAr]
  );

  // Initial page load shows ONE shared skeleton until BOTH the config and the
  // first surah's ayahs are ready — previously the page frame appeared and
  // then the ayahs stream loaded again with its own in-page skeleton.
  // Surah switches keep the inner ayahs skeleton (user-triggered feedback,
  // not a page load).
  if (!cfg || !quran || (ayahs.length === 0 && !ayahsError)) {
    return <PageShell loading />;
  }

  const tabs = [
    { key: "mushaf", label: isAr ? "المصحف والقراءة" : "Mushaf & Reader" },
    { key: "image", label: isAr ? "🖼️ مصحف الصورة" : "🖼️ Image Mushaf" },
    { key: "audio", label: isAr ? "الاستماع والتلاوات" : "Audio Studio" },
    { key: "discord", label: isAr ? "إعدادات ديسكورد والنشر" : "Discord & Automation" },
  ];

  return (
    <PageShell>
      {/* Audio Element with Full Event Tracking & Stream Fallback */}
      {audioUrl && (
        <audio
          key={audioUrl}
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          onLoadedMetadata={() => {
            if (audioRef.current) {
              setDuration(audioRef.current.duration || 0);
              setAudioLoading(false);
              audioRef.current.volume = isMuted ? 0 : volume;
            }
          }}
          onCanPlay={() => {
            if (audioRef.current && (!duration || isNaN(duration))) {
              setDuration(audioRef.current.duration || 0);
            }
            setAudioLoading(false);
            setIsBuffering(false);
          }}
          onDurationChange={() => {
            if (audioRef.current) {
              setDuration(audioRef.current.duration || 0);
            }
          }}
          onTimeUpdate={() => {
            if (audioRef.current) {
              setCurrentTime(audioRef.current.currentTime);
              if (audioRef.current.duration && !isNaN(audioRef.current.duration)) {
                setDuration(audioRef.current.duration);
              }
            }
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => {
            setIsPlaying(true);
            setIsBuffering(false);
          }}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
            if (audioRef.current) audioRef.current.currentTime = 0;
          }}
          onError={() => {
            console.warn("[QuranAudio] Direct CDN error, attempting proxy stream fallback...");
            const currentSrc = audioRef.current?.src || audioUrl;
            if (!currentSrc.includes("/api/islamic/proxy/stream")) {
              const proxyUrl = `/api/islamic/proxy/stream?url=${encodeURIComponent(audioUrl)}`;
              setAudioUrl(proxyUrl);
            } else {
              setAudioLoading(false);
              setIsPlaying(false);
              setAudioError(isAr ? "تعذر تشغيل هذا المقطع الصوتي" : "Unable to play audio stream");
            }
          }}
        />
      )}

      {/* Page Header with Master Switch matching Reference Pages */}
      <PageHeader
        title={isAr ? "القرآن الكريم والتلاوات" : "The Holy Quran"}
        description={
          isAr
            ? "قراءة المصحف الشريف بالرسم العثماني، التفسير الميسر المعتمد، والتلاوات الصوتية لكبار القراء عبر APIs موثقة."
            : "Explore authentic Uthmani scripture, certified Moyassar Tafsir, and high-fidelity recitations via official APIs."
        }
        actions={
          <div className="flex items-center gap-3 bg-secondary/40 px-3 py-1.5 rounded-xl border border-border/60">
            <span
              className="text-xs font-semibold"
              style={{ color: quran.ayahOfDayEnabled ? "#10b981" : colors.sub }}
            >
              {quran.ayahOfDayEnabled
                ? isAr
                  ? "نشر الآية نشط"
                  : "Daily Ayah Active"
                : isAr
                ? "معطل"
                : "Disabled"}
            </span>
            <Switch
              checked={quran.ayahOfDayEnabled}
              onCheckedChange={(v) => patchQuran({ ayahOfDayEnabled: v })}
              className="data-[state=checked]:bg-emerald-500"
            />
          </div>
        }
      />

      {/* Navigation SubTabs */}
      <SubTabs
        tabs={tabs}
        active={activeTab}
        onChange={(k) => setActiveTab(k as QuranTab)}
      />

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: MUSHAF & READER                                              */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "mushaf" && (
        <div className="space-y-4">
          {/* Reader Top Controls Toolbar */}
          <SectionCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Surah Switcher: 114 Surahs Guaranteed */}
              <div className="w-full sm:w-80">
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  {isAr ? "السورة الحالية:" : "Current Surah:"}
                </label>
                <CustomSelect
                  value={String(selectedSurahNumber)}
                  onChange={(v) => {
                    setSelectedSurahNumber(Number(v));
                    setIsPlaying(false);
                  }}
                  options={surahSelectOptions}
                  placeholder={isAr ? "اختر سورة..." : "Select Surah..."}
                />
              </div>

              {/* Prev / Next Surah navigation */}
              <div className="flex items-center gap-1.5 self-end">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={selectedSurahNumber <= 1}
                  onClick={() => setSelectedSurahNumber((n) => Math.max(1, n - 1))}
                  className="h-9 px-2.5"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">{isAr ? "السابقة" : "Prev"}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={selectedSurahNumber >= 114}
                  onClick={() => setSelectedSurahNumber((n) => Math.min(114, n + 1))}
                  className="h-9 px-2.5"
                >
                  <span className="hidden sm:inline text-xs">{isAr ? "التالية" : "Next"}</span>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </div>

              {/* Font Size & Tafsir Controls */}
              <div className="flex items-center gap-2 self-end">
                {/* Font Size */}
                <div className="flex bg-secondary/50 p-0.5 rounded-xl border border-border/60">
                  {(["sm", "md", "lg", "xl"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setFontSize(sz);
                        patchQuran({ fontSize: sz });
                      }}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                        fontSize === sz
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {sz.toUpperCase()}
                    </button>
                  ))}
                </div>

                {/* Tafsir Toggle */}
                <Button
                  variant={showTafsir ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    const next = !showTafsir;
                    setShowTafsir(next);
                    patchQuran({ showTranslation: next });
                  }}
                  className="h-9 text-xs flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{isAr ? "التفسير الميسر" : "Tafsir"}</span>
                </Button>
              </div>
            </div>
          </SectionCard>

          {/* Surah Calligraphy Banner */}
          {activeSurah && (
            <div className="relative p-6 rounded-2xl bg-secondary/25 border border-border/60 overflow-hidden text-center">
              <div className="relative z-10 max-w-xl mx-auto">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 inline-block mb-2">
                  {isAr ? "سورة رقم" : "Surah #"} {activeSurah.number} ·{" "}
                  {activeSurah.revelationType === "Meccan"
                    ? isAr
                      ? "مكية"
                      : "Meccan"
                    : isAr
                    ? "مدنية"
                    : "Medinan"}{" "}
                  · {activeSurah.numberOfAyahs} {isAr ? "آية" : "Ayahs"}
                </span>
                <h2 className="text-3xl sm:text-4xl font-black font-serif text-foreground mt-1 mb-2">
                  {activeSurah.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {activeSurah.englishName} — {activeSurah.englishNameTranslation}
                </p>

                {/* Basmalah (unless Surah At-Tawbah #9) */}
                {activeSurah.number !== 9 && (
                  <div className="mt-4 pt-4 border-t border-border/40 font-serif text-xl sm:text-2xl text-emerald-400">
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Ayahs Stream */}
          <SectionCard>
            {ayahsLoading ? (
              <div className="py-10 space-y-4" aria-busy="true">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-[92%] rounded-md" />
                    <Skeleton className="h-4 w-[70%] rounded-md" />
                  </div>
                ))}
                <p className="text-xs text-muted-foreground text-center pt-2">
                  {isAr
                    ? "جارٍ جلب الآيات الكريمة بالرسم العثماني المعتمد..."
                    : "Loading certified Uthmani script..."}
                </p>
              </div>
            ) : ayahsError ? (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center justify-between">
                <span>{ayahsError}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedSurahNumber(selectedSurahNumber)}
                >
                  {isAr ? "إعادة المحاولة" : "Retry"}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {ayahs.map((ayah) => {
                  const isBookmarked = bookmarks.has(
                    `${selectedSurahNumber}:${ayah.numberInSurah}`
                  );
                  const isTafsirOpen = activeTafsirAyah === ayah.numberInSurah;
                  const matchingTafsir = tafsirData.find(
                    (t) => t.aya === ayah.numberInSurah
                  );

                  let displayText = ayah.text;
                  if (selectedSurahNumber !== 1 && ayah.numberInSurah === 1) {
                    displayText = displayText.replace(
                      /^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/,
                      ""
                    );
                  }

                  const fontClasses = {
                    sm: "text-lg leading-loose",
                    md: "text-xl sm:text-2xl leading-[2.2]",
                    lg: "text-2xl sm:text-3xl leading-[2.4]",
                    xl: "text-3xl sm:text-4xl leading-[2.6]",
                  }[fontSize];

                  return (
                    <div
                      key={ayah.numberInSurah}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                        isBookmarked
                          ? "bg-amber-500/5 border-amber-500/30"
                          : "bg-secondary/20 border-border/50 hover:border-border"
                      }`}
                    >
                      {/* Ayah Header Actions */}
                      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-border/40 text-xs">
                        <span className="font-mono text-xs font-bold text-muted-foreground px-2 py-0.5 rounded-md bg-secondary">
                          {selectedSurahNumber}:{ayah.numberInSurah}
                        </span>

                        <div className="flex items-center gap-1">
                          {/* Copy */}
                          <button
                            type="button"
                            onClick={() => copyAyahText(displayText, ayah.numberInSurah)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                            title={isAr ? "نسخ الآية" : "Copy Ayah"}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {/* Bookmark */}
                          <button
                            type="button"
                            onClick={() =>
                              toggleBookmark(selectedSurahNumber, ayah.numberInSurah)
                            }
                            className={`p-1.5 rounded-lg transition-all ${
                              isBookmarked
                                ? "text-amber-400 bg-amber-500/15"
                                : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                            }`}
                            title={isAr ? "علامة مرجعية" : "Bookmark"}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                          </button>

                          {/* Toggle Tafsir */}
                          {showTafsir && (
                            <button
                              type="button"
                              onClick={() =>
                                setActiveTafsirAyah(
                                  isTafsirOpen ? null : ayah.numberInSurah
                                )
                              }
                              className={`p-1.5 rounded-lg transition-all ${
                                isTafsirOpen
                                  ? "text-primary bg-primary/15"
                                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                              }`}
                              title={isAr ? "التفسير الميسر" : "Tafsir"}
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Ayah Text in Uthmani Script */}
                      <p
                        className={`text-right font-serif text-foreground select-text ${fontClasses}`}
                        dir="rtl"
                      >
                        {displayText}
                        <span className="inline-flex items-center justify-center w-7 h-7 mx-2 rounded-full border border-primary/40 bg-primary/10 text-primary text-xs font-sans font-bold select-none">
                          {ayah.numberInSurah}
                        </span>
                      </p>

                      {/* Collapsible Tafsir Box */}
                      {showTafsir && (isTafsirOpen || tafsirData.length > 0) && matchingTafsir && (
                        <div
                          className="mt-4 p-3.5 rounded-xl bg-secondary/40 border border-border/60 text-xs leading-relaxed text-muted-foreground text-right"
                          dir="rtl"
                        >
                          <span className="font-bold text-primary block mb-1">
                            {isAr ? "التفسير الميسر:" : "Al-Tafsir Al-Moyassar:"}
                          </span>
                          {matchingTafsir.translation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1.5: MUSHAF IMAGE VIEWER                                        */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "image" && (
        <div className="space-y-4">
          {/* Controls Card */}
          <SectionCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Page Number Input */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-muted-foreground whitespace-nowrap">
                  {isAr ? "رقم الصفحة:" : "Page:"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={mushafPage}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(604, Number(e.target.value) || 1));
                    setMushafPage(v);
                    setMushafLoading(true);
                    setMushafError("");
                  }}
                  className="w-20 h-9 px-3 rounded-xl bg-secondary/50 border border-border text-sm font-mono text-foreground text-center outline-none focus:ring-1 focus:ring-primary/50"
                  dir="ltr"
                />
                <span className="text-xs text-muted-foreground">/ 604</span>
              </div>

              {/* Prev / Next navigation */}
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={mushafPage <= 1}
                  onClick={() => navigateMushafPage(-1)}
                  className="h-9 px-3 gap-1.5"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">{isAr ? "السابقة" : "Prev"}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={mushafPage >= 604}
                  onClick={() => navigateMushafPage(1)}
                  className="h-9 px-3 gap-1.5"
                >
                  <span className="hidden sm:inline text-xs">{isAr ? "التالية" : "Next"}</span>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </div>

              {/* Layout Selector */}
              <div className="w-48">
                <CustomSelect
                  value={mushafLayout}
                  onChange={(v) => {
                    setMushafLayout(v);
                    setMushafLoading(true);
                    setMushafImgKey((k) => k + 1);
                  }}
                  options={mushafLayouts}
                  placeholder={isAr ? "اختر الرواية..." : "Select layout..."}
                />
              </div>

              {/* Send to Discord */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleSendMushafToDiscord}
                disabled={sendingMushaf || !cfg?.quran?.channelId}
                className="gap-2 text-xs h-9"
              >
                {sendingMushaf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5 text-emerald-500" />
                )}
                {isAr ? "إرسال لديسكورد" : "Send to Discord"}
              </Button>
            </div>
          </SectionCard>

          {/* Mushaf Image Display */}
          <SectionCard>
            <div className="relative min-h-[500px] flex items-center justify-center">
              {/* Loading overlay */}
              {mushafLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-secondary/20 rounded-xl z-10">
                  <Loader2 className="w-10 h-10 animate-spin text-primary" />
                  <p className="text-xs text-muted-foreground">
                    {isAr ? "جاري تحميل صفحة المصحف..." : "Loading Mushaf page..."}
                  </p>
                </div>
              )}

              {/* Error state */}
              {mushafError && !mushafLoading && (
                <div className="flex flex-col items-center gap-3 text-center p-8">
                  <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-400 text-2xl">
                    ⚠️
                  </div>
                  <p className="text-sm text-muted-foreground">{mushafError}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMushafError("");
                      setMushafLoading(true);
                      setMushafImgKey((k) => k + 1);
                    }}
                  >
                    {isAr ? "إعادة المحاولة" : "Retry"}
                  </Button>
                </div>
              )}

              {/* Mushaf Page Image */}
              {!mushafError && (
                <img
                  ref={mushafImgRef}
                  key={`${mushafPage}-${mushafLayout}-${mushafImgKey}`}
                  src={getMushafPageUrl(mushafPage, mushafLayout)}
                  alt={isAr ? `صفحة المصحف ${mushafPage}` : `Quran page ${mushafPage}`}
                  onLoad={() => {
                    setMushafLoading(false);
                    setMushafError("");
                  }}
                  onError={() => {
                    setMushafLoading(false);
                    setMushafError(
                      isAr
                        ? "تعذر تحميل صفحة المصحف. الخادم يحتاج لتشغيل المكتبة."
                        : "Failed to load Mushaf page. Check if quran-image-creator is set up."
                    );
                  }}
                  className={`max-w-full rounded-2xl shadow-2xl border border-border/40 transition-opacity duration-300 ${
                    mushafLoading ? "opacity-0" : "opacity-100"
                  }`}
                  style={{ maxHeight: "80vh", objectFit: "contain" }}
                />
              )}
            </div>

            {/* Page info bar */}
            {!mushafError && !mushafLoading && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-border/40">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground font-mono">
                    {isAr ? "صفحة" : "Page"} {mushafPage} {isAr ? "من" : "of"} 604
                  </span>
                  <div className="w-24 h-1 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${(mushafPage / 604) * 100}%` }}
                    />
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">
                  {isAr ? `الرواية: ${mushafLayouts.find((l) => l.value === mushafLayout)?.label || mushafLayout}` : `Layout: ${mushafLayouts.find((l) => l.value === mushafLayout)?.label || mushafLayout}`}
                </span>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: AUDIO STUDIO & RECITATIONS                                   */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "audio" && (

        <div className="space-y-4">
          <SectionCard
            icon={<Headphones className="w-4 h-4" />}
            iconColor="#3b82f6"
            title={isAr ? "مشغل التلاوات والاستماع" : "Recitations & Audio Player"}
            description={
              isAr
                ? "استمع لتلاوة القرآن الكريم كاملاً بصوت مشاهير القراء بجودة عالية من مصادر Quran.com المعتمدة."
                : "Listen to complete Surah recitations by world-renowned Qaris powered by Quran.com official APIs."
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
              {/* Reciter Select */}
              <div>
                <label className="text-xs font-semibold mb-1.5 block text-muted-foreground">
                  {isAr ? "القارئ المعتمَد" : "Select Reciter"}
                </label>
                <CustomSelect
                  value={String(selectedReciterId)}
                  onChange={(v) => {
                    const id = Number(v);
                    setSelectedReciterId(id);
                    localStorage.setItem(LAST_RECITER_KEY, String(id));
                    patchQuran({ reciter: String(id) });
                    setIsPlaying(false);
                  }}
                  options={reciterSelectOptions}
                  placeholder={isAr ? "اختر القارئ..." : "Select reciter..."}
                />
              </div>

              {/* Surah Select */}
              <div>
                <label className="text-xs font-semibold mb-1.5 block text-muted-foreground">
                  {isAr ? "السورة" : "Surah"}
                </label>
                <CustomSelect
                  value={String(selectedSurahNumber)}
                  onChange={(v) => {
                    setSelectedSurahNumber(Number(v));
                    setIsPlaying(false);
                  }}
                  options={surahSelectOptions}
                  placeholder={isAr ? "اختر السورة..." : "Select Surah..."}
                />
              </div>
            </div>

            {/* Audio Console Card */}
            <div className="mt-6 p-6 rounded-2xl bg-secondary/30 border border-border/60 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary mb-3 shadow-sm relative">
                <Headphones className="w-8 h-8" />
                {isPlaying && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                )}
              </div>

              <h3 className="text-lg font-bold text-foreground font-serif">
                {activeSurah ? `سورة ${activeSurah.name}` : "القرآن الكريم"}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {(() => {
                  const r = reciters.find((x) => x.id === selectedReciterId);
                  if (!r) return isAr ? "القارئ المختار" : "Selected Reciter";
                  return isAr ? (r.arabic_name || r.reciter_name) : r.reciter_name;
                })()}
              </p>

              {/* Progress Bar & Timers */}
              <div className="w-full max-w-md mt-6">
                <input
                  type="range"
                  min={0}
                  max={duration > 0 ? duration : 100}
                  step={0.1}
                  value={duration > 0 ? Math.min(currentTime, duration) : 0}
                  disabled={!audioUrl || audioLoading || duration === 0}
                  onChange={handleAudioSeek}
                  className="w-full h-1.5 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <div
                  className="flex items-center justify-between text-[11px] font-mono text-muted-foreground mt-1.5"
                  dir="ltr"
                >
                  <span>{formatSeconds(currentTime)}</span>
                  <span>{audioLoading ? "--:--" : formatSeconds(duration)}</span>
                </div>
              </div>

              {/* Error message if any */}
              {audioError && (
                <div className="mt-3 text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-lg flex items-center gap-2">
                  <span>{audioError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAudioError(null);
                      setAudioLoading(true);
                      setSelectedSurahNumber((n) => n);
                    }}
                    className="underline text-red-300 hover:text-white"
                  >
                    {isAr ? "إعادة المحاولة" : "Retry"}
                  </button>
                </div>
              )}

              {/* Playback Controls */}
              <div className="flex items-center gap-3 mt-4">
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full w-9 h-9"
                  onClick={() => {
                    if (audioRef.current && duration > 0) {
                      const next = Math.max(0, currentTime - 10);
                      audioRef.current.currentTime = next;
                      setCurrentTime(next);
                    }
                  }}
                  disabled={!audioUrl || audioLoading || duration === 0}
                  title={isAr ? "تأخير 10 ثوانٍ" : "Rewind 10s"}
                >
                  <SkipBack className="w-4 h-4" />
                </Button>

                <Button
                  size="icon"
                  className="rounded-full w-14 h-14 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg transition-transform active:scale-95"
                  onClick={togglePlayAudio}
                  disabled={!audioUrl || audioLoading}
                  title={isPlaying ? (isAr ? "إيقاف مؤقت" : "Pause") : (isAr ? "تشغيل" : "Play")}
                >
                  {audioLoading || isBuffering ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-6 h-6" />
                  ) : (
                    <Play className="w-6 h-6 ms-0.5" />
                  )}
                </Button>

                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full w-9 h-9"
                  onClick={() => {
                    if (audioRef.current && duration > 0) {
                      const next = Math.min(duration, currentTime + 10);
                      audioRef.current.currentTime = next;
                      setCurrentTime(next);
                    }
                  }}
                  disabled={!audioUrl || audioLoading || duration === 0}
                  title={isAr ? "تقديم 10 ثوانٍ" : "Forward 10s"}
                >
                  <SkipForward className="w-4 h-4" />
                </Button>
              </div>

              {/* Volume Slider */}
              <div className="flex items-center gap-2 mt-5 text-muted-foreground">
                <button
                  type="button"
                  onClick={() => {
                    const nextMute = !isMuted;
                    setIsMuted(nextMute);
                    if (audioRef.current) {
                      audioRef.current.muted = nextMute;
                    }
                  }}
                  className="p-1 rounded-md hover:text-foreground transition-colors"
                  title={isMuted ? (isAr ? "إلغاء الكتم" : "Unmute") : (isAr ? "كتم الصوت" : "Mute")}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setVolume(v);
                    setIsMuted(false);
                    if (audioRef.current) {
                      audioRef.current.volume = v;
                      audioRef.current.muted = false;
                    }
                  }}
                  className="w-24 h-1 bg-secondary rounded appearance-none accent-primary cursor-pointer"
                />
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: DISCORD & AUTOMATION (Unified 2-Column Dashboard Layout)       */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "discord" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Card 1: Daily Ayah Auto-Post */}
          <SectionCard
            icon={<Sparkles className="w-4 h-4" />}
            iconColor="#10b981"
            title={isAr ? "آية اليوم التلقائية" : "Ayah of the Day Auto-Poster"}
            description={
              isAr
                ? "نشر آية كريمة يومياً في موعد محدد داخل سيرفرك مع التفسير الميسر وروابط الاستماع."
                : "Automatically broadcasts a daily inspirational Ayah with certified Tafsir and audio links."
            }
            actions={
              <Switch
                checked={quran.ayahOfDayEnabled}
                onCheckedChange={(v) => patchQuran({ ayahOfDayEnabled: v })}
                className="data-[state=checked]:bg-emerald-500"
              />
            }
          >
            <div className="space-y-4 mt-2">
              <SettingRow
                label={isAr ? "قناة النشر اليومي" : "Broadcast Channel"}
                hint={isAr ? "اختر الروم المخصصة لنشر الآية اليومية" : "Select Discord channel for daily Ayah"}
              >
                <div className="w-52">
                  <CustomSelect
                    value={quran.channelId || ""}
                    onChange={(v) => patchQuran({ channelId: v })}
                    options={channelOptions}
                    placeholder={isAr ? "اختر القناة..." : "Select channel..."}
                  />
                </div>
              </SettingRow>

              <SettingRow
                label={isAr ? "موعد النشر اليومي" : "Daily Broadcast Time"}
                hint={isAr ? "التوقيت اليومي لنشر الآية تلقائياً" : "Daily schedule time for posting"}
              >
                <div className="w-40">
                  <TimePicker
                    value={quran.postTime || "08:00"}
                    onChange={(v) => patchQuran({ postTime: v })}
                    placeholder={isAr ? "حدد الوقت" : "Pick time"}
                  />
                </div>
              </SettingRow>

              <SettingRow
                label={isAr ? "إرفاق التفسير الميسر" : "Include Moyassar Tafsir"}
                hint={isAr ? "إظهار التفسير المعتمد مباشرة أسفل نص الآية" : "Append certified Tafsir directly below Ayah"}
              >
                <Switch
                  checked={quran.showTranslation}
                  onCheckedChange={(v) => patchQuran({ showTranslation: v })}
                />
              </SettingRow>

              {/* Message Format / Embed Style Selector */}
              <div className="pt-2 border-t border-border/50">
                <label className="text-xs font-semibold mb-2 block" style={{ color: colors.text }}>
                  {isAr ? "شكل الرسالة في ديسكورد:" : "Discord Message Style:"}
                </label>
                <EmbedModeSelector
                  mode={(quran.embedStyle as any) || "classic"}
                  onChange={(m) => patchQuran({ embedStyle: m })}
                  isAr={isAr}
                  supported={["classic"]}
                />
              </div>

              {/* Test Broadcast Button */}
              <div className="pt-2 border-t border-border/50 flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleTestAyah}
                  disabled={testingAyah || !quran.channelId}
                  className="gap-2 text-xs"
                >
                  {testingAyah ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                  <span>{isAr ? "إرسال آية تجريبية للقناة" : "Send Test Ayah"}</span>
                </Button>
              </div>
            </div>
          </SectionCard>

          {/* Card 2: Discord /quran Command Settings */}
          <SectionCard
            icon={<Terminal className="w-4 h-4" />}
            iconColor="#f59e0b"
            title={isAr ? "أمر ديسكورد (/quran)" : "Discord /quran Slash Command"}
            description={
              isAr
                ? "تخصيص سلوك أمر البحث والتلاوة في ديسكورد والسورة الافتراضية."
                : "Customize default surah, verses per message, and audio mode for the /quran command."
            }
          >
            <div className="space-y-4 mt-2">
              <SettingRow
                label={isAr ? "السورة الافتراضية" : "Default Surah"}
                hint={isAr ? "السورة التي تعرض تلقائياً إذا لم يحدد المستخدم سورة" : "Default surah loaded if none specified"}
              >
                <div className="w-52">
                  <CustomSelect
                    value={String(quran.defaultSurah || 1)}
                    onChange={(v) => patchQuran({ defaultSurah: Number(v) })}
                    options={surahSelectOptions}
                    placeholder={isAr ? "اختر السورة..." : "Select surah..."}
                  />
                </div>
              </SettingRow>

              <SettingRow
                label={isAr ? "الحد الأقصى للآيات (1–15)" : "Max Verses per Page"}
                hint={isAr ? "عدد الآيات المعروضة في صفحة الرسالة الواحدة" : "Verses shown in each Discord message"}
              >
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={quran.ayahsPerPage || 5}
                  onChange={(e) =>
                    patchQuran({
                      ayahsPerPage: Math.max(1, Math.min(15, Number(e.target.value))),
                    })
                  }
                  className="w-24 h-10 px-3 rounded-xl bg-secondary/50 border border-border text-sm font-mono text-foreground text-center outline-none"
                  dir="ltr"
                />
              </SettingRow>

              <SettingRow
                label={isAr ? "زر التفسير التفاعلي" : "Interactive Tafsir Button"}
                hint={isAr ? "إرفاق زر تحت رسالة ديسكورد لعرض التفسير بنقرة واحدة" : "Attach a button to view Tafsir on click"}
              >
                <Switch
                  checked={quran.showTafsirButton !== false}
                  onCheckedChange={(v) => patchQuran({ showTafsirButton: v })}
                />
              </SettingRow>

              <SettingRow
                label={isAr ? "نمط الاستماع الصوتي" : "Audio Playback Mode"}
                hint={isAr ? "توفير رابط مباشر للاستماع أو البث الصوتي" : "Direct web listening link or voice stream"}
              >
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => patchQuran({ discordAudioMode: "link" })}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                      (quran.discordAudioMode || "link") === "link"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-secondary text-muted-foreground border-border"
                    }`}
                  >
                    {isAr ? "رابط استماع" : "Web Link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => patchQuran({ discordAudioMode: "voice" })}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                      quran.discordAudioMode === "voice"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-secondary text-muted-foreground border-border"
                    }`}
                  >
                    {isAr ? "روم صوتي" : "Voice Channel"}
                  </button>
                </div>
              </SettingRow>
            </div>
          </SectionCard>
        </div>
      )}

      {/* Fixed SaveBar when changes exist */}
      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={handleSave}
        onReset={handleReset}
      />
    </PageShell>
  );
}
