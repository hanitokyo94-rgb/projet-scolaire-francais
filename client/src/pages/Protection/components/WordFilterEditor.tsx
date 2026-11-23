import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, Search, Check, ShieldAlert, AlertTriangle, ShieldCheck, Sparkles, Filter } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { Badge } from "@/components/ui/badge";
import type { AppColors } from "@/lib/use-app-theme";
import {
  SENSITIVITY_LEVELS,
  DEFAULT_WORD_FILTER_LISTS,
  type SensitivityLevel,
  type WordSeverity,
} from "../../../../../shared/config/word-filter-defaults";
import type { AntiSwearConfig } from "../constants";

interface WordFilterEditorProps {
  settings: Partial<AntiSwearConfig>;
  onUpdate: (path: string, value: any) => void;
  colors: AppColors;
  isDark: boolean;
}

type TabType = "mild" | "profanity" | "slur" | "whitelist" | "defaults";

export function WordFilterEditor({
  settings,
  onUpdate,
  colors,
  isDark,
}: WordFilterEditorProps) {
  const [activeTab, setActiveTab] = useState<TabType>("profanity");
  const [inputWord, setInputWord] = useState("");
  const [defaultSearch, setDefaultSearch] = useState("");

  const sensitivity = (settings.sensitivity || "medium") as SensitivityLevel;
  const logMild = settings.logMild !== false;

  const mildWords = settings.mildWords || [];
  const profanityWords = settings.profanityWords || [];
  const slurWords = settings.slurWords || [];
  const whitelistWords = settings.whitelistWords || [];
  const disabledDefaultWords = settings.disabledDefaultWords || [];

  const handleAddWord = (tab: "mild" | "profanity" | "slur" | "whitelist") => {
    const raw = inputWord.trim();
    if (!raw) return;

    const newWords = raw
      .split(/[,،]+/)
      .map((w) => w.trim())
      .filter(Boolean);

    let currentList: string[] = [];
    let field = "";

    if (tab === "mild") {
      currentList = [...mildWords];
      field = "antiSwear.mildWords";
    } else if (tab === "profanity") {
      currentList = [...profanityWords];
      field = "antiSwear.profanityWords";
    } else if (tab === "slur") {
      currentList = [...slurWords];
      field = "antiSwear.slurWords";
    } else if (tab === "whitelist") {
      currentList = [...whitelistWords];
      field = "antiSwear.whitelistWords";
    }

    const set = new Set(currentList);
    for (const w of newWords) set.add(w);
    onUpdate(field, Array.from(set));
    setInputWord("");
  };

  const handleRemoveWord = (tab: "mild" | "profanity" | "slur" | "whitelist", word: string) => {
    if (tab === "mild") {
      onUpdate(
        "antiSwear.mildWords",
        mildWords.filter((w) => w !== word)
      );
    } else if (tab === "profanity") {
      onUpdate(
        "antiSwear.profanityWords",
        profanityWords.filter((w) => w !== word)
      );
    } else if (tab === "slur") {
      onUpdate(
        "antiSwear.slurWords",
        slurWords.filter((w) => w !== word)
      );
    } else if (tab === "whitelist") {
      onUpdate(
        "antiSwear.whitelistWords",
        whitelistWords.filter((w) => w !== word)
      );
    }
  };

  const toggleDefaultWord = (word: string) => {
    const isCurrentlyDisabled = disabledDefaultWords.includes(word);
    let next: string[];
    if (isCurrentlyDisabled) {
      next = disabledDefaultWords.filter((w) => w !== word);
    } else {
      next = [...disabledDefaultWords, word];
    }
    onUpdate("antiSwear.disabledDefaultWords", next);
  };

  const filteredDefaultWords = useMemo(() => {
    const query = defaultSearch.trim().toLowerCase();
    const all = [
      ...DEFAULT_WORD_FILTER_LISTS.mild.map((w) => ({ word: w, tier: "mild" as WordSeverity })),
      ...DEFAULT_WORD_FILTER_LISTS.profanity.map((w) => ({ word: w, tier: "profanity" as WordSeverity })),
      ...DEFAULT_WORD_FILTER_LISTS.slur.map((w) => ({ word: w, tier: "slur" as WordSeverity })),
    ];
    if (!query) return all;
    return all.filter((item) => item.word.toLowerCase().includes(query));
  }, [defaultSearch]);

  const tabsConfig = [
    {
      id: "mild" as TabType,
      label: "ألفاظ خفيفة (Mild)",
      count: mildWords.length,
      color: "#eab308",
      desc: "ألفاظ خفيفة، معاتبة أو مزاح ثقيل (مثل: وقح، حمار، غبي). في الحساسية المتوسطة تُسجل في السجل بدون عقوبة.",
    },
    {
      id: "profanity" as TabType,
      label: "سب صريح (Profanity)",
      count: profanityWords.length,
      color: "#f97316",
      desc: "الشتائم الصريحة والإهانة المباشرة الموجهة لأعضاء السيرفر.",
    },
    {
      id: "slur" as TabType,
      label: "شتائم ثقيلة (Slur)",
      count: slurWords.length,
      color: "#ef4444",
      desc: "الشتائم البذيئة، الألفاظ الجنسية الفاحشة، والتجديف والعنصرية. يتم معاقبتها في كل مستويات الحساسية.",
    },
    {
      id: "whitelist" as TabType,
      label: "مستثناة (Whitelist)",
      count: whitelistWords.length,
      color: "#10b981",
      desc: "كلمات ومصطلحات مسموح بها رسمياً ولن يعتبرها البوت مخالفة أبداً.",
    },
    {
      id: "defaults" as TabType,
      label: "القائمة الافتراضية",
      count: 0,
      color: "#6366f1",
      desc: "الكلمات التلقائية المدمجة في البوت. يمكنك تعطيل أو استثناء أي كلمة منها.",
    },
  ];

  return (
    <div className="col-span-2 space-y-5 pt-2">
      {/* ── 1. Sensitivity Level Selector ── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold" style={{ color: colors.text }}>
            مستوى حساسية الفلتر (Sensitivity Level)
          </label>
          <span className="text-[11px]" style={{ color: colors.sub }}>
            يتحكم في دقة وتصنيف المخالفات وتجنب العقوبات الخاطئة
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {SENSITIVITY_LEVELS.map((level) => {
            const isSelected = sensitivity === level.id;
            return (
              <button
                key={level.id}
                type="button"
                onClick={() => onUpdate("antiSwear.sensitivity", level.id)}
                className={`relative p-3.5 rounded-[10px] text-right transition-all flex flex-col justify-between cursor-pointer border ${
                  isSelected
                    ? "ring-2 ring-offset-1"
                    : "opacity-80 hover:opacity-100"
                }`}
                style={{
                  background: isSelected
                    ? isDark
                      ? "rgba(255,255,255,0.06)"
                      : "#ffffff"
                    : isDark
                      ? "rgba(255,255,255,0.02)"
                      : "rgba(0,0,0,0.02)",
                  borderColor: isSelected ? level.color : colors.border,
                  boxShadow: isSelected ? `0 0 15px -3px ${level.color}33` : "none",
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className="text-xs font-bold px-2 py-0.5 rounded-full"
                      style={{
                        background: `${level.color}1a`,
                        color: level.color,
                      }}
                    >
                      {level.badge}
                    </span>
                    {isSelected && (
                      <span
                        className="w-4 h-4 rounded-full flex items-center justify-center text-white"
                        style={{ background: level.color }}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <h5 className="text-xs font-bold" style={{ color: colors.text }}>
                    {level.title}
                  </h5>
                  <p className="text-[11px] leading-relaxed" style={{ color: colors.sub }}>
                    {level.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 2. Log Mild Option ── */}
      <div
        className="flex items-center justify-between p-3.5 rounded-xl border"
        style={{
          background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
          borderColor: colors.border,
        }}
      >
        <div className="space-y-0.5 text-right pr-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium" style={{ color: colors.text }}>
              تسجيل الألفاظ الخفيفة (Mild) في سجل الحماية بدون عقاب
            </span>
            <Badge variant="outline" className="text-[10px] py-0 border-amber-500/30 text-amber-500">
              خاص بالحساسية المتوسطة
            </Badge>
          </div>
          <p className="text-[11px]" style={{ color: colors.sub }}>
            عند تفعيله، يتم رصد الكلمات الخفيفة مثل (حمار، غبي) وإرسالها لسجل الحماية ليكون المشرف على علم، دون حذف الرسالة أو معاقبة العضو.
          </p>
        </div>
        <Switch
          checked={logMild}
          onCheckedChange={(v) => onUpdate("antiSwear.logMild", v)}
          className="data-[state=checked]:bg-amber-500"
        />
      </div>

      {/* ── 3. Tabs Navigation ── */}
      <div className="space-y-3">
        <div
          className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto border"
          style={{
            background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
            borderColor: colors.border,
          }}
        >
          {tabsConfig.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium transition-all whitespace-nowrap ${
                  isActive ? "" : "opacity-70 hover:opacity-100"
                }`}
                style={{
                  background: isActive
                    ? isDark
                      ? colors.card
                      : "#ffffff"
                    : "transparent",
                  color: isActive ? colors.text : colors.sub,
                  border: isActive ? `1px solid ${colors.border}` : "1px solid transparent",
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: t.color }}
                />
                <span>{t.label}</span>
                {t.id !== "defaults" && (
                  <span
                    className="text-[10px] px-1.5 py-0.2 rounded-full"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                    }}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Description */}
        <p className="text-[11px] px-1" style={{ color: colors.sub }}>
          {tabsConfig.find((t) => t.id === activeTab)?.desc}
        </p>

        {/* ── Tab Content: Word Lists ── */}
        {activeTab !== "defaults" ? (
          <div className="space-y-3">
            {/* Add Word Input */}
            <div className="flex items-center gap-2">
              <Input
                placeholder="اكتب كلمة أو كلمات مفصولة بفاصلة واضغط إضافة..."
                value={inputWord}
                onChange={(e) => setInputWord(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddWord(activeTab);
                  }
                }}
                className="h-9 text-right text-xs rounded-xl"
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />
              <Button
                type="button"
                size="sm"
                onClick={() => handleAddWord(activeTab)}
                className="h-9 px-4 rounded-[10px] text-xs gap-1 shrink-0"
                style={{
                  background: tabsConfig.find((t) => t.id === activeTab)?.color || "#f97316",
                  color: "#fff",
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </Button>
            </div>

            {/* Current Words Display */}
            {(() => {
              let words: string[] = [];
              if (activeTab === "mild") words = mildWords;
              else if (activeTab === "profanity") words = profanityWords;
              else if (activeTab === "slur") words = slurWords;
              else if (activeTab === "whitelist") words = whitelistWords;

              if (words.length === 0) {
                return (
                  <div
                    className="p-6 rounded-xl text-center border border-dashed text-xs"
                    style={{
                      borderColor: colors.border,
                      color: colors.sub,
                      background: isDark ? "rgba(255,255,255,0.01)" : "rgba(0,0,0,0.01)",
                    }}
                  >
                    لا توجد كلمات مخصصة مضافة في هذا التصنيف حتى الآن.
                  </div>
                );
              }

              return (
                <div
                  className="flex flex-wrap gap-1.5 p-3 rounded-xl border max-h-40 overflow-y-auto"
                  style={{
                    background: isDark ? "rgba(0,0,0,0.2)" : "#FAFAFA",
                    borderColor: colors.border,
                  }}
                >
                  <AnimatePresence>
                    {words.map((w) => (
                      <motion.span
                        key={w}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border"
                        style={{
                          background: isDark ? "rgba(255,255,255,0.05)" : "#FFFFFF",
                          borderColor: colors.border,
                          color: colors.text,
                        }}
                      >
                        <span>{w}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveWord(activeTab, w)}
                          className="hover:text-red-500 transition-colors p-0.5"
                          title="حذف"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </motion.span>
                    ))}
                  </AnimatePresence>
                </div>
              );
            })()}
          </div>
        ) : (
          /* ── Default Words Management ── */
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute right-3 top-3"
                style={{ color: colors.sub }}
              />
              <Input
                placeholder="ابحث في القائمة الافتراضية..."
                value={defaultSearch}
                onChange={(e) => setDefaultSearch(e.target.value)}
                className="h-9 pr-8 text-right text-xs rounded-xl"
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />
            </div>

            <div
              className="flex flex-wrap gap-2 p-3 rounded-xl border max-h-56 overflow-y-auto"
              style={{
                background: isDark ? "rgba(0,0,0,0.2)" : "#FAFAFA",
                borderColor: colors.border,
              }}
            >
              {filteredDefaultWords.map(({ word, tier }) => {
                const isDisabled = disabledDefaultWords.includes(word);
                const badgeColor =
                  tier === "slur"
                    ? "#ef4444"
                    : tier === "profanity"
                      ? "#f97316"
                      : "#eab308";

                return (
                  <span
                    key={`${tier}-${word}`}
                    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs border transition-all ${
                      isDisabled ? "opacity-40 line-through" : ""
                    }`}
                    style={{
                      background: isDark ? "rgba(255,255,255,0.05)" : "#FFFFFF",
                      borderColor: colors.border,
                      color: colors.text,
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: badgeColor }}
                    />
                    <span>{word}</span>
                    <button
                      type="button"
                      onClick={() => toggleDefaultWord(word)}
                      className={`text-[10px] px-1.5 py-0.5 rounded-[10px] transition-colors ${
                        isDisabled
                          ? "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"
                          : "bg-red-500/10 text-red-500 hover:bg-red-500/20"
                      }`}
                    >
                      {isDisabled ? "تفعيل" : "تعطيل"}
                    </button>
                  </span>
                );
              })}
            </div>
            {disabledDefaultWords.length > 0 && (
              <p className="text-[11px] text-amber-500 px-1">
                تم استثناء {disabledDefaultWords.length} كلمة من القائمة الافتراضية ولن يتم حظرها.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
