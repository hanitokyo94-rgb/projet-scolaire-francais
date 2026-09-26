import { useMemo } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ORANGE } from "../../constants";
import { SectionCard } from "@/components/ui/section-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sparkles, Zap, Shield, Cpu, Image as ImageIcon, CheckCircle2 } from "lucide-react";

interface ModelTabProps {
  isAr: boolean;
  colors: any;
  isDark: boolean;
  cardStyle?: any;
  models?: { chatModels: any[]; imageModels: any[] };
  chatModel: string;
  setChatModel: (m: string) => void;
  imageModel: string;
  setImageModel: (m: string) => void;
}

interface TierInfo {
  id: string;
  label: string;
  labelAr: string;
  multiplier: number | string;
  multiplierTextAr: string;
  multiplierTextEn: string;
  badgeAr: string;
  badgeEn: string;
  descAr: string;
  descEn: string;
  icon?: string;
}

const DEFAULT_TIERS_DATA: TierInfo[] = [
  {
    id: "auto",
    label: "Auto",
    labelAr: "تلقائي",
    multiplier: 1,
    multiplierTextAr: "تلقائي",
    multiplierTextEn: "Auto",
    badgeAr: "موصى به",
    badgeEn: "Recommended",
    descAr: "يتم توجيه المحادثة تلقائياً للنموذج الأسرع والأعلى كفاءة في السيرفر لضمان سرعة الاستجابة بأفضل أداء.",
    descEn: "The bot automatically routes your conversation to the fastest and healthiest model available.",
  },
  {
    id: "lite",
    label: "Lite",
    labelAr: "Lite",
    multiplier: 1,
    multiplierTextAr: "×1",
    multiplierTextEn: "×1",
    badgeAr: "سريع وخفيف",
    badgeEn: "Fast & Light",
    descAr: "نموذج خفيف وفائق السرعة، مثالي للمحادثات السريعة والردود الفورية مع أدنى استهلاك للرصيد.",
    descEn: "Ultra-fast and lightweight, designed for quick interactions and minimal credit consumption.",
    icon: "/tiers/tier-lite.png",
  },
  {
    id: "standard",
    label: "Standard",
    labelAr: "Standard",
    multiplier: 1.5,
    multiplierTextAr: "×1.5",
    multiplierTextEn: "×1.5",
    badgeAr: "متوازن",
    badgeEn: "Balanced",
    descAr: "توازن رائع يجمع بين الفهم الدقيق وسرعة الاستجابة، مناسب لمعظم المحادثات اليومية.",
    descEn: "Balanced performance combining contextual understanding and speedy responses.",
    icon: "/tiers/tier-standard.png",
  },
  {
    id: "pro",
    label: "Pro",
    labelAr: "Pro",
    multiplier: 2,
    multiplierTextAr: "×2",
    multiplierTextEn: "×2",
    badgeAr: "ذكي ومتقدم",
    badgeEn: "Advanced",
    descAr: "قدرات تفكير منطقي متقدمة، فهم استثنائي للنصوص وسياق الشخصية مع ذاكرة حوارية أدق.",
    descEn: "Advanced reasoning capabilities, deeper persona comprehension, and richer context retention.",
    icon: "/tiers/tier-pro.png",
  },
  {
    id: "ultra",
    label: "MAX ∞",
    labelAr: "MAX ∞",
    multiplier: 3,
    multiplierTextAr: "×3",
    multiplierTextEn: "×3",
    badgeAr: "أقصى أداء",
    badgeEn: "Peak Intelligence",
    descAr: "أعلى مستوى ذكاء واحترافية ممكن للبوت! محاكاة شخصية واقعية، تحليلات عميقة، وردود متقنة للغاية.",
    descEn: "The highest intelligence tier available. Masterful persona roleplay, nuanced thought, and deep analytical depth.",
    icon: "/tiers/tier-ultra.png",
  },
];

const tierIcons: Record<string, string> = {
  lite: "/tiers/tier-lite.png",
  standard: "/tiers/tier-standard.png",
  pro: "/tiers/tier-pro.png",
  ultra: "/tiers/tier-ultra.png",
};

const IMAGE_MODELS = [
  {
    id: "auto",
    name: "تلقائي (النموذج الافتراضي)",
    nameEn: "Auto (Default Engine)",
    provider: "Flux.1 Pro",
    badgeAr: "موصى به",
    badgeEn: "Recommended",
    descAr: "يتم تحديد نموذج توليد الصور تلقائياً (النموذج المعتمد للبوت حالياً: Flux.1 Pro). سيتم إضافة خيارات ونماذج إضافية مستقبلاً.",
    descEn: "Automatically selects the bot's default image model (currently Flux.1 Pro). More models will be available in future updates.",
  },
  {
    id: "black-forest-labs/flux-2-pro",
    name: "Flux.1 Pro",
    nameEn: "Flux.1 Pro",
    provider: "Black Forest Labs",
    badgeAr: "النموذج المعتمد",
    badgeEn: "Active Engine",
    descAr: "النموذج الأساسي المعتمد لتوليد الصور في البوت، يوفر دقة عالية وواقعية وتفاصيل بصرية ممتازة.",
    descEn: "The primary engine used for bot image generation, delivering high fidelity and realistic detail.",
  },
];

export default function ModelTab({
  isAr,
  colors,
  isDark,
  models,
  chatModel,
  setChatModel,
  imageModel,
  setImageModel,
}: ModelTabProps) {
  // Query backend tiers for up-to-date multiplier and label data
  const tiersQuery = useQuery<any>({
    queryKey: ["/api/billing/model-tiers"],
    queryFn: async () => {
      try {
        return (await api.get("/billing/model-tiers")).data.tiers;
      } catch {
        return [];
      }
    },
  });

  const apiTiers = tiersQuery.data || [];

  // Merge backend tiers with our rich metadata
  const tiersList: TierInfo[] = useMemo(() => {
    return DEFAULT_TIERS_DATA.map((def) => {
      if (def.id === "auto") return def;
      const found = apiTiers.find((t: any) => t.tier === def.id);
      if (found) {
        return {
          ...def,
          label: found.label || def.label,
          multiplier: found.multiplier ?? def.multiplier,
          multiplierTextAr: `×${found.multiplier ?? def.multiplier}`,
          multiplierTextEn: `×${found.multiplier ?? def.multiplier}`,
        };
      }
      return def;
    });
  }, [apiTiers]);

  // Normalize active chatModel selection
  const rawChat = (chatModel || "").toLowerCase();
  const currentChatTier = tiersList.some((t) => t.id === rawChat)
    ? rawChat
    : rawChat === "max"
      ? "ultra"
      : "auto";

  const selectedTierInfo =
    tiersList.find((t) => t.id === currentChatTier) || tiersList[0];

  // Normalize active imageModel selection
  const activeImageModelId = IMAGE_MODELS.some((m) => m.id === imageModel)
    ? imageModel
    : "black-forest-labs/flux-2-pro";

  const selectedImageInfo =
    IMAGE_MODELS.find((m) => m.id === activeImageModelId) || IMAGE_MODELS[0];

  const selectTriggerCls = `w-full h-12 rounded-xl px-4 text-sm ${isAr ? "text-right" : "text-left"}`;
  const selectTriggerStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    borderColor: colors.border,
    color: colors.text,
  };

  return (
    <motion.div
      key="model"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.15 }}
      className="space-y-4"
    >
      {/* ── Chat Model (Intelligence Level) Card ── */}
      <SectionCard
        title={isAr ? "مستوى ذكاء النموذج (Model Tier)" : "AI Intelligence Tier & Model"}
        description={
          isAr
            ? "اختر فئة الذكاء والموديل الذي يشغّل محادثات شخصيتك. الفئات الأعلى توفر فهماً أعمق وتحليلاً أدق باستهلاك رصيد متناسب."
            : "Choose the model tier powering your character's chat. Higher tiers offer deeper reasoning at proportional credit costs."
        }
      >
        <div className="space-y-4 pt-1" dir={isAr ? "rtl" : "ltr"}>
          {/* Segmented Quick-Select Buttons (Identical to Server Setup Plan Buttons) */}
          <div
            className="flex rounded-xl overflow-hidden p-0.5 gap-0.5"
            style={{
              border: `1px solid ${colors.border}`,
              background: isDark ? "rgba(255,255,255,0.02)" : "#ffffff",
            }}
          >
            {tiersList.map((t) => {
              const active = currentChatTier === t.id;
              const isMax = t.id === "ultra";
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChatModel(t.id)}
                  className={`flex-1 py-2.5 px-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    active && !isMax
                      ? "shadow-sm"
                      : ""
                  }`}
                  style={
                    active
                      ? isMax
                        ? {
                            background: "linear-gradient(135deg, #7c3aed, #4f46e5)",
                            color: "#ffffff",
                            boxShadow: "0 2px 8px rgba(124, 58, 237, 0.35)",
                          }
                        : {
                            background: ORANGE,
                            color: "#ffffff",
                            boxShadow: `0 2px 8px ${ORANGE}40`,
                          }
                      : {
                          color: colors.sub,
                          background: "transparent",
                        }
                  }
                >
                  {t.icon ? (
                    <img
                      src={t.icon}
                      alt=""
                      className="w-4 h-4 object-contain shrink-0"
                    />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{isAr ? t.labelAr : t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Model Selection Dropdown (Identical to Server Setup Select) */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium block" style={{ color: colors.sub }}>
              {isAr ? "اختيار الفئة من القائمة:" : "Select tier from list:"}
            </label>
            <Select
              value={currentChatTier}
              onValueChange={(val) => setChatModel(val)}
            >
              <SelectTrigger
                className={selectTriggerCls}
                style={selectTriggerStyle}
                data-testid="select-chat-model"
              >
                <SelectValue
                  placeholder={
                    isAr ? "تلقائي (الأفضل المتاح)" : "Automatic (Best Available)"
                  }
                />
              </SelectTrigger>
              <SelectContent
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {tiersList.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <span className="flex items-center gap-2.5">
                      {t.icon ? (
                        <img
                          src={t.icon}
                          alt=""
                          className="tier-glyph w-5 h-5 object-contain shrink-0"
                        />
                      ) : (
                        <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                      <span className="font-medium">{isAr ? t.labelAr : t.label}</span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded-md font-mono"
                        style={{
                          background: isDark
                            ? "rgba(255,255,255,0.06)"
                            : "rgba(0,0,0,0.05)",
                          color: colors.sub,
                        }}
                      >
                        {isAr
                          ? `(مضاعف الاستهلاك ${t.multiplierTextAr})`
                          : `(Multiplier ${t.multiplierTextEn})`}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Dynamic Active Tier Preview & Details Card */}
          <div
            className="p-4 rounded-xl space-y-2.5 transition-all"
            style={{
              background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
              border: `1px solid ${colors.border}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {selectedTierInfo.icon ? (
                  <img
                    src={selectedTierInfo.icon}
                    alt=""
                    className="w-6 h-6 object-contain"
                  />
                ) : (
                  <div
                    className="w-6 h-6 rounded-lg flex items-center justify-center"
                    style={{ background: `${ORANGE}20` }}
                  >
                    <Sparkles className="w-3.5 h-3.5" style={{ color: ORANGE }} />
                  </div>
                )}
                <div>
                  <h4 className="text-sm font-semibold" style={{ color: colors.text }}>
                    {isAr ? selectedTierInfo.labelAr : selectedTierInfo.label}
                  </h4>
                  <span className="text-[11px]" style={{ color: colors.sub }}>
                    {isAr
                      ? `مضاعف الاستهلاك: ${selectedTierInfo.multiplierTextAr}`
                      : `Credit Multiplier: ${selectedTierInfo.multiplierTextEn}`}
                  </span>
                </div>
              </div>

              <span
                className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{
                  background:
                    selectedTierInfo.id === "ultra"
                      ? "rgba(124, 58, 237, 0.15)"
                      : `${ORANGE}15`,
                  color:
                    selectedTierInfo.id === "ultra"
                      ? "#a78bfa"
                      : ORANGE,
                  border: `1px solid ${
                    selectedTierInfo.id === "ultra"
                      ? "rgba(124, 58, 237, 0.3)"
                      : `${ORANGE}30`
                  }`,
                }}
              >
                {isAr ? selectedTierInfo.badgeAr : selectedTierInfo.badgeEn}
              </span>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: colors.sub }}>
              {isAr ? selectedTierInfo.descAr : selectedTierInfo.descEn}
            </p>
          </div>
        </div>
      </SectionCard>

      {/* ── Image Generation Model Card ── */}
      <SectionCard
        title={isAr ? "موديل توليد الصور (Image Generation Model)" : "Image Generation Model"}
        description={
          isAr
            ? "الموديل المعتمد لإنشاء الصور عندما تطلب الشخصية ذلك في المحادثة (يتطلب تفعيل ميزة توليد الصور)."
            : "The AI model used to generate images when requested in character chat (requires Image Generation feature)."
        }
      >
        <div className="space-y-4 pt-1" dir={isAr ? "rtl" : "ltr"}>
          {/* Image Model Select */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium block" style={{ color: colors.sub }}>
              {isAr ? "اختر موديل توليد الصور:" : "Select image model:"}
            </label>
            <Select
              value={activeImageModelId}
              onValueChange={(val) => setImageModel(val)}
            >
              <SelectTrigger
                className={selectTriggerCls}
                style={selectTriggerStyle}
                data-testid="select-image-model"
              >
                <SelectValue placeholder={selectedImageInfo.name} />
              </SelectTrigger>
              <SelectContent
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {IMAGE_MODELS.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    <span className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 opacity-70 shrink-0" />
                      <span className="font-medium">{m.name}</span>
                      <span
                        className="text-xs opacity-60"
                        style={{ color: colors.sub }}
                      >
                        · {m.provider}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Active Image Model Info Preview */}
          <div
            className="p-4 rounded-xl space-y-2 transition-all"
            style={{
              background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
              border: `1px solid ${colors.border}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center"
                  style={{ background: `${ORANGE}15` }}
                >
                  <ImageIcon className="w-3.5 h-3.5" style={{ color: ORANGE }} />
                </div>
                <div>
                  <h4 className="text-sm font-semibold" style={{ color: colors.text }}>
                    {selectedImageInfo.name}
                  </h4>
                  <span className="text-[11px]" style={{ color: colors.sub }}>
                    {selectedImageInfo.provider}
                  </span>
                </div>
              </div>

              <span
                className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{
                  background: `${ORANGE}12`,
                  color: ORANGE,
                  border: `1px solid ${ORANGE}25`,
                }}
              >
                {isAr ? selectedImageInfo.badgeAr : selectedImageInfo.badgeEn}
              </span>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: colors.sub }}>
              {isAr ? selectedImageInfo.descAr : selectedImageInfo.descEn}
            </p>
          </div>

          <div
            className="p-3 rounded-xl flex items-center gap-2.5"
            style={{
              background: `${ORANGE}08`,
              border: `1px solid ${ORANGE}18`,
            }}
          >
            <span className="text-sm">💡</span>
            <p className="text-xs leading-normal" style={{ color: ORANGE }}>
              {isAr
                ? "يتم تفعيل توليد الصور من تبويب «الميزات». عند التفعيل، ستتمكن الشخصية من إنشاء صور حصرية للمستخدمين أثناء الدردشة."
                : "Enable 'Generate Images' under the 'Features' tab to allow this character to generate custom art for your users."}
            </p>
          </div>
        </div>
      </SectionCard>
    </motion.div>
  );
}
