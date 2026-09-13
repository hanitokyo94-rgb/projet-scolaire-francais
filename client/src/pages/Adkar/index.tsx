import { useState, useEffect } from "react";
import { useLocation } from "wouter";

interface AdkarConfig {
  enabled: boolean;
  morningChannel: string;
  eveningChannel: string;
  morningTime: string;
  eveningTime: string;
  dmReminders: boolean;
  customAdkar: { id: string; text: string; repeat: number; category: string }[];
}

const DEFAULT_MORNING = [
  "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ",
  "اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ",
  "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ",
  "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)",
  "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ (10 مرات)",
  "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ (3 مرات)",
  "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا (3 مرات)",
  "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ (7 مرات)",
];

const DEFAULT_EVENING = [
  "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ",
  "اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ",
  "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ (3 مرات)",
  "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ",
  "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)",
  "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ (10 مرات)",
];

const CATEGORIES = [
  { id: "protection", ar: "الحماية والتحصين" },
  { id: "gratitude", ar: "الشكر والامتنان" },
  { id: "forgiveness", ar: "الاستغفار والتوبة" },
  { id: "praise", ar: "التسبيح والتهليل" },
];

export default function AdkarPage() {
  const [location] = useLocation();
  const guildId = location.split("/")[2];
  const [cfg, setCfg] = useState<AdkarConfig>({
    enabled: false,
    morningChannel: "",
    eveningChannel: "",
    morningTime: "05:00",
    eveningTime: "17:00",
    dmReminders: false,
    customAdkar: [],
  });
  const [tab, setTab] = useState<"morning" | "evening" | "custom" | "settings">("morning");
  const [dirty, setDirty] = useState(false);
  const [tasbihCount, setTasbihCount] = useState(0);
  const [tasbihTarget, setTasbihTarget] = useState(33);

  const update = <K extends keyof AdkarConfig>(key: K, value: AdkarConfig[K]) => {
    setCfg((c) => ({ ...c, [key]: value }));
    setDirty(true);
  };

  const addCustomAdkar = () => {
    update("customAdkar", [
      ...cfg.customAdkar,
      { id: `adkar_${Date.now()}`, text: "", repeat: 1, category: "protection" },
    ]);
  };

  const updateCustom = (id: string, field: string, value: string | number) => {
    update("customAdkar", cfg.customAdkar.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  };

  const deleteCustom = (id: string) => {
    update("customAdkar", cfg.customAdkar.filter((a) => a.id !== id));
  };

  const adkarList = tab === "morning" ? DEFAULT_MORNING : tab === "evening" ? DEFAULT_EVENING : [];

  return (
    <div className="p-4 sm:p-6 space-y-6" dir="rtl" style={{ background: "var(--ap-bg)", color: "var(--ap-text)", minHeight: "100vh" }}>
      <div>
        <h2 className="text-2xl font-bold text-[var(--ap-text)]">📿 الأذكار</h2>
        <p className="text-sm text-[var(--ap-muted)] mt-1">أذكار الصباح والمساء، النشر التلقائي، السبحة الرقمية، والأذكار المخصصة.</p>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)] p-1 gap-1">
        {[
          { id: "morning", label: "أذكار الصباح" },
          { id: "evening", label: "أذكار المساء" },
          { id: "custom", label: "أذكار مخصصة" },
          { id: "settings", label: "إعدادات" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${tab === t.id ? "bg-[var(--ap-surface)] text-[var(--ap-text)] shadow-sm" : "text-[var(--ap-muted)] hover:text-[var(--ap-text)]"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Adkar list (morning/evening) */}
      {(tab === "morning" || tab === "evening") && (
        <div className="space-y-3">
          {adkarList.map((dhikr, i) => (
            <div key={i} className="rounded-xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-4">
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 flex items-center justify-center text-xs font-bold shrink-0">
                  {i + 1}
                </span>
                <p className="text-sm leading-relaxed text-[var(--ap-text)] flex-1">{dhikr}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Custom Adkar */}
      {tab === "custom" && (
        <div className="space-y-3">
          <button onClick={addCustomAdkar} className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all">
            + إضافة ذكر مخصص
          </button>
          {cfg.customAdkar.map((a) => (
            <div key={a.id} className="rounded-xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-4 space-y-2">
              <textarea
                value={a.text}
                onChange={(e) => updateCustom(a.id, "text", e.target.value)}
                placeholder="نص الذكر..."
                rows={2}
                className="w-full rounded-lg px-3 py-2 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none resize-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={a.category}
                  onChange={(e) => updateCustom(a.id, "category", e.target.value)}
                  className="flex-1 min-h-[36px] rounded-lg px-2 py-1.5 text-xs bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] cursor-pointer"
                >
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.ar}</option>)}
                </select>
                <input
                  type="number"
                  value={a.repeat}
                  onChange={(e) => updateCustom(a.id, "repeat", parseInt(e.target.value) || 1)}
                  min={1}
                  className="w-20 min-h-[36px] rounded-lg px-2 py-1.5 text-xs bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] text-center"
                />
                <span className="text-xs text-[var(--ap-muted)]">مرة</span>
                <button onClick={() => deleteCustom(a.id)} className="px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold text-rose-500 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20">
                  حذف
                </button>
              </div>
            </div>
          ))}
          {cfg.customAdkar.length === 0 && (
            <div className="rounded-xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-8 text-center text-sm text-[var(--ap-muted)]">
              ما فيه أذكار مخصصة بعد — أضف أول ذكر.
            </div>
          )}
        </div>
      )}

      {/* Settings */}
      {tab === "settings" && (
        <div className="rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">تفعيل النشر التلقائي</span>
            <button onClick={() => update("enabled", !cfg.enabled)} className={`relative w-11 h-6 rounded-full transition-all ${cfg.enabled ? "bg-emerald-500" : "bg-[var(--ap-active-border)]"}`}>
              <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${cfg.enabled ? "start-[22px]" : "start-0.5"}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">قناة أذكار الصباح</label>
              <input type="text" value={cfg.morningChannel} onChange={(e) => update("morningChannel", e.target.value)} placeholder="#أذكار-الصباح" className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">قناة أذكار المساء</label>
              <input type="text" value={cfg.eveningChannel} onChange={(e) => update("eveningChannel", e.target.value)} placeholder="#أذكار-المساء" className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">وقت نشر الصباح</label>
              <input type="time" value={cfg.morningTime} onChange={(e) => update("morningTime", e.target.value)} className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none" style={{ colorScheme: "light dark" }} />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5 block">وقت نشر المساء</label>
              <input type="time" value={cfg.eveningTime} onChange={(e) => update("eveningTime", e.target.value)} className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none" style={{ colorScheme: "light dark" }} />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
            <input type="checkbox" checked={cfg.dmReminders} onChange={(e) => update("dmReminders", e.target.checked)} className="accent-emerald-500 w-4 h-4" />
            تذكير خاص (DM) بالأذكار لكل عضو
          </label>
        </div>
      )}

      {/* Digital Tasbih */}
      <div className="rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)] p-5 text-center">
        <h3 className="text-lg font-bold mb-4">📿 السبحة الرقمية</h3>
        <div className="text-6xl font-bold text-emerald-500 mb-2">{tasbihCount}</div>
        <div className="text-sm text-[var(--ap-muted)] mb-4">
          الهدف: {tasbihTarget} · الجولات: {Math.floor(tasbihCount / tasbihTarget)}
        </div>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setTasbihCount((c) => c + 1)}
            className="w-20 h-20 rounded-full bg-emerald-500 text-white text-2xl font-bold hover:brightness-110 active:scale-95 transition-all"
          >
            +1
          </button>
          <button
            onClick={() => setTasbihCount(0)}
            className="px-4 py-3 rounded-xl text-xs font-bold bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border border-[var(--ap-border)] hover:bg-[var(--ap-surface-hover)]"
          >
            تصفير
          </button>
          <select
            value={tasbihTarget}
            onChange={(e) => setTasbihTarget(parseInt(e.target.value))}
            className="min-h-[44px] rounded-xl px-3 py-2 text-xs bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] cursor-pointer"
          >
            <option value={33}>33 (تسبيح)</option>
            <option value={99}>99 (استغفار)</option>
            <option value={100}>100</option>
            <option value={1000}>1000</option>
          </select>
        </div>
      </div>

      {dirty && (
        <div className="sticky bottom-0 flex items-center gap-2 p-3 rounded-2xl border border-[var(--ap-border)] bg-[var(--ap-card)]">
          <button onClick={() => setDirty(false)} className="flex-1 py-3 rounded-xl text-sm font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90">
            حفظ الإعدادات
          </button>
          <button onClick={() => setDirty(false)} className="px-4 py-3 rounded-xl text-sm font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border border-[var(--ap-border)]">
            تراجع
          </button>
        </div>
      )}
    </div>
  );
}
