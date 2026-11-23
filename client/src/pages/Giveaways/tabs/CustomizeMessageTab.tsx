import React, { useMemo } from "react";
import { Sparkles, Copy, Check } from "lucide-react";
import { SectionCard } from "@/components/dashboard";
import { EmbedEditor, type EmbedData, type EmbedEditorConfig } from "@/components/embed-editor/EmbedEditor";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import type { GiveawaySettings } from "@shared/config/giveaways-defaults";

const TEMPLATE_VARS = [
  { key: "{prize}", labelAr: "اسم الجائزة", labelEn: "Prize Name" },
  { key: "{winners}", labelAr: "عدد الفائزين", labelEn: "Winners Count" },
  { key: "{endsAt}", labelAr: "موعد الانتهاء", labelEn: "Ends At" },
  { key: "{host}", labelAr: "منظم السحب", labelEn: "Host" },
  { key: "{channel}", labelAr: "القناة", labelEn: "Channel" },
];

export function CustomizeMessageTab({
  config,
  set,
  readOnly,
}: {
  config: GiveawaySettings;
  set: (updater: (c: GiveawaySettings) => GiveawaySettings) => void;
  readOnly: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { toast } = useToast();
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const tpl = config.messageTemplate;

  // Convert GiveawayMessageTemplate to EmbedData format for EmbedEditor
  const embedData: EmbedData = useMemo(() => {
    return {
      mode: tpl.mode,
      title: tpl.title,
      description: tpl.description,
      content: tpl.content ?? tpl.description,
      color: tpl.color || config.colors.active || "#5865F2",
      imageUrl: tpl.imageUrl,
      footerText: tpl.footerText,
      fields: [],
      isComponentsV2: tpl.mode === "v2",
      componentsV2: (tpl.componentsV2 ?? undefined) as EmbedData["componentsV2"],
    };
  }, [tpl, config.colors.active]);

  const handleEmbedChange = (updated: EmbedData) => {
    if (readOnly) return;
    set((c) => ({
      ...c,
      messageTemplate: {
        mode: updated.mode || "classic",
        title: updated.title || "",
        description: updated.description || updated.content || "",
        color: updated.color || c.colors.active || "#5865F2",
        imageUrl: updated.imageUrl || "",
        footerText: updated.footerText || "",
        content: updated.content || "",
        componentsV2: updated.componentsV2 ?? null,
      },
    }));
  };

  const handleCopyVar = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    toast({
      title: isAr ? "تم نسخ المتغير" : "Variable copied",
      description: key,
    });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const editorConfig: EmbedEditorConfig = useMemo(() => {
    return {
      isAr,
      botName: "Dorx Bot",
      botAvatarUrl: "/bot-avatar.png",
      showContent: true,
      placeholders: TEMPLATE_VARS.map((v) => ({
        value: v.key,
        descAr: v.labelAr,
        descEn: v.labelEn,
      })),
    };
  }, [isAr]);

  return (
    <div className="space-y-6">
      {/* ── Placeholders helper bar ── */}
      <div
        className="p-4 rounded-2xl border space-y-2.5"
        style={{
          background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
          borderColor: colors.border,
        }}
      >
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-[#5865F2]" />
          <span className="font-bold text-xs" style={{ color: colors.text }}>
            {isAr
              ? "المتغيرات الديناميكية (انقر لنسخ المتغير واستخدامه في الرسالة):"
              : "Dynamic Variables (Click to copy and use in message):"}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {TEMPLATE_VARS.map((v) => {
            const isCopied = copiedKey === v.key;
            return (
              <button
                key={v.key}
                type="button"
                onClick={() => handleCopyVar(v.key)}
                className="px-2.5 py-1.5 rounded-[10px] border text-xs font-semibold flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95"
                style={{
                  background: isCopied ? "rgba(34,197,94,0.15)" : colors.card,
                  borderColor: isCopied ? "#22C55E" : colors.border,
                  color: isCopied ? "#22C55E" : colors.text,
                }}
              >
                <code className="font-mono text-[11px] text-[#5865F2]">{v.key}</code>
                <span className="text-[11px]" style={{ color: colors.sub }}>
                  ({isAr ? v.labelAr : v.labelEn})
                </span>
                {isCopied ? <Check size={12} /> : <Copy size={11} style={{ color: colors.sub }} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── EmbedEditor Component ── */}
      <SectionCard
        title={isAr ? "محرر رسالة السحب" : "Giveaway Message Editor"}
        description={
          isAr
            ? "اختر نمط الرسالة (ايمبيد عادي أو Component v2) وقم بتخصيص المحتوى والمظهر"
            : "Choose message type (Standard Embed or Component v2) and customize content & preview"
        }
      >
        <div className="py-2">
          <EmbedEditor
            value={embedData}
            onChange={handleEmbedChange}
            config={editorConfig}
            supportedModes={["classic", "v2"]}
          />
        </div>
      </SectionCard>
    </div>
  );
}
