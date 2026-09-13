import { useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, SectionCard, SubTabs, SaveBar } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2 } from "lucide-react";

const DEFAULT_MORNING = [
  "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ",
  "اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ",
  "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ",
  "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)",
  "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ (10 مرات)",
  "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ (3 مرات)",
  "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا (3 مرات)",
  "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ (7 مرات)",
];

const DEFAULT_EVENING = [
  "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ",
  "اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ",
  "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ (3 مرات)",
  "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ",
  "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)",
  "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ (10 مرات)",
];

const CATEGORIES = [
  { id: "protection", ar: "الحماية والتحصين" },
  { id: "gratitude", ar: "الشكر والامتنان" },
  { id: "forgiveness", ar: "الاستغفار والتوبة" },
  { id: "praise", ar: "التسبيح والتهليل" },
];

interface CustomAdkar { id: string; text: string; repeat: number; category: string; }

export default function AdkarPage() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr, t } = useTranslation();
  const [tab, setTab] = useState("morning");
  const [dirty, setDirty] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [morningChannel, setMorningChannel] = useState("");
  const [eveningChannel, setEveningChannel] = useState("");
  const [morningTime, setMorningTime] = useState("05:00");
  const [eveningTime, setEveningTime] = useState("17:00");
  const [dmReminders, setDmReminders] = useState(false);
  const [custom, setCustom] = useState<CustomAdkar[]>([]);
  const [tasbihCount, setTasbihCount] = useState(0);
  const [tasbihTarget, setTasbihTarget] = useState(33);

  const touch = () => setDirty(true);

  const addCustom = () => {
    setCustom((c) => [...c, { id: `adkar_${Date.now()}`, text: "", repeat: 1, category: "protection" }]);
    touch();
  };

  const updateCustom = (id: string, field: string, value: string | number) => {
    setCustom((c) => c.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
    touch();
  };

  const deleteCustom = (id: string) => {
    setCustom((c) => c.filter((a) => a.id !== id));
    touch();
  };

  const adkarList = tab === "morning" ? DEFAULT_MORNING : tab === "evening" ? DEFAULT_EVENING : [];
  const tabs = [
    { key: "morning", label: isAr ? "أذكار الصباح" : "Morning" },
    { key: "evening", label: isAr ? "أذكار المساء" : "Evening" },
    { key: "custom", label: isAr ? "أذكار مخصصة" : "Custom" },
    { key: "settings", label: isAr ? "إعدادات" : "Settings" },
  ];

  return (
    <PageShell>
      <PageHeader
        title={isAr ? "الأذكار" : "Adkar"}
        description={isAr ? "أذكار الصباح والمساء، النشر التلقائي، السبحة الرقمية، والأذكار المخصصة." : "Morning/evening Adkar, auto-post, digital Tasbih, custom Adkar."}
      />

      <SubTabs tabs={tabs} active={tab} onChange={setTab} />

      {/* Adkar list */}
      {(tab === "morning" || tab === "evening") && (
        <SectionCard>
          <div className="space-y-3 mt-2">
            {adkarList.map((dhikr, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: colors.hoverBg || "var(--ap-active-bg)", border: `1px solid ${colors.border}` }}>
                <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid rgba(16,185,129,0.3)" }}>
                  {i + 1}
                </span>
                <p className="text-sm leading-relaxed flex-1" style={{ color: colors.text }}>{dhikr}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Custom Adkar */}
      {tab === "custom" && (
        <SectionCard title={isAr ? "أذكار مخصصة" : "Custom Adkar"}>
          <div className="mt-3 space-y-3">
            <button onClick={addCustom} className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold text-brand-foreground bg-brand hover:brightness-110 transition-all">
              <Plus size={14} /> {isAr ? "إضافة ذكر" : "Add Adkar"}
            </button>
            {custom.map((a) => (
              <div key={a.id} className="p-3 rounded-xl space-y-2" style={{ background: colors.hoverBg || "var(--ap-active-bg)", border: `1px solid ${colors.border}` }}>
                <textarea
                  value={a.text}
                  onChange={(e) => updateCustom(a.id, "text", e.target.value)}
                  placeholder={isAr ? "نص الذكر..." : "Adkar text..."}
                  rows={2}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none border bg-secondary text-foreground"
                  style={{ borderColor: colors.border, background: colors.card, color: colors.text }}
                />
                <div className="flex items-center gap-2">
                  <select
                    value={a.category}
                    onChange={(e) => updateCustom(a.id, "category", e.target.value)}
                    className="flex-1 h-9 rounded-lg px-2 text-xs outline-none cursor-pointer border bg-secondary text-foreground"
                    style={{ borderColor: colors.border, background: colors.card, color: colors.text }}
                  >
                    {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.ar}</option>)}
                  </select>
                  <input
                    type="number"
                    value={a.repeat}
                    onChange={(e) => updateCustom(a.id, "repeat", parseInt(e.target.value) || 1)}
                    min={1}
                    className="w-16 h-9 rounded-lg px-2 text-xs text-center outline-none border bg-secondary text-foreground"
                    style={{ borderColor: colors.border, background: colors.card, color: colors.text }}
                  />
                  <button onClick={() => deleteCustom(a.id)} className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-all">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {custom.length === 0 && (
              <div className="text-center py-8 text-sm" style={{ color: colors.sub }}>
                {isAr ? "ما فيه أذكار مخصصة بعد." : "No custom Adkar yet."}
              </div>
            )}
          </div>
        </SectionCard>
      )}

      {/* Settings */}
      {tab === "settings" && (
        <SectionCard title={isAr ? "إعدادات النشر التلقائي" : "Auto-Post Settings"}>
          <div className="mt-3 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "تفعيل النشر التلقائي" : "Enable auto-post"}</span>
              <Switch checked={enabled} onChange={(v) => { setEnabled(v); touch(); }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "قناة أذكار الصباح" : "Morning channel"}</label>
                <input type="text" value={morningChannel} onChange={(e) => { setMorningChannel(e.target.value); touch(); }} placeholder="#أذكار-الصباح" className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text }} />
              </div>
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "قناة أذكار المساء" : "Evening channel"}</label>
                <input type="text" value={eveningChannel} onChange={(e) => { setEveningChannel(e.target.value); touch(); }} placeholder="#أذكار-المساء" className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text }} />
              </div>
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "وقت الصباح" : "Morning time"}</label>
                <input type="time" value={morningTime} onChange={(e) => { setMorningTime(e.target.value); touch(); }} className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text, colorScheme: "light dark" }} />
              </div>
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "وقت المساء" : "Evening time"}</label>
                <input type="time" value={eveningTime} onChange={(e) => { setEveningTime(e.target.value); touch(); }} className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border, background: colors.hoverBg || "var(--ap-active-bg)", color: colors.text, colorScheme: "light dark" }} />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "تذكير خاص (DM)" : "DM reminders"}</span>
              <Switch checked={dmReminders} onChange={(v) => { setDmReminders(v); touch(); }} />
            </div>
          </div>
        </SectionCard>
      )}

      {/* Digital Tasbih */}
      <SectionCard title={isAr ? "السبحة الرقمية" : "Digital Tasbih"}>
        <div className="mt-4 text-center">
          <div className="text-5xl font-bold mb-2" style={{ color: "#10b981" }}>{tasbihCount}</div>
          <div className="text-sm mb-4" style={{ color: colors.sub }}>
            {isAr ? `الهدف: ${tasbihTarget} · الجولات: ${Math.floor(tasbihCount / tasbihTarget)}` : `Target: ${tasbihTarget} · Rounds: ${Math.floor(tasbihCount / tasbihTarget)}`}
          </div>
          <div className="flex items-center justify-center gap-3">
            <button onClick={() => setTasbihCount((c) => c + 1)} className="w-16 h-16 rounded-full bg-emerald-500 text-white text-xl font-bold hover:brightness-110 active:scale-95 transition-all">+</button>
            <button onClick={() => setTasbihCount(0)} className="px-3 py-2 h-10 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground border border-card-border hover:bg-secondary/80 transition-all">{isAr ? "تصفير" : "Reset"}</button>
            <select value={tasbihTarget} onChange={(e) => setTasbihTarget(parseInt(e.target.value))} className="h-10 rounded-xl px-3 text-xs outline-none cursor-pointer border bg-secondary text-foreground" style={{ borderColor: colors.border }}>
              <option value={33}>33</option>
              <option value={99}>99</option>
              <option value={100}>100</option>
              <option value={1000}>1000</option>
            </select>
          </div>
        </div>
      </SectionCard>

      <SaveBar dirty={dirty} onSave={() => setDirty(false)} onReset={() => setDirty(false)} />
    </PageShell>
  );
}
