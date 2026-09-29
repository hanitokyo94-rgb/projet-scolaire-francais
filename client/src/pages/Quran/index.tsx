import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useLocation } from "wouter";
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
  Image as ImageIcon,
  Layers,
  Compass,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Share2,
  Palette,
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
  type SubTab,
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

// ─── Surah Starting Pages & Juz Helper ──────────────────────────────────────
const SURAH_START_PAGES: Record<number, number> = {
  1: 1, 2: 2, 3: 50, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187, 10: 208,
  11: 221, 12: 235, 13: 249, 14: 255, 15: 262, 16: 267, 17: 282, 18: 293, 19: 305, 20: 312,
  21: 322, 22: 332, 23: 342, 24: 350, 25: 359, 26: 367, 27: 377, 28: 385, 29: 396, 30: 404,
  31: 411, 32: 415, 33: 418, 34: 428, 35: 434, 36: 440, 37: 446, 38: 453, 39: 458, 40: 467,
  41: 477, 42: 483, 43: 489, 44: 496, 45: 499, 46: 502, 47: 507, 48: 511, 49: 515, 50: 518,
  51: 520, 52: 523, 53: 526, 54: 528, 55: 531, 56: 534, 57: 537, 58: 542, 59: 545, 60: 549,
  61: 551, 62: 553, 63: 554, 64: 556, 65: 558, 66: 560, 67: 562, 68: 564, 69: 566, 70: 568,
  71: 570, 72: 572, 73: 574, 74: 575, 75: 577, 76: 578, 77: 580, 78: 582, 79: 583, 80: 585,
  81: 586, 82: 587, 83: 587, 84: 589, 85: 590, 86: 591, 87: 591, 88: 592, 89: 593, 90: 594,
  91: 595, 92: 595, 93: 596, 94: 596, 95: 597, 96: 597, 97: 598, 98: 598, 99: 599, 100: 599,
  101: 600, 102: 600, 103: 601, 104: 601, 105: 601, 106: 602, 107: 602, 108: 602, 109: 603, 110: 603,
  111: 603, 112: 604, 113: 604, 114: 604,
};

const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
  202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

function getSurahForMushafPage(page: number): SurahMeta {
  let matched = ALL_SURAHS[0];
  for (const s of ALL_SURAHS) {
    const startPage = SURAH_START_PAGES[s.number] || 1;
    if (startPage <= page) {
      matched = s;
    } else {
      break;
    }
  }
  return matched;
}

function getJuzForMushafPage(page: number): number {
  let juz = 1;
  for (let i = 0; i < JUZ_START_PAGES.length; i++) {
    if (page >= JUZ_START_PAGES[i]) {
      juz = i + 1;
    } else {
      break;
    }
  }
  return juz;
}

// ─── Mushaf Paper Themes (Default matches genuine Madinah warm paper) ────────
export interface MushafThemePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  bg: string;
  paperColor: string;
  borderColor: string;
  textColor: string;
  colorSwatch: string;
  fontColor: string;
  fontNameAr: string;
  fontNameEn: string;
  filter: string;
  blendMode: "multiply" | "normal";
  cardBg: string;
}

export const MUSHAF_THEMES: MushafThemePreset[] = [
  {
    id: "cream",
    nameAr: "كريمي المدينة (افتراضي)",
    nameEn: "Madinah Cream",
    bg: "#f8f5eb",
    paperColor: "#fffdf5",
    borderColor: "rgba(190, 150, 70, 0.45)",
    textColor: "#1c1917",
    colorSwatch: "#fffdf5",
    fontColor: "#1c1917",
    fontNameAr: "حبر أسود كحلي فاخر",
    fontNameEn: "Charcoal Ink",
    filter: "contrast(1.08) brightness(0.98)",
    blendMode: "multiply",
    cardBg: "rgba(255, 253, 245, 0.95)",
  },
  {
    id: "sepia",
    nameAr: "ورق تراثي (سيبيا)",
    nameEn: "Heritage Sepia",
    bg: "#ebe1cc",
    paperColor: "#f4ebd7",
    borderColor: "rgba(150, 110, 60, 0.5)",
    textColor: "#382414",
    colorSwatch: "#f4ebd7",
    fontColor: "#382414",
    fontNameAr: "حبر جوزي عتيق",
    fontNameEn: "Walnut Umber",
    filter: "sepia(0.85) contrast(1.22) brightness(0.92) hue-rotate(-10deg)",
    blendMode: "multiply",
    cardBg: "rgba(244, 235, 215, 0.95)",
  },
  {
    id: "dark",
    nameAr: "الوضع الليلي الفاخر",
    nameEn: "Dark Luxury",
    bg: "#0d0f14",
    paperColor: "#161922",
    borderColor: "rgba(250, 204, 21, 0.35)",
    textColor: "#fde047",
    colorSwatch: "#161922",
    fontColor: "#fde047",
    fontNameAr: "خط ذهبي ملكي",
    fontNameEn: "Royal Gold",
    filter: "invert(0.95) sepia(0.65) hue-rotate(15deg) brightness(1.22) contrast(1.3)",
    blendMode: "normal",
    cardBg: "rgba(22, 25, 34, 0.95)",
  },
  {
    id: "emerald",
    nameAr: "الأخضر المكي الزمردي",
    nameEn: "Makki Emerald",
    bg: "#061811",
    paperColor: "#0b251b",
    borderColor: "rgba(16, 185, 129, 0.45)",
    textColor: "#6ee7b7",
    colorSwatch: "#0b251b",
    fontColor: "#6ee7b7",
    fontNameAr: "خط زمردي مضيء",
    fontNameEn: "Luminous Mint",
    filter: "invert(0.92) sepia(0.7) hue-rotate(95deg) brightness(1.22) contrast(1.3)",
    blendMode: "normal",
    cardBg: "rgba(11, 37, 27, 0.95)",
  },
  {
    id: "royal",
    nameAr: "الأزرق الملكي الداكن",
    nameEn: "Royal Blue",
    bg: "#081324",
    paperColor: "#0d1f3b",
    borderColor: "rgba(59, 130, 246, 0.45)",
    textColor: "#bae6fd",
    colorSwatch: "#0d1f3b",
    fontColor: "#bae6fd",
    fontNameAr: "خط فضي ياقوتي",
    fontNameEn: "Silver Sapphire",
    filter: "invert(0.92) sepia(0.35) hue-rotate(175deg) brightness(1.22) contrast(1.25)",
    blendMode: "normal",
    cardBg: "rgba(13, 31, 59, 0.95)",
  },
  {
    id: "custom",
    nameAr: "لون مخصص حر",
    nameEn: "Custom Color",
    bg: "#18181b",
    paperColor: "#ffffff",
    borderColor: "rgba(156, 163, 175, 0.4)",
    textColor: "#111827",
    colorSwatch: "#ffffff",
    fontColor: "#111827",
    fontNameAr: "خط مخصص حر",
    fontNameEn: "Custom Font",
    filter: "none",
    blendMode: "multiply",
    cardBg: "rgba(255, 255, 255, 0.95)",
  },
];

export const QUICK_FONT_PRESETS = [
  { id: "gold", nameAr: "ذهب ملكي", hex: "#fde047" },
  { id: "charcoal", nameAr: "أسود كحلي", hex: "#111827" },
  { id: "sepia_brown", nameAr: "بني عتيق", hex: "#382414" },
  { id: "mint_emerald", nameAr: "زمردي مكي", hex: "#6ee7b7" },
  { id: "sapphire", nameAr: "ياقوتي أزرق", hex: "#bae6fd" },
  { id: "pure_ivory", nameAr: "عاجي ناصع", hex: "#f9fafb" },
];

function computeMushafFilter(
  themeId: string,
  customBg: string,
  customFont: string
): { filter: string; blendMode: "multiply" | "normal" } {
  const preset = MUSHAF_THEMES.find((t) => t.id === themeId);
  if (preset && preset.id !== "custom") {
    return { filter: preset.filter, blendMode: preset.blendMode };
  }

  const fontHex = (customFont || "#111827").replace("#", "");
  const fr = parseInt(fontHex.slice(0, 2), 16) || 0;
  const fg = parseInt(fontHex.slice(2, 4), 16) || 0;
  const fb = parseInt(fontHex.slice(4, 6), 16) || 0;
  const fontLuminance = (0.299 * fr + 0.587 * fg + 0.114 * fb) / 255;

  if (fontLuminance > 0.5) {
    if (fr > 160 && fg > 140 && fb < 130) {
      return { filter: "invert(0.95) sepia(0.65) hue-rotate(15deg) brightness(1.22) contrast(1.3)", blendMode: "normal" };
    }
    if (fg > fr && fg > fb) {
      return { filter: "invert(0.92) sepia(0.7) hue-rotate(95deg) brightness(1.22) contrast(1.3)", blendMode: "normal" };
    }
    if (fb > fr) {
      return { filter: "invert(0.92) sepia(0.35) hue-rotate(175deg) brightness(1.22) contrast(1.25)", blendMode: "normal" };
    }
    return { filter: "invert(0.95) brightness(1.2) contrast(1.25)", blendMode: "normal" };
  } else {
    if (fr > 50 && fg < 60 && fb < 40) {
      return { filter: "sepia(0.85) contrast(1.22) brightness(0.92)", blendMode: "multiply" };
    }
    return { filter: "contrast(1.1) brightness(0.98)", blendMode: "multiply" };
  }
}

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

const QURAN_TABS = ["mushaf", "audio", "discord"] as const;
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
  const [, setLocation] = useLocation();

  // ── Tab State ─────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<QuranTab>("mushaf");

  // ── Reader View Mode (Unified inside Tab 1: Image vs Text) ─────────────────
  const [viewMode, setViewMode] = useState<"image" | "text">("image");
  const [mushafTheme, setMushafTheme] = useState<string>("cream");
  const [mushafCustomBgColor, setMushafCustomBgColor] = useState<string>("#fffdf5");
  const [mushafCustomFontColor, setMushafCustomFontColor] = useState<string>("#111827");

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
  const [mushafZoom, setMushafZoom] = useState<number>(100);
  const [mushafFitWidth, setMushafFitWidth] = useState<boolean>(false);
  const mushafImgRef = useRef<HTMLImageElement | null>(null);

  const mushafLayouts = [
    { value: "madinah-1405", label: isAr ? "مصحف المدينة 1405" : "Madinah 1405" },
    { value: "madinah-1422", label: isAr ? "مصحف المدينة 1422" : "Madinah 1422" },
    { value: "madinah-1439", label: isAr ? "مصحف المدينة 1439" : "Madinah 1439" },
    { value: "madinah-tajweed", label: isAr ? "المصحف المجود الملون" : "Tajweed Mushaf" },
    { value: "warsh", label: isAr ? "رواية ورش عن نافع" : "Warsh Recitation" },
    { value: "qalon", label: isAr ? "رواية قالون عن نافع" : "Qalon Recitation" },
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

  const jumpToMushafPage = (targetPage: number) => {
    const valid = Math.max(1, Math.min(604, targetPage));
    setMushafPage(valid);
    setMushafLoading(true);
    setMushafError("");
  };

  const handleThemeChange = (themeId: string, customBg?: string, customFont?: string) => {
    setMushafTheme(themeId);
    const themePreset = MUSHAF_THEMES.find((t) => t.id === themeId);
    const bgColor = customBg !== undefined ? customBg : (themeId === "custom" ? (mushafCustomBgColor || "#fffdf5") : (themePreset?.paperColor || "#fffdf5"));
    const fontColor = customFont !== undefined ? customFont : (themeId === "custom" ? (mushafCustomFontColor || "#111827") : (themePreset?.fontColor || "#111827"));
    if (customBg !== undefined) setMushafCustomBgColor(customBg);
    if (customFont !== undefined) setMushafCustomFontColor(customFont);
    patchQuran({
      mushafTheme: themeId,
      mushafCustomBgColor: bgColor,
      mushafCustomFontColor: fontColor,
    });
  };

  // Keyboard Arrow Navigation for Mushaf Pages
  useEffect(() => {
    if (activeTab !== "mushaf" || viewMode !== "image") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || activeEl?.isContentEditable) {
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        // In Arabic Mushaf: left turns to next page (1 -> 2)
        setMushafPage((p) => {
          const next = Math.min(604, p + 1);
          setMushafLoading(true);
          setMushafError("");
          return next;
        });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        // Right turns to previous page (2 -> 1)
        setMushafPage((p) => {
          const next = Math.max(1, p - 1);
          setMushafLoading(true);
          setMushafError("");
          return next;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, viewMode]);

  const handleSendMushafToDiscord = async () => {
    if (!guildId || !cfg?.quran?.channelId) {
      toast({ title: isAr ? "حدد قناة النشر أولاً في إعدادات ديسكورد" : "Set a broadcast channel first", variant: "destructive" });
      return;
    }
    setSendingMushaf(true);
    try {
      await api.post(`/islamic/${guildId}/send-mushaf-page`, {
        page: mushafPage,
        layout: mushafLayout,
        channelId: cfg.quran.channelId,
      });
      toast({ title: isAr ? `تم إرسال صفحة ${mushafPage} إلى ديسكورد بنجاح` : `Page ${mushafPage} sent to Discord successfully` });
    } catch {
      toast({ title: isAr ? "فشل إرسال الصفحة" : "Send failed", variant: "destructive" });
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
        if (res.data?.quran?.defaultView) setViewMode(res.data.quran.defaultView);
        if (res.data?.quran?.mushafLayout) setMushafLayout(res.data.quran.mushafLayout);
        if (res.data?.quran?.mushafTheme) setMushafTheme(res.data.quran.mushafTheme);
        if (res.data?.quran?.mushafCustomBgColor) setMushafCustomBgColor(res.data.quran.mushafCustomBgColor);
        if (res.data?.quran?.mushafCustomFontColor) setMushafCustomFontColor(res.data.quran.mushafCustomFontColor);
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

  const currentTheme = useMemo(
    () => MUSHAF_THEMES.find((t) => t.id === mushafTheme) || MUSHAF_THEMES[0],
    [mushafTheme]
  );
  const currentPaperBg = mushafTheme === "custom" ? (mushafCustomBgColor || "#ffffff") : currentTheme.paperColor;
  const currentFontColor = mushafTheme === "custom" ? (mushafCustomFontColor || "#111827") : currentTheme.fontColor;
  const { filter: mushafFilter, blendMode: mushafBlendMode } = useMemo(
    () => computeMushafFilter(mushafTheme, currentPaperBg, currentFontColor),
    [mushafTheme, currentPaperBg, currentFontColor]
  );

  // Initial page load shows ONE shared skeleton until BOTH the config and the
  // first surah's ayahs are ready — previously the page frame appeared and
  // then the ayahs stream loaded again with its own in-page skeleton.
  // Surah switches keep the inner ayahs skeleton (user-triggered feedback,
  // not a page load).
  if (!cfg || !quran || (ayahs.length === 0 && !ayahsError)) {
    return <PageShell loading />;
  }

  const tabs: SubTab[] = [
    {
      key: "mushaf",
      label: isAr ? "المصحف والقراءة" : "Mushaf & Reader",
      icon: <BookOpen className="w-4 h-4 text-emerald-500" />,
    },
    {
      key: "audio",
      label: isAr ? "الاستماع والتلاوات" : "Audio Studio",
      icon: <Headphones className="w-4 h-4 text-sky-500" />,
    },
    {
      key: "discord",
      label: isAr ? "إعدادات ديسكورد والنشر" : "Discord & Automation",
      icon: <Radio className="w-4 h-4 text-purple-500" />,
    },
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
          {/* View Mode Switcher Header & Server Default View Control */}
          <SectionCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Mode Toggle Pills: Image vs Text */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {isAr ? "طريقة القراءة:" : "Display Mode:"}
                </span>
                <div className="flex bg-secondary/60 p-1 rounded-xl border border-border/60">
                  <button
                    type="button"
                    onClick={() => setViewMode("image")}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      viewMode === "image"
                        ? "bg-primary text-primary-foreground shadow"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{isAr ? "صفحات المصحف (صورة)" : "Mushaf Pages (Image)"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode("text")}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      viewMode === "text"
                        ? "bg-primary text-primary-foreground shadow"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{isAr ? "المصحف النصي والتفسير" : "Text Reader & Tafsir"}</span>
                  </button>
                </div>
              </div>

              {/* Server Default View Option */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">
                  {isAr ? "العرض الافتراضي لسيرفرك:" : "Server Default:"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextMode = quran.defaultView === "image" ? "text" : "image";
                    patchQuran({ defaultView: nextMode });
                    toast({
                      title: isAr ? "تم تحديث العرض الافتراضي للسيرفر" : "Server Default Updated",
                      description:
                        nextMode === "image"
                          ? isAr
                            ? "تم ضبط صفحات المصحف المصورة كعرض افتراضي لسيرفرك."
                            : "Image mode set as default for this server."
                          : isAr
                          ? "تم ضبط المصحف النصي كعرض افتراضي لسيرفرك."
                          : "Text reader set as default for this server.",
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-border/60 bg-secondary/40 hover:bg-secondary text-xs font-semibold flex items-center gap-2 transition-all"
                  title={isAr ? "تبديل العرض الافتراضي الذي يتم حفظه للسيرفر" : "Toggle default view saved for guild"}
                >
                  <Palette className="w-3.5 h-3.5 text-primary" />
                  <span>
                    {(quran.defaultView || "image") === "image"
                      ? isAr
                        ? "الافتراضي: المصحف المصور"
                        : "Default: Image"
                      : isAr
                      ? "الافتراضي: النص والتفسير"
                      : "Default: Text"}
                  </span>
                </button>
              </div>
            </div>

            {/* Theme & Calligraphy Palette (Applied to both Image & Text views) */}
            <div className="mt-4 pt-4 border-t border-border/50">
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-primary" />
                    <span className="text-xs font-bold text-foreground">
                      {isAr ? "سمة صفحات المصحف وتناسق لون الخط:" : "Mushaf Theme & Calligraphy Colors:"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{isAr ? "السمة الحالية:" : "Active:"}</span>
                    <span className="font-semibold text-foreground">
                      {isAr ? currentTheme.nameAr : currentTheme.nameEn}
                    </span>
                    <span
                      className="inline-block w-3.5 h-3.5 rounded-full border border-black/30 shrink-0"
                      style={{ backgroundColor: currentPaperBg }}
                      title={isAr ? "لون الورق" : "Paper color"}
                    />
                    <span>·</span>
                    <span className="font-semibold" style={{ color: currentFontColor }}>
                      {isAr ? currentTheme.fontNameAr : currentTheme.fontNameEn}
                    </span>
                    <span
                      className="inline-block w-3.5 h-3.5 rounded-full border border-black/30 shrink-0"
                      style={{ backgroundColor: currentFontColor }}
                      title={isAr ? "لون الخط" : "Font color"}
                    />
                  </div>
                </div>

                {/* Preset Buttons with Dual Swatches [Paper | Font] */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {MUSHAF_THEMES.map((theme) => {
                    const isSelected = mushafTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handleThemeChange(theme.id)}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-xs font-semibold transition-all text-right ${
                          isSelected
                            ? "border-primary bg-primary/10 text-primary shadow-sm ring-1 ring-primary/40"
                            : "border-border/60 bg-secondary/30 hover:bg-secondary/60 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {/* Dual Swatch Circle */}
                        <span
                          className="flex items-center justify-center w-5 h-5 rounded-full border border-black/20 shadow-inner shrink-0"
                          style={{ backgroundColor: theme.paperColor }}
                          title={`${isAr ? "الورق" : "Paper"}: ${theme.paperColor} | ${isAr ? "الخط" : "Font"}: ${theme.fontColor}`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shadow-sm"
                            style={{ backgroundColor: theme.fontColor }}
                          />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold truncate text-[11px] leading-tight">
                            {isAr ? theme.nameAr : theme.nameEn}
                          </span>
                          <span className="text-[10px] opacity-75 font-normal truncate leading-tight">
                            {isAr ? theme.fontNameAr : theme.fontNameEn}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Theme Pickers (Background + Font + Quick Font Chips) */}
                {mushafTheme === "custom" && (
                  <div className="mt-2 p-3 rounded-xl bg-secondary/40 border border-border/60 flex flex-wrap items-center justify-between gap-4">
                    {/* Paper Background Color Picker */}
                    <div className="flex items-center gap-2.5">
                      <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <span>{isAr ? "لون الورق / الخلفية:" : "Paper Background:"}</span>
                      </label>
                      <div className="flex items-center gap-2 bg-background/80 px-2 py-1 rounded-lg border border-border">
                        <input
                          type="color"
                          value={mushafCustomBgColor}
                          onChange={(e) => handleThemeChange("custom", e.target.value, mushafCustomFontColor)}
                          className="w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent"
                          title={isAr ? "اختر لون الخلفية" : "Choose paper color"}
                        />
                        <span className="text-xs font-mono font-bold text-foreground">
                          {mushafCustomBgColor}
                        </span>
                      </div>
                    </div>

                    {/* Calligraphy Font Color Picker */}
                    <div className="flex items-center gap-2.5">
                      <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <span>{isAr ? "لون خط المصحف:" : "Calligraphy Font Color:"}</span>
                      </label>
                      <div className="flex items-center gap-2 bg-background/80 px-2 py-1 rounded-lg border border-border">
                        <input
                          type="color"
                          value={mushafCustomFontColor}
                          onChange={(e) => handleThemeChange("custom", mushafCustomBgColor, e.target.value)}
                          className="w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent"
                          title={isAr ? "اختر لون الخط" : "Choose font color"}
                        />
                        <span className="text-xs font-mono font-bold text-foreground">
                          {mushafCustomFontColor}
                        </span>
                      </div>
                    </div>

                    {/* Quick Font Presets Chips */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-muted-foreground font-semibold">
                        {isAr ? "ألوان خط سريعة:" : "Quick Fonts:"}
                      </span>
                      {QUICK_FONT_PRESETS.map((chip) => {
                        const isChipActive = mushafCustomFontColor.toLowerCase() === chip.hex.toLowerCase();
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => handleThemeChange("custom", mushafCustomBgColor, chip.hex)}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                              isChipActive
                                ? "border-primary bg-primary/20 text-foreground ring-1 ring-primary"
                                : "border-border/60 bg-background/60 hover:bg-background text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: chip.hex }}
                            />
                            <span>{isAr ? chip.nameAr : chip.id}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </SectionCard>

          {/* ──────────────────────────────────────────────────────────────── */}
          {/* VIEW MODE 1: IMAGE VIEWER                                        */}
          {/* ──────────────────────────────────────────────────────────────── */}
          {viewMode === "image" && (
            <div className="space-y-4">
              {/* Controls Toolbar */}
              <SectionCard
                icon={<ImageIcon className="w-4 h-4" />}
                iconColor="#f59e0b"
                title={isAr ? "مستعرض صفحات المصحف الشريف" : "Holy Quran Mushaf Viewer"}
                description={
                  isAr
                    ? "تصفح صفحات المصحف الشريف المعتمدة بالرسم العثماني عالي الدقة مع إمكانية التنقل السريع بالسورة أو الصفحة وخيارات التكبير والنشر المباشر لديسكورد."
                    : "Explore authentic Uthmani Mushaf pages in high-resolution with instant Surah jumping, zoom controls, and Discord broadcasting."
                }
                actions={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendMushafToDiscord}
                    disabled={sendingMushaf || !cfg?.quran?.channelId}
                    className="gap-2 text-xs h-9 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border-emerald-500/30"
                  >
                    {sendingMushaf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{isAr ? "إرسال لديسكورد" : "Send to Discord"}</span>
                  </Button>
                }
              >
                {/* Navigation Toolbar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  {/* Surah Quick Jump */}
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      {isAr ? "الانتقال السريع لسورة:" : "Jump to Surah:"}
                    </label>
                    <CustomSelect
                      value={String(getSurahForMushafPage(mushafPage).number)}
                      onChange={(v) => {
                        const surahNum = Number(v);
                        const targetPage = SURAH_START_PAGES[surahNum] || 1;
                        jumpToMushafPage(targetPage);
                      }}
                      options={surahSelectOptions}
                      placeholder={isAr ? "اختر سورة..." : "Select Surah..."}
                    />
                  </div>

                  {/* Layout / Recitation Selector */}
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      {isAr ? "الرواية / نوع المصحف:" : "Recitation / Layout:"}
                    </label>
                    <CustomSelect
                      value={mushafLayout}
                      onChange={(v) => {
                        setMushafLayout(v);
                        patchQuran({ mushafLayout: v });
                        setMushafLoading(true);
                        setMushafImgKey((k) => k + 1);
                      }}
                      options={mushafLayouts}
                      placeholder={isAr ? "اختر الرواية..." : "Select layout..."}
                    />
                  </div>

                  {/* Page Stepper & Number Input */}
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      {isAr ? "رقم الصفحة والتنقل:" : "Page Navigation:"}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={mushafPage <= 1}
                        onClick={() => navigateMushafPage(-1)}
                        className="h-9 px-2.5"
                        title={isAr ? "الصفحة السابقة" : "Previous Page"}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>

                      <div className="flex-1 flex items-center justify-center gap-1 h-9 px-2 rounded-xl bg-secondary/50 border border-border">
                        <input
                          type="number"
                          min={1}
                          max={604}
                          value={mushafPage}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (!isNaN(val)) jumpToMushafPage(val);
                          }}
                          className="w-12 bg-transparent text-sm font-mono font-bold text-foreground text-center outline-none"
                          dir="ltr"
                        />
                        <span className="text-xs text-muted-foreground font-mono">/ 604</span>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        disabled={mushafPage >= 604}
                        onClick={() => navigateMushafPage(1)}
                        className="h-9 px-2.5"
                        title={isAr ? "الصفحة التالية" : "Next Page"}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Zoom & View Controls */}
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      {isAr ? "التكبير والعرض:" : "Zoom & Display:"}
                    </label>
                    <div className="flex items-center gap-1 h-9 bg-secondary/40 p-1 rounded-xl border border-border/60">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={mushafZoom <= 70}
                        onClick={() => setMushafZoom((z) => Math.max(70, z - 15))}
                        className="h-7 w-7 p-0"
                        title={isAr ? "تصغير" : "Zoom Out"}
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </Button>

                      <span className="flex-1 text-center text-xs font-mono font-semibold text-muted-foreground select-none">
                        {mushafZoom}%
                      </span>

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={mushafZoom >= 160}
                        onClick={() => setMushafZoom((z) => Math.min(160, z + 15))}
                        className="h-7 w-7 p-0"
                        title={isAr ? "تكبير" : "Zoom In"}
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setMushafZoom(100);
                          setMushafFitWidth(false);
                        }}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                        title={isAr ? "إعادة ضبط التكبير" : "Reset Zoom"}
                      >
                        <RotateCcw className="w-3 h-3" />
                      </Button>

                      <Button
                        variant={mushafFitWidth ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => setMushafFitWidth((prev) => !prev)}
                        className="h-7 w-7 p-0"
                        title={isAr ? "ملء العرض" : "Fit Width"}
                      >
                        <Maximize2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </SectionCard>

              {/* Mushaf Page Viewer Display Card */}
              <SectionCard>
                {/* Top Bar with Page Metadata */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/50">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Surah Name Badge */}
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 text-xs font-semibold">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{getSurahForMushafPage(mushafPage).name}</span>
                    </div>

                    {/* Juz Badge */}
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-400 text-xs font-semibold">
                      <Compass className="w-3.5 h-3.5" />
                      <span>
                        {isAr
                          ? `الجزء ${getJuzForMushafPage(mushafPage)}`
                          : `Juz ${getJuzForMushafPage(mushafPage)}`}
                      </span>
                    </div>

                    {/* Layout Badge */}
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 text-xs font-semibold">
                      <Layers className="w-3.5 h-3.5" />
                      <span>
                        {mushafLayouts.find((l) => l.value === mushafLayout)?.label || mushafLayout}
                      </span>
                    </div>
                  </div>

                  {/* Progress and Page Count */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground font-mono">
                      {isAr ? "صفحة" : "Page"} {mushafPage} {isAr ? "من" : "of"} 604
                    </span>
                    <div className="w-28 h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${(mushafPage / 604) * 100}%` }}
                      />
                    </div>
                    <a
                      href={getMushafPageUrl(mushafPage, mushafLayout)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                      title={isAr ? "فتح الصورة الأصلية بدقة عالية" : "Open Original High-Res Image"}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                {/* Framed Mushaf Page Canvas matching User Reference */}
                <div
                  className="relative min-h-[580px] flex items-center justify-center p-4 sm:p-6 overflow-auto rounded-2xl border transition-colors duration-300 mt-4"
                  style={{
                    backgroundColor: mushafTheme === "custom" ? currentPaperBg : currentTheme.bg,
                    borderColor: currentTheme.borderColor,
                  }}
                >
                  {/* Luxury Loading overlay */}
                  {mushafLoading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm rounded-2xl z-20">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                        <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-semibold text-foreground">
                          {isAr ? `جاري تحميل صفحة ${mushafPage}...` : `Loading Page ${mushafPage}...`}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {isAr ? "الرسم العثماني المعتمد عالي الدقة" : "High-resolution authenticated Uthmani scripture"}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Error state */}
                  {mushafError && !mushafLoading && (
                    <div className="flex flex-col items-center gap-3 text-center p-8 z-10">
                      <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500">
                        <AlertCircle className="w-7 h-7" />
                      </div>
                      <h4 className="text-sm font-bold text-foreground">
                        {isAr ? "تعذر تحميل صفحة المصحف" : "Failed to load Mushaf page"}
                      </h4>
                      <p className="text-xs text-muted-foreground max-w-md">{mushafError}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setMushafError("");
                          setMushafLoading(true);
                          setMushafImgKey((k) => k + 1);
                        }}
                        className="gap-2 text-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
                      </Button>
                    </div>
                  )}

                  {/* Mushaf Page Image with Theme & Font Styling */}
                  {!mushafError && (
                    <div
                      className="transition-transform duration-200 ease-out origin-top flex items-center justify-center p-2 rounded-xl shadow-2xl"
                      style={{
                        transform: mushafZoom !== 100 ? `scale(${mushafZoom / 100})` : "none",
                        width: mushafFitWidth ? "100%" : "auto",
                        backgroundColor: currentPaperBg,
                        border: `1px solid ${currentTheme.borderColor}`,
                        boxShadow: "0 10px 35px -5px rgba(0, 0, 0, 0.35)",
                      }}
                    >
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
                              ? "تعذر تحميل صفحة المصحف من الخادم. تأكد من اتصال الإنترنت."
                              : "Failed to load Mushaf page. Please check network connectivity."
                          );
                        }}
                        className={`rounded-lg transition-opacity duration-300 ${
                          mushafLoading ? "opacity-0" : "opacity-100"
                        } ${mushafFitWidth ? "w-full object-contain" : "max-w-full"}`}
                        style={{
                          maxHeight: mushafFitWidth ? "none" : "82vh",
                          backgroundColor: currentPaperBg,
                          mixBlendMode: mushafBlendMode,
                          filter: mushafFilter,
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Bottom Keyboard & Navigation Quick Help */}
                <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-border/40 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {isAr ? "اختصار الكيبورد:" : "Keyboard:"}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-secondary text-foreground font-mono font-bold">
                      ← / →
                    </span>
                    <span>
                      {isAr
                        ? "استخدم أسهم الكيبورد للتنقل بين الصفحات مباشرة على الكمبيوتر."
                        : "Use keyboard arrow keys to navigate pages on desktop."}
                    </span>
                  </div>

                  {cfg?.quran?.channelId && (
                    <div className="flex items-center gap-1.5 text-emerald-500 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isAr
                          ? `قناة النشر الحالية: #${channels?.find((c) => c.id === cfg.quran.channelId)?.name || cfg.quran.channelId}`
                          : `Broadcast channel: #${channels?.find((c) => c.id === cfg.quran.channelId)?.name || cfg.quran.channelId}`}
                      </span>
                    </div>
                  )}
                </div>
              </SectionCard>
            </div>
          )}

          {/* ──────────────────────────────────────────────────────────────── */}
          {/* VIEW MODE 2: TEXT READER & TAFSIR                                */}
          {/* ──────────────────────────────────────────────────────────────── */}
          {viewMode === "text" && (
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
                <div
                  className="relative p-6 rounded-2xl border overflow-hidden text-center transition-colors duration-300"
                  style={{
                    backgroundColor: currentTheme.cardBg,
                    borderColor: currentTheme.borderColor,
                  }}
                >
                  <div className="relative z-10 max-w-xl mx-auto">
                    <span
                      className="text-xs font-semibold px-2.5 py-1 rounded-full border inline-block mb-2"
                      style={{
                        backgroundColor: `${currentFontColor}15`,
                        borderColor: `${currentFontColor}35`,
                        color: currentFontColor,
                      }}
                    >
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
                    <h2
                      className="text-3xl sm:text-4xl font-black font-serif mt-1 mb-2 tracking-wide"
                      style={{
                        color: currentFontColor,
                        fontFamily: "'Amiri', 'Amiri Quran', serif",
                      }}
                    >
                      {activeSurah.name}
                    </h2>
                    <p
                      className="text-xs opacity-80"
                      style={{ color: currentFontColor }}
                    >
                      {activeSurah.englishName} — {activeSurah.englishNameTranslation}
                    </p>

                    {/* Basmalah (unless Surah At-Tawbah #9) */}
                    {activeSurah.number !== 9 && (
                      <div
                        className="mt-4 pt-4 border-t font-serif text-xl sm:text-2xl"
                        style={{
                          borderColor: `${currentFontColor}25`,
                          color: currentFontColor,
                          fontFamily: "'Amiri', 'Amiri Quran', serif",
                        }}
                      >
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
                          className="p-4 sm:p-5 rounded-2xl border transition-all"
                          style={{
                            backgroundColor: isBookmarked ? "rgba(245, 158, 11, 0.08)" : currentTheme.cardBg,
                            borderColor: isBookmarked ? "rgba(245, 158, 11, 0.4)" : currentTheme.borderColor,
                          }}
                        >
                          {/* Ayah Header Actions */}
                          <div
                            className="flex items-center justify-between gap-2 pb-3 mb-3 border-b text-xs"
                            style={{ borderColor: `${currentFontColor}20` }}
                          >
                            <span
                              className="font-mono text-xs font-bold px-2 py-0.5 rounded-md"
                              style={{
                                backgroundColor: `${currentFontColor}15`,
                                color: currentFontColor,
                              }}
                            >
                              {selectedSurahNumber}:{ayah.numberInSurah}
                            </span>

                            <div className="flex items-center gap-1">
                              {/* Copy */}
                              <button
                                type="button"
                                onClick={() => copyAyahText(displayText, ayah.numberInSurah)}
                                className="p-1.5 rounded-lg opacity-70 hover:opacity-100 hover:bg-secondary transition-all"
                                style={{ color: currentFontColor }}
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
                                className="p-1.5 rounded-lg transition-all"
                                style={{
                                  color: isBookmarked ? "#f59e0b" : currentFontColor,
                                  backgroundColor: isBookmarked ? "rgba(245, 158, 11, 0.15)" : "transparent",
                                }}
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
                                  className="p-1.5 rounded-lg transition-all"
                                  style={{
                                    color: currentFontColor,
                                    backgroundColor: isTafsirOpen ? `${currentFontColor}20` : "transparent",
                                  }}
                                  title={isAr ? "التفسير الميسر" : "Tafsir"}
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Ayah Text in Uthmani Script */}
                          <p
                            className={`text-right font-serif select-text ${fontClasses}`}
                            style={{
                              color: currentFontColor,
                              fontFamily: "'Amiri', 'Amiri Quran', serif",
                            }}
                            dir="rtl"
                          >
                            {displayText}
                            <span
                              className="inline-flex items-center justify-center w-7 h-7 mx-2 rounded-full border text-xs font-sans font-bold select-none"
                              style={{
                                borderColor: currentFontColor,
                                color: currentFontColor,
                                backgroundColor: `${currentFontColor}18`,
                              }}
                            >
                              {ayah.numberInSurah}
                            </span>
                          </p>

                          {/* Collapsible Tafsir Box */}
                          {showTafsir && (isTafsirOpen || tafsirData.length > 0) && matchingTafsir && (
                            <div
                              className="mt-4 p-3.5 rounded-xl border text-xs leading-relaxed text-right"
                              style={{
                                backgroundColor: `${currentFontColor}0a`,
                                borderColor: `${currentFontColor}20`,
                                color: currentFontColor,
                                opacity: 0.9,
                              }}
                              dir="rtl"
                            >
                              <span
                                className="font-bold block mb-1"
                                style={{ color: currentFontColor }}
                              >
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

              {/* Commands Permission Management Banner */}
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0 mt-0.5">
                    <Terminal className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      {isAr ? "ضبط صلاحيات ورتب وقنوات أمر القرآن (/quran):" : "Command Permissions & Channels:"}
                    </h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {isAr
                        ? "لتحديد الرتب المسموح لها باستخدام أمر /quran، أو حصر الأمر في قنوات محددة، أو تعديل البادئة والأسماء البديلة، يرجى التوجه لصفحة إدارة الأوامر."
                        : "To manage allowed roles, restrict command to specific channels, or customize command aliases, visit the Commands Manager."}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setLocation(`/guild/${guildId}/commands`)}
                  className="gap-2 text-xs shrink-0 bg-background/80 hover:bg-background border-amber-500/40 text-amber-500 font-semibold"
                >
                  <span>{isAr ? "إدارة الأوامر" : "Commands Manager"}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </div>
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
