import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, SectionCard, SubTabs, SaveBar } from "@/components/dashboard";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useGuildData } from "@/hooks/useGuildData";
import type { CustomDhikr, IslamicConfig } from "@shared/config/islamic-defaults";

const CATEGORIES = [
  { id: "protection", ar: "الحماية والتحصين", en: "Protection" },
  { id: "gratitude", ar: "الشكر والامتنان", en: "Gratitude" },
  { id: "forgiveness", ar: "الاستغفار والتوبة", en: "Forgiveness" },
  { id: "praise", ar: "التسبيح والتهليل", en: "Praise" },
];

export default function AdkarPage() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { isAr } = useTranslation();
  const { channels } = useGuildData(guildId);
  const [tab, setTab] = useState("morning");
  const [cfg, setCfg] = useState<IslamicConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!guildId) return;
    api.get(`/islamic/${guildId}`)
      .then((res) => setCfg(res.data))
      .catch(() => {});
  }, [guildId]);

  const channelOptions: SelectOption[] = channels
    .filter((c) => c.type === 0 || c.type === "GUILD_TEXT" || c.type === "text")
    .map((c) => ({ value: c.id, label: `#${c.name}` }));

  if (!cfg) {
    return (
      <PageShell loading>
        <PageHeader title={isAr ? "الأذكار" : "Adkar"} description="" />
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
      setDirty(false);
    } catch {} finally { setSaving(false); }
  };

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
        description={isAr ? "أذكار الصباح والمساء، النشر التلقائي، والأذكار المخصصة." : "Morning/evening Adkar, auto-post, and custom Adkar."}
      />

      <SubTabs tabs={tabs} active={tab} onChange={setTab} />

      {/* Auto-post status — visible from every tab so the state stays honest */}
      <SectionCard>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold" style={{ color: colors.text }}>
            {isAr ? "تفعيل النشر التلقائي" : "Enable auto-post"}
          </span>
          <Switch checked={adkar.autoPostEnabled} onCheckedChange={(v) => patchAdkar({ autoPostEnabled: v })} />
        </div>
      </SectionCard>

      {(tab === "morning" || tab === "evening") && (
        <SectionCard title={isAr ? (tab === "morning" ? "أذكار الصباح (تُنشر تلقائياً)" : "أذكار المساء (تُنشر تلقائياً)") : (tab === "morning" ? "Morning Adkar (auto-posted)" : "Evening Adkar (auto-posted)")}>
          <div className="space-y-3 mt-2">
            {(tab === "morning"
              ? ["أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ", "اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ", "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)", "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ (10 مرات)", "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا (3 مرات)"]
              : ["أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ", "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ (3 مرات)", "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ", "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)"]
            ).map((dhikr, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "var(--ap-active-bg)", border: `1px solid ${colors.border}` }}>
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
            <button
              onClick={() => patchAdkar({ customAdkar: [...adkar.customAdkar, { id: `adkar_${Date.now()}`, text: "", repeat: 1, category: "protection" }] })}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold text-brand-foreground bg-brand hover:brightness-110 transition-all"
            >
              <Plus size={14} /> {isAr ? "إضافة ذكر" : "Add Adkar"}
            </button>
            {adkar.customAdkar.map((a: CustomDhikr) => (
              <div key={a.id} className="p-3 rounded-xl space-y-2" style={{ background: "var(--ap-active-bg)", border: `1px solid ${colors.border}` }}>
                <textarea
                  value={a.text}
                  onChange={(e) => patchAdkar({ customAdkar: adkar.customAdkar.map((c) => (c.id === a.id ? { ...c, text: e.target.value } : c)) })}
                  placeholder={isAr ? "نص الذكر..." : "Adkar text..."}
                  rows={2}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none border bg-secondary text-foreground"
                  style={{ borderColor: colors.border, background: colors.card, color: colors.text }}
                />
                <div className="flex items-center gap-2">
                  <CustomSelect
                    value={a.category}
                    onChange={(v) => patchAdkar({ customAdkar: adkar.customAdkar.map((c) => (c.id === a.id ? { ...c, category: v } : c)) })}
                    options={CATEGORIES.map((c) => ({ value: c.id, label: isAr ? c.ar : c.en }))}
                  />
                  <input
                    type="number"
                    value={a.repeat}
                    onChange={(e) => patchAdkar({ customAdkar: adkar.customAdkar.map((c) => (c.id === a.id ? { ...c, repeat: Math.max(1, parseInt(e.target.value) || 1) } : c)) })}
                    min={1}
                    className="w-16 h-9 rounded-lg px-2 text-xs text-center outline-none border bg-secondary text-foreground"
                    style={{ borderColor: colors.border, background: colors.card, color: colors.text }}
                  />
                  <button
                    onClick={() => patchAdkar({ customAdkar: adkar.customAdkar.filter((c) => c.id !== a.id) })}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {adkar.customAdkar.length === 0 && (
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "قناة أذكار الصباح" : "Morning channel"}</label>
                <CustomSelect
                  value={adkar.morningChannelId}
                  onChange={(v) => patchAdkar({ morningChannelId: v })}
                  placeholder={isAr ? "اختر قناة..." : "Select a channel..."}
                  options={channelOptions}
                />
              </div>
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "قناة أذكار المساء" : "Evening channel"}</label>
                <CustomSelect
                  value={adkar.eveningChannelId}
                  onChange={(v) => patchAdkar({ eveningChannelId: v })}
                  placeholder={isAr ? "اختر قناة..." : "Select a channel..."}
                  options={channelOptions}
                />
              </div>
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "وقت الصباح" : "Morning time"}</label>
                <input type="time" value={adkar.morningTime} onChange={(e) => patchAdkar({ morningTime: e.target.value })} className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border, background: "var(--ap-active-bg)", color: colors.text, colorScheme: "light dark" }} />
              </div>
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: colors.sub }}>{isAr ? "وقت المساء" : "Evening time"}</label>
                <input type="time" value={adkar.eveningTime} onChange={(e) => patchAdkar({ eveningTime: e.target.value })} className="w-full h-10 rounded-xl px-3.5 text-sm outline-none border bg-secondary text-foreground" style={{ borderColor: colors.border, background: "var(--ap-active-bg)", color: colors.text, colorScheme: "light dark" }} />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "نشر أذكار الصباح" : "Post morning Adkar"}</span>
              <Switch checked={adkar.includeMorning} onCheckedChange={(v) => patchAdkar({ includeMorning: v })} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "نشر أذكار المساء" : "Post evening Adkar"}</span>
              <Switch checked={adkar.includeEvening} onCheckedChange={(v) => patchAdkar({ includeEvening: v })} />
            </div>
          </div>
        </SectionCard>
      )}

      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setDirty(false)} />
    </PageShell>
  );
}
