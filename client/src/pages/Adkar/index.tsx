import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "wouter";
import {
  Sunrise,
  Moon,
  Sparkles,
  Send,
  Plus,
  Trash2,
  Copy,
  Check,
  CheckCircle2,
  RotateCcw,
  Clock,
  MessageSquare,
  Volume2,
  Loader2,
  Bookmark,
  Share2,
} from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { LayoutTemplate } from "@/components/ui/glass-icons";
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
import { Switch } from "@/components/ui/switch";
import { TimePicker } from "@/components/date-time";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { EmbedModeSelector } from "@/components/embed-editor/EmbedModeSelector";
import type { CustomDhikr, IslamicConfig } from "@shared/config/islamic-defaults";

// ─── Authenticated Prophetic Adkar Dataset with Hadith Citations ────────────

interface DhikrDef {
  id: string;
  text: string;
  repeat: number;
  source: string;
  virtue?: string;
}

const MORNING_ADKAR: DhikrDef[] = [
  {
    id: "m_1",
    text: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ",
    repeat: 1,
    source: "صحيح مسلم",
    virtue: "حفظ العبد وسؤاله خير اليوم وبركته",
  },
  {
    id: "m_2",
    text: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    repeat: 1,
    source: "صحيح البخاري (سيد الاستغفار)",
    virtue: "من قالها موقناً بها ومات من يومه دخل الجنة",
  },
  {
    id: "m_3",
    text: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ",
    repeat: 1,
    source: "سنن الترمذي",
    virtue: "شكر نعمة الصباح والإقرار بالبعث والنشور",
  },
  {
    id: "m_4",
    text: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ",
    repeat: 3,
    source: "سنن أبي داود والترمذي",
    virtue: "لم يضره شيء حتى يمسي",
  },
  {
    id: "m_5",
    text: "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا",
    repeat: 3,
    source: "مسند أحمد وسنن أبي داود",
    virtue: "كان حقاً على الله أن يرضيه يوم القيامة",
  },
  {
    id: "m_6",
    text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    repeat: 100,
    source: "صحيح مسلم",
    virtue: "حُطَّت خطاياه وإن كانت مثل زبد البحر ولم يأتِ أحد بأفضل مما جاء به",
  },
  {
    id: "m_7",
    text: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
    repeat: 1,
    source: "سنن النسائي والمستدرك",
    virtue: "سؤال الله كمال التوفيق والحفظ في الأمور كلها",
  },
  {
    id: "m_8",
    text: "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
    repeat: 7,
    source: "سنن أبي داود",
    virtue: "كفاه الله ما أهمه من أمر دنياه وآخرته",
  },
  {
    id: "m_9",
    text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ",
    repeat: 3,
    source: "صحيح مسلم",
    virtue: "تعدل في الأجر ساعات طوال من التسبيح والذكر",
  },
  {
    id: "m_10",
    text: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    repeat: 10,
    source: "صحيح البخاري ومسلم",
    virtue: "كانت له عدل أربع رقاب وكُتبت له مائة حسنة ومُحيت عنه مائة سيئة",
  },
];

const EVENING_ADKAR: DhikrDef[] = [
  {
    id: "e_1",
    text: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا",
    repeat: 1,
    source: "صحيح مسلم",
    virtue: "حفظ العبد وسؤاله خير الليلة وبركتها",
  },
  {
    id: "e_2",
    text: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    repeat: 1,
    source: "صحيح البخاري (سيد الاستغفار)",
    virtue: "من قالها موقناً بها ومات من ليلته دخل الجنة",
  },
  {
    id: "e_3",
    text: "اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ",
    repeat: 1,
    source: "سنن الترمذي",
    virtue: "استشعار الرجوع والمصير إلى الله في ختام النهار",
  },
  {
    id: "e_4",
    text: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    repeat: 3,
    source: "صحيح مسلم",
    virtue: "لم تضره حمة ولا شيء في تلك الليلة",
  },
  {
    id: "e_5",
    text: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ",
    repeat: 3,
    source: "سنن أبي داود والترمذي",
    virtue: "لم يضره شيء حتى يصبح",
  },
  {
    id: "e_6",
    text: "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا",
    repeat: 3,
    source: "مسند أحمد",
    virtue: "كان حقاً على الله أن يرضيه يوم القيامة",
  },
  {
    id: "e_7",
    text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    repeat: 100,
    source: "صحيح مسلم",
    virtue: "غفران الذنوب وعلو المكانة والدرجات",
  },
  {
    id: "e_8",
    text: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
    repeat: 1,
    source: "سنن النسائي",
    virtue: "سؤال الاستغاثة برحمة الحي القيوم",
  },
  {
    id: "e_9",
    text: "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
    repeat: 7,
    source: "سنن أبي داود",
    virtue: "كفاه الله ما أهمه من أمر دنياه وآخرته",
  },
  {
    id: "e_10",
    text: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    repeat: 10,
    source: "صحيح البخاري ومسلم",
    virtue: "حرز عظيم من الشيطان ومغفرة للخطايا",
  },
];

const TASBEEH_PRESETS = [
  { id: "subhanallah", ar: "سُبْحَانَ اللَّهِ", target: 33 },
  { id: "alhamdulillah", ar: "الْحَمْدُ لِلَّهِ", target: 33 },
  { id: "allahuakbar", ar: "اللَّهُ أَكْبَرُ", target: 33 },
  { id: "tahlil", ar: "لَا إِلَهَ إِلَّا اللَّهُ", target: 100 },
  { id: "istighfar", ar: "أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ", target: 100 },
  { id: "salawat", ar: "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ", target: 100 },
];

const CATEGORIES = [
  { id: "protection", ar: "الحماية والتحصين", en: "Protection" },
  { id: "gratitude", ar: "الشكر والامتنان", en: "Gratitude" },
  { id: "forgiveness", ar: "الاستغفار والتوبة", en: "Forgiveness" },
  { id: "praise", ar: "التسبيح والتهليل", en: "Praise" },
];

type AdkarTab = "morning" | "evening" | "tasbeeh" | "discord";

export default function AdkarPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr } = useTranslation();
  const { channels } = useGuildData(guildId);
  const { toast } = useToast();

  const [tab, setTab] = useState<AdkarTab>("morning");
  const [cfg, setCfg] = useState<IslamicConfig | null>(null);
  const [initialCfg, setInitialCfg] = useState<IslamicConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingType, setTestingType] = useState<"morning" | "evening" | null>(null);

  // Interactive local counters for dhikrs: { [dhikrId]: currentCount }
  const [counters, setCounters] = useState<Record<string, number>>({});

  // Interactive Masbaha state
  const [selectedTasbeeh, setSelectedTasbeeh] = useState(TASBEEH_PRESETS[0]);
  const [tasbeehCount, setTasbeehCount] = useState(0);

  useEffect(() => {
    if (!guildId) return;
    api.get(`/islamic/${guildId}`)
      .then((res) => {
        setCfg(res.data);
        setInitialCfg(res.data);
      })
      .catch(() => {});
  }, [guildId]);

  const channelOptions: SelectOption[] = useMemo(
    () =>
      channels
        .filter((c) => c.type === 0 || c.type === "GUILD_TEXT" || c.type === "text")
        .map((c) => ({ value: c.id, label: `# ${c.name}` })),
    [channels]
  );

  if (!cfg) {
    return (
      <PageShell loading>
        <PageHeader
          title={isAr ? "الأذكار والتسابيح" : "Adkar & Invocations"}
          description=""
        />
      </PageShell>
    );
  }

  const adkar = cfg.adkar;
  const patchAdkar = (patch: Partial<typeof adkar>) => {
    setCfg({ ...cfg, adkar: { ...adkar, ...patch } });
    setDirty(true);
  };

  const save = async () => {
    if (!guildId) return;
    setSaving(true);
    try {
      const res = await api.post(`/islamic/${guildId}/update`, { settings: cfg });
      setCfg(res.data.config);
      setInitialCfg(res.data.config);
      setDirty(false);
      toast({
        title: isAr ? "تم حفظ إعدادات الأذكار بنجاح" : "Adkar settings saved successfully",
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

  const handleTestAdkar = async (type: "morning" | "evening") => {
    if (!guildId) return;
    setTestingType(type);
    try {
      await api.post(`/islamic/${guildId}/test-adkar`, { type });
      toast({
        title: isAr
          ? `تم إرسال أذكار ${type === "morning" ? "الصباح" : "المساء"} التجريبية بنجاح`
          : `Test ${type} adkar sent successfully`,
      });
    } catch {
      toast({
        title: isAr ? "فشل إرسال الأذكار التجريبية" : "Test dispatch failed",
        variant: "destructive",
      });
    } finally {
      setTestingType(null);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: isAr ? "تم نسخ الذكر إلى الحافظة" : "Dhikr copied to clipboard",
    });
  };

  const incrementCounter = (id: string, max: number) => {
    setCounters((prev) => {
      const cur = prev[id] || 0;
      const next = cur >= max ? 0 : cur + 1;
      return { ...prev, [id]: next };
    });
  };

  const tabs = [
    { key: "morning", label: isAr ? "أذكار الصباح" : "Morning Adkar" },
    { key: "evening", label: isAr ? "أذكار المساء" : "Evening Adkar" },
    { key: "tasbeeh", label: isAr ? "السبحة والأذكار المخصصة" : "Tasbeeh & Custom" },
    { key: "discord", label: isAr ? "المظهر وإعدادات ديسكورد" : "Discord & Style" },
  ];

  return (
    <PageShell>
      {/* PageHeader with Master Switch matching Reference Pages */}
      <PageHeader
        title={isAr ? "الأذكار والتسابيح" : "Adkar & Invocations"}
        description={
          isAr
            ? "أذكار الصباح والمساء المأثورة، النشر التلقائي المجدول، والسبحة الإلكترونية التفاعلية."
            : "Prophetic morning and evening Adkar, scheduled automated posts, and interactive Tasbeeh."
        }
        actions={
          <div className="flex items-center gap-3 bg-secondary/40 px-3 py-1.5 rounded-xl border border-border/60">
            <span
              className="text-xs font-semibold"
              style={{ color: adkar.autoPostEnabled ? "#10b981" : colors.sub }}
            >
              {adkar.autoPostEnabled
                ? isAr
                  ? "النشر نشط"
                  : "Auto-Post Active"
                : isAr
                ? "معطل"
                : "Disabled"}
            </span>
            <Switch
              checked={adkar.autoPostEnabled}
              onCheckedChange={(v) => patchAdkar({ autoPostEnabled: v })}
              className="data-[state=checked]:bg-emerald-500"
            />
          </div>
        }
      />

      <SubTabs tabs={tabs} active={tab} onChange={(k) => setTab(k as AdkarTab)} />

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: MORNING ADKAR (Direct Settings at Top + Clean Card Grid)      */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab === "morning" && (
        <div className="space-y-4">
          {/* Top 2-Column Settings Row matching reference pages */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard
              icon={<Sunrise className="w-4 h-4" />}
              iconColor="#f59e0b"
              title={isAr ? "إعدادات نشر أذكار الصباح" : "Morning Auto-Post Settings"}
              description={
                isAr
                  ? "تحديد القناة والتوقيت اليومي لإرسال أذكار الصباح تلقائياً في ديسكورد."
                  : "Specify Discord channel and daily scheduled time for morning adkar."
              }
              actions={
                <Switch
                  checked={adkar.includeMorning}
                  onCheckedChange={(v) => patchAdkar({ includeMorning: v })}
                  className="data-[state=checked]:bg-emerald-500"
                />
              }
            >
              <div className="space-y-3 mt-2">
                <SettingRow
                  label={isAr ? "قناة أذكار الصباح" : "Morning Channel"}
                  hint={isAr ? "الروم التي سيتم إرسال أذكار الصباح إليها" : "Channel where morning adkar is posted"}
                >
                  <div className="w-52">
                    <CustomSelect
                      value={adkar.morningChannelId}
                      onChange={(v) => patchAdkar({ morningChannelId: v })}
                      placeholder={isAr ? "اختر قناة..." : "Select channel..."}
                      options={channelOptions}
                    />
                  </div>
                </SettingRow>

                <SettingRow
                  label={isAr ? "توقيت نشر الصباح" : "Morning Time"}
                  hint={isAr ? "الموعد اليومي المفضل لنشر الأذكار" : "Daily schedule time"}
                >
                  <div className="w-40">
                    <TimePicker
                      value={adkar.morningTime}
                      onChange={(v) => patchAdkar({ morningTime: v })}
                      placeholder={isAr ? "اختر الوقت" : "Pick time"}
                    />
                  </div>
                </SettingRow>
              </div>
            </SectionCard>

            <SectionCard
              icon={<Send className="w-4 h-4" />}
              iconColor="#10b981"
              title={isAr ? "البث المباشر والإحصائيات" : "Live Dispatch & Overview"}
              description={
                isAr
                  ? "اختبار إرسال رسالة أذكار الصباح فوراً إلى القناة المحددة للتحقق من المظهر."
                  : "Send an instant test post of morning adkar to the selected channel."
              }
            >
              <div className="space-y-4 mt-2">
                <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/30 border border-border/50">
                  <div>
                    <span className="text-xs font-bold block" style={{ color: colors.text }}>
                      {isAr ? "الأذكار المأثورة المشمولة" : "Authenticated Dhikrs Included"}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {isAr
                        ? "10 أذكار نبوية موثقة من صحيح البخاري ومسلم وسنن أبي داود"
                        : "10 authentic invocations from Bukhari, Muslim, and Abu Dawood"}
                    </span>
                  </div>
                  <span className="text-sm font-black px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30">
                    10
                  </span>
                </div>

                <div className="flex items-center justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestAdkar("morning")}
                    disabled={testingType === "morning" || !adkar.morningChannelId}
                    className="gap-2 text-xs"
                  >
                    {testingType === "morning" ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5 text-amber-500" />
                    )}
                    <span>{isAr ? "إرسال أذكار الصباح تجريبياً الآن" : "Send Test Morning Post"}</span>
                  </Button>
                </div>
              </div>
            </SectionCard>
          </div>

          {/* 2-Column Responsive Grid for Prophetic Morning Adkar Cards */}
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {isAr ? "قائمة أذكار الصباح المأثورة" : "Prophetic Morning Invocations"}
              </span>
              <span className="text-xs text-muted-foreground">
                {isAr ? "انقر على العدّاد للتسبيح التفاعلي" : "Click counter to tally"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MORNING_ADKAR.map((d) => {
                const count = counters[d.id] || 0;
                const isCompleted = count >= d.repeat;

                return (
                  <div
                    key={d.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                      isCompleted
                        ? "bg-emerald-500/5 border-emerald-500/30"
                        : "bg-secondary/20 border-border/50 hover:border-border"
                    }`}
                  >
                    <div>
                      {/* Top Bar: Repeat badge, source, copy & counter */}
                      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-border/40 text-xs">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-md font-bold text-[11px]"
                            style={{
                              background:
                                d.repeat === 100
                                  ? "rgba(245, 158, 11, 0.15)"
                                  : d.repeat === 3
                                  ? "rgba(16, 185, 129, 0.15)"
                                  : "rgba(59, 130, 246, 0.15)",
                              color:
                                d.repeat === 100
                                  ? "#f59e0b"
                                  : d.repeat === 3
                                  ? "#10b981"
                                  : "#3b82f6",
                              border: `1px solid ${
                                d.repeat === 100
                                  ? "rgba(245, 158, 11, 0.3)"
                                  : d.repeat === 3
                                  ? "rgba(16, 185, 129, 0.3)"
                                  : "rgba(59, 130, 246, 0.3)"
                              }`,
                            }}
                          >
                            {d.repeat === 1
                              ? isAr
                                ? "مرة واحدة"
                                : "1 time"
                              : `${d.repeat} ${isAr ? "مرات" : "times"}`}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {d.source}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          {/* Copy Button */}
                          <button
                            type="button"
                            onClick={() => copyText(d.text)}
                            className="p-1 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                            title={isAr ? "نسخ" : "Copy"}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {/* Interactive Counter Button */}
                          <button
                            type="button"
                            onClick={() => incrementCounter(d.id, d.repeat)}
                            className={`px-2 py-0.5 rounded-[10px] text-xs font-bold transition-all flex items-center gap-1 ${
                              isCompleted
                                ? "bg-emerald-500 text-white"
                                : "bg-secondary text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>{isAr ? "تم" : "Done"}</span>
                              </>
                            ) : (
                              <span>
                                {count} / {d.repeat}
                              </span>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Dhikr Arabic Text */}
                      <p
                        className="text-right font-serif text-foreground text-sm sm:text-base leading-relaxed select-text"
                        dir="rtl"
                      >
                        {d.text}
                      </p>
                    </div>

                    {/* Virtue Footer */}
                    {d.virtue && (
                      <div className="mt-3 pt-2 border-t border-border/30 text-[11px] text-muted-foreground text-right" dir="rtl">
                        <span className="font-semibold text-amber-500">الفضل: </span>
                        {d.virtue}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: EVENING ADKAR (Direct Settings at Top + Clean Card Grid)      */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab === "evening" && (
        <div className="space-y-4">
          {/* Top 2-Column Settings Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard
              icon={<Moon className="w-4 h-4" />}
              iconColor="#6366f1"
              title={isAr ? "إعدادات نشر أذكار المساء" : "Evening Auto-Post Settings"}
              description={
                isAr
                  ? "تحديد القناة والتوقيت اليومي لإرسال أذكار المساء تلقائياً في ديسكورد."
                  : "Specify Discord channel and daily scheduled time for evening adkar."
              }
              actions={
                <Switch
                  checked={adkar.includeEvening}
                  onCheckedChange={(v) => patchAdkar({ includeEvening: v })}
                  className="data-[state=checked]:bg-emerald-500"
                />
              }
            >
              <div className="space-y-3 mt-2">
                <SettingRow
                  label={isAr ? "قناة أذكار المساء" : "Evening Channel"}
                  hint={isAr ? "الروم التي سيتم إرسال أذكار المساء إليها" : "Channel where evening adkar is posted"}
                >
                  <div className="w-52">
                    <CustomSelect
                      value={adkar.eveningChannelId}
                      onChange={(v) => patchAdkar({ eveningChannelId: v })}
                      placeholder={isAr ? "اختر قناة..." : "Select channel..."}
                      options={channelOptions}
                    />
                  </div>
                </SettingRow>

                <SettingRow
                  label={isAr ? "توقيت نشر المساء" : "Evening Time"}
                  hint={isAr ? "الموعد اليومي المفضل لنشر الأذكار" : "Daily schedule time"}
                >
                  <div className="w-40">
                    <TimePicker
                      value={adkar.eveningTime}
                      onChange={(v) => patchAdkar({ eveningTime: v })}
                      placeholder={isAr ? "اختر الوقت" : "Pick time"}
                    />
                  </div>
                </SettingRow>
              </div>
            </SectionCard>

            <SectionCard
              icon={<Send className="w-4 h-4" />}
              iconColor="#6366f1"
              title={isAr ? "البث المباشر والإحصائيات" : "Live Dispatch & Overview"}
              description={
                isAr
                  ? "اختبار إرسال رسالة أذكار المساء فوراً إلى القناة المحددة للتحقق من المظهر."
                  : "Send an instant test post of evening adkar to the selected channel."
              }
            >
              <div className="space-y-4 mt-2">
                <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/30 border border-border/50">
                  <div>
                    <span className="text-xs font-bold block" style={{ color: colors.text }}>
                      {isAr ? "الأذكار المأثورة المشمولة" : "Authenticated Dhikrs Included"}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {isAr
                        ? "10 أذكار نبوية معتمدة لحفظ وتحصين المسلم في المساء"
                        : "10 authentic invocations for evening protection and peace"}
                    </span>
                  </div>
                  <span className="text-sm font-black px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-400 border border-orange-500/30">
                    10
                  </span>
                </div>

                <div className="flex items-center justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestAdkar("evening")}
                    disabled={testingType === "evening" || !adkar.eveningChannelId}
                    className="gap-2 text-xs"
                  >
                    {testingType === "evening" ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5 text-orange-400" />
                    )}
                    <span>{isAr ? "إرسال أذكار المساء تجريبياً الآن" : "Send Test Evening Post"}</span>
                  </Button>
                </div>
              </div>
            </SectionCard>
          </div>

          {/* 2-Column Responsive Grid for Evening Adkar Cards */}
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {isAr ? "قائمة أذكار المساء المأثورة" : "Prophetic Evening Invocations"}
              </span>
              <span className="text-xs text-muted-foreground">
                {isAr ? "انقر على العدّاد للتسبيح التفاعلي" : "Click counter to tally"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {EVENING_ADKAR.map((d) => {
                const count = counters[d.id] || 0;
                const isCompleted = count >= d.repeat;

                return (
                  <div
                    key={d.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                      isCompleted
                        ? "bg-emerald-500/5 border-emerald-500/30"
                        : "bg-secondary/20 border-border/50 hover:border-border"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-border/40 text-xs">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-md font-bold text-[11px]"
                            style={{
                              background:
                                d.repeat === 100
                                  ? "rgba(99, 102, 241, 0.15)"
                                  : d.repeat === 3
                                  ? "rgba(16, 185, 129, 0.15)"
                                  : "rgba(59, 130, 246, 0.15)",
                              color:
                                d.repeat === 100
                                  ? "#818cf8"
                                  : d.repeat === 3
                                  ? "#10b981"
                                  : "#3b82f6",
                              border: `1px solid ${
                                d.repeat === 100
                                  ? "rgba(99, 102, 241, 0.3)"
                                  : d.repeat === 3
                                  ? "rgba(16, 185, 129, 0.3)"
                                  : "rgba(59, 130, 246, 0.3)"
                              }`,
                            }}
                          >
                            {d.repeat === 1
                              ? isAr
                                ? "مرة واحدة"
                                : "1 time"
                              : `${d.repeat} ${isAr ? "مرات" : "times"}`}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {d.source}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => copyText(d.text)}
                            className="p-1 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                            title={isAr ? "نسخ" : "Copy"}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => incrementCounter(d.id, d.repeat)}
                            className={`px-2 py-0.5 rounded-[10px] text-xs font-bold transition-all flex items-center gap-1 ${
                              isCompleted
                                ? "bg-emerald-500 text-white"
                                : "bg-secondary text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>{isAr ? "تم" : "Done"}</span>
                              </>
                            ) : (
                              <span>
                                {count} / {d.repeat}
                              </span>
                            )}
                          </button>
                        </div>
                      </div>

                      <p
                        className="text-right font-serif text-foreground text-sm sm:text-base leading-relaxed select-text"
                        dir="rtl"
                      >
                        {d.text}
                      </p>
                    </div>

                    {d.virtue && (
                      <div className="mt-3 pt-2 border-t border-border/30 text-[11px] text-muted-foreground text-right" dir="rtl">
                        <span className="font-semibold text-orange-400">الفضل: </span>
                        {d.virtue}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: TASBEEH & CUSTOM ADKAR                                       */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab === "tasbeeh" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Card 1: Interactive Electronic Masbaha */}
          <SectionCard
            icon={<Sparkles className="w-4 h-4" />}
            iconColor="#10b981"
            title={isAr ? "السبحة الإلكترونية التفاعلية" : "Interactive Masbaha"}
            description={
              isAr
                ? "تسبيح تفاعلي بالصيغ المأثورة مع حفظ وتتبع عدد المرات ونسبة الإنجاز."
                : "Interactive digital counter with famous invocations and goal tracking."
            }
          >
            <div className="space-y-4 mt-2">
              {/* Preset Selector */}
              <div className="flex flex-wrap gap-1.5">
                {TASBEEH_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedTasbeeh(p);
                      setTasbeehCount(0);
                    }}
                    className={`px-2.5 py-1 text-xs rounded-[10px] border transition-all ${
                      selectedTasbeeh.id === p.id
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400 font-bold"
                        : "bg-secondary/40 border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {p.ar}
                  </button>
                ))}
              </div>

              {/* Central Counter Display & Clicker Button */}
              <div className="p-6 rounded-2xl bg-secondary/20 border border-border/60 flex flex-col items-center text-center">
                <span className="text-xl sm:text-2xl font-black font-serif text-foreground mb-1">
                  {selectedTasbeeh.ar}
                </span>
                <span className="text-xs text-muted-foreground mb-6">
                  {isAr ? "الهدف:" : "Target:"} {selectedTasbeeh.target} {isAr ? "مرة" : "times"}
                </span>

                {/* Big Click Button */}
                <button
                  type="button"
                  onClick={() => setTasbeehCount((c) => c + 1)}
                  className="w-32 h-32 rounded-full border-4 border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 transition-all flex flex-col items-center justify-center cursor-pointer select-none"
                >
                  <span className="text-4xl font-black text-emerald-400 font-mono">
                    {tasbeehCount}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase font-bold mt-1">
                    {isAr ? "اضغط للتسبيح" : "Click"}
                  </span>
                </button>

                {/* Progress bar */}
                <div className="w-full max-w-xs mt-6">
                  <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          (tasbeehCount / selectedTasbeeh.target) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-muted-foreground mt-1.5 font-mono">
                    <span>
                      {Math.round((tasbeehCount / selectedTasbeeh.target) * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setTasbeehCount(0)}
                      className="text-xs text-muted-foreground hover:text-red-400 transition-all flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isAr ? "تصفير" : "Reset"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Card 2: Custom Guild Adkar */}
          <SectionCard
            icon={<Plus className="w-4 h-4" />}
            iconColor="#3b82f6"
            title={isAr ? "أذكار وأدعية مخصصة للسيرفر" : "Custom Guild Invocations"}
            description={
              isAr
                ? "إضافة أدعية وتسابيح مخصصة لنشرها في القنوات مع تحديد التكرار والتصنيف."
                : "Add custom prayers and invocations with category and repetition targets."
            }
            actions={
              <Button
                size="sm"
                onClick={() =>
                  patchAdkar({
                    customAdkar: [
                      ...adkar.customAdkar,
                      {
                        id: `adkar_${Date.now()}`,
                        text: "",
                        repeat: 1,
                        category: "protection",
                      },
                    ],
                  })
                }
                className="gap-1.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? "إضافة ذكر" : "Add Dhikr"}</span>
              </Button>
            }
          >
            <div className="space-y-3 mt-2">
              {adkar.customAdkar.length === 0 ? (
                <div className="text-center py-12 text-sm text-muted-foreground">
                  {isAr
                    ? "لا توجد أذكار مخصصة مضافة بعد. انقر على «إضافة ذكر» للبدء."
                    : "No custom invocations yet. Click 'Add Dhikr' to create one."}
                </div>
              ) : (
                adkar.customAdkar.map((a: CustomDhikr) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-xl border border-border/60 bg-secondary/30 space-y-2.5"
                  >
                    <textarea
                      value={a.text}
                      onChange={(e) =>
                        patchAdkar({
                          customAdkar: adkar.customAdkar.map((c) =>
                            c.id === a.id ? { ...c, text: e.target.value } : c
                          ),
                        })
                      }
                      placeholder={isAr ? "نص الذكر أو الدعاء..." : "Invocation text..."}
                      rows={2}
                      className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none border border-border/50 bg-secondary/60 text-foreground"
                      dir="rtl"
                    />

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <div className="w-40">
                          <CustomSelect
                            value={a.category}
                            onChange={(v) =>
                              patchAdkar({
                                customAdkar: adkar.customAdkar.map((c) =>
                                  c.id === a.id ? { ...c, category: v } : c
                                ),
                              })
                            }
                            options={CATEGORIES.map((c) => ({
                              value: c.id,
                              label: isAr ? c.ar : c.en,
                            }))}
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-muted-foreground">
                            {isAr ? "التكرار:" : "Repeat:"}
                          </span>
                          <input
                            type="number"
                            value={a.repeat}
                            onChange={(e) =>
                              patchAdkar({
                                customAdkar: adkar.customAdkar.map((c) =>
                                  c.id === a.id
                                    ? {
                                        ...c,
                                        repeat: Math.max(
                                          1,
                                          parseInt(e.target.value) || 1
                                        ),
                                      }
                                    : c
                                ),
                              })
                            }
                            min={1}
                            max={1000}
                            className="w-16 h-9 rounded-lg px-2 text-xs text-center outline-none border border-border/50 bg-secondary/60 text-foreground"
                            dir="ltr"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          patchAdkar({
                            customAdkar: adkar.customAdkar.filter(
                              (c) => c.id !== a.id
                            ),
                          })
                        }
                        className="p-2 rounded-[10px] text-rose-500 hover:bg-rose-500/10 transition-all"
                        title={isAr ? "حذف" : "Delete"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: DISCORD & STYLE (EmbedModeSelector + Behavior)                */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab === "discord" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SectionCard
            icon={<LayoutTemplate className="w-4 h-4" />}
            iconColor="#a855f7"
            title={isAr ? "شكل رسائل الأذكار في ديسكورد" : "Discord Message Style"}
            description={
              isAr
                ? "تحديد مظهر رسائل أذكار الصباح والمساء عند إرسالها تلقائياً في سيرفرك."
                : "Choose visual presentation mode for automated morning and evening posts."
            }
          >
            <div className="pt-2">
              <EmbedModeSelector
                mode={(adkar.embedStyle as any) || "classic"}
                onChange={(m) => patchAdkar({ embedStyle: m })}
                isAr={isAr}
                supported={["classic"]}
              />
            </div>
          </SectionCard>

          <SectionCard
            icon={<Clock className="w-4 h-4" />}
            iconColor="#10b981"
            title={isAr ? "ملخص النشر التلقائي المجدول" : "Automation Summary"}
            description={
              isAr
                ? "حالة ومواعيد النشر التلقائي المعتمدة في سيرفرك."
                : "Active schedules and channel configurations for daily automated posts."
            }
          >
            <div className="space-y-3 mt-2">
              <div className="p-3 rounded-xl bg-secondary/30 border border-border/50 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold block" style={{ color: colors.text }}>
                    {isAr ? "أذكار الصباح" : "Morning Adkar"}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {adkar.includeMorning
                      ? `${isAr ? "مفعل الساعة" : "Active at"} ${adkar.morningTime}`
                      : isAr
                      ? "غير مفعل"
                      : "Disabled"}
                  </span>
                </div>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    background:
                      adkar.autoPostEnabled && adkar.includeMorning
                        ? "#10b981"
                        : colors.sub,
                  }}
                />
              </div>

              <div className="p-3 rounded-xl bg-secondary/30 border border-border/50 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold block" style={{ color: colors.text }}>
                    {isAr ? "أذكار المساء" : "Evening Adkar"}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {adkar.includeEvening
                      ? `${isAr ? "مفعل الساعة" : "Active at"} ${adkar.eveningTime}`
                      : isAr
                      ? "غير مفعل"
                      : "Disabled"}
                  </span>
                </div>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    background:
                      adkar.autoPostEnabled && adkar.includeEvening
                        ? "#10b981"
                        : colors.sub,
                  }}
                />
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={save}
        onReset={handleReset}
      />
    </PageShell>
  );
}
