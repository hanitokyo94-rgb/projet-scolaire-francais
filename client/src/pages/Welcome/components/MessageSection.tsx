import { useState, type ReactNode } from "react";
import { Sparkles, Copy, Check } from "lucide-react";
import { Hash } from "@/components/ui/glass-icons";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { EmbedEditor, type EmbedData } from "@/components/embed-editor/EmbedEditor";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useToast } from "@/hooks/use-toast";
import { EnableCard } from "./EnableCard";
import { WELCOME_PLACEHOLDERS } from "../constants";
import type { Msg } from "../constants";

const TEMPLATE_VARS = [
  { key: "{user}", labelAr: "منشن العضو", labelEn: "User Mention" },
  { key: "{server}", labelAr: "اسم السيرفر", labelEn: "Server Name" },
  { key: "{tag}", labelAr: "اسم المستخدم", labelEn: "Username Tag" },
  { key: "{count}", labelAr: "عدد الأعضاء", labelEn: "Member Count" },
];

const msgToEmbed = (msg: Partial<Msg>): EmbedData => {
  let mode = (msg as any).mode;
  if (!mode) {
    if ((msg as any).type === "text") mode = "text_only";
    else if ((msg as any).type === "image") mode = "image_only";
    else if ((msg as any).isComponentsV2) mode = "v2";
    else mode = "classic";
  }
  return {
    mode,
    content: msg.content || "",
    title: msg.embedTitle || "",
    description: msg.embedDescription || "",
    color: msg.embedColor || "#8E8E93",
    thumbnailUrl: (msg as { embedThumbnail?: string }).embedThumbnail || "",
    imageUrl: (msg as { imageUrl?: string }).imageUrl || "",
    footerText: (msg as { embedFooter?: string }).embedFooter || "",
    fields: [],
    isComponentsV2: mode === "v2" || (msg as { isComponentsV2?: boolean }).isComponentsV2 !== false,
    componentsV2: (msg as { componentsV2?: EmbedData["componentsV2"] }).componentsV2,
  };
};

const applyEmbedToMsg = <T extends Msg>(msg: T, emb: EmbedData): T => ({
  ...msg,
  mode: emb.mode,
  type: emb.mode === "text_only" ? "text" : "embed",
  content: emb.content || (emb.mode === "text_only" ? (emb.description || msg.content || "") : msg.content || ""),
  embedTitle: emb.title || "",
  embedDescription: emb.description || "",
  embedColor: emb.color || "#8E8E93",
  embedThumbnail: emb.thumbnailUrl || "",
  imageUrl: emb.imageUrl || "",
  embedFooter: emb.footerText || "",
  isComponentsV2: emb.mode === "v2" || (emb.mode !== "classic" && emb.isComponentsV2 !== false),
  ...(emb.componentsV2 ? { componentsV2: emb.componentsV2 } : {}),
} as T);

export function MessageSection<T extends Msg>({
  icon,
  accentColor,
  title,
  description,
  channelLabel,
  channelPlaceholder,
  msg,
  onChange,
  channels,
  readOnly,
  showThumbnail = false,
  showFooter = false,
  extra,
  welcomeImage,
}: {
  icon: ReactNode;
  accentColor: string;
  title: string;
  description: string;
  channelLabel: string;
  channelPlaceholder: string;
  msg: T;
  onChange: (patch: Partial<T>) => void;
  channels: SelectOption[];
  readOnly?: boolean;
  showThumbnail?: boolean;
  showFooter?: boolean;
  extra?: ReactNode;
  /** When the welcome image card is enabled, the editor previews it — the
   *  bot attaches the rendered card to this message (embed image / V2
   *  media gallery), so the editor must show it too. */
  welcomeImage?: ReactNode;
}) {
  const { colors, isDark } = useAppTheme();
  const { isAr, _ } = useTranslation();
  const { toast } = useToast();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyVar = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    toast({
      title: isAr ? "تم نسخ المتغير" : "Variable copied",
      description: key,
    });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <EnableCard
      icon={icon}
      iconColor={accentColor}
      title={title}
      description={description}
      enabled={msg.enabled}
      onEnabledChange={(v) => onChange({ enabled: v } as Partial<T>)}
      disabled={readOnly}
    >
      <div className="space-y-4">
        {/* Channel Selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold flex items-center gap-1.5" style={{ color: colors.sub }}>
            <Hash className="w-3.5 h-3.5" style={{ color: accentColor }} />
            {channelLabel}
          </label>
          <CustomSelect
            value={msg.channelId || ""}
            onChange={(v) => onChange({ channelId: v } as Partial<T>)}
            placeholder={channelPlaceholder}
            options={channels}
            disabled={readOnly}
          />
        </div>

        {/* Template Variables Chip Bar */}
        <div
          className="rounded-2xl border p-3.5"
          style={{ background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)", borderColor: colors.border }}
        >
          <div className="flex items-center gap-2 mb-2.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-bold" style={{ color: colors.text }}>
              {isAr ? "متغيرات الرسالة القابلة للاستخدام" : "Available Template Variables"}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {isAr ? "(اضغط للنسخ السريع)" : "(Click to copy)"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {TEMPLATE_VARS.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => handleCopyVar(v.key)}
                className="group flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-mono transition-all border hover:scale-105 active:scale-95"
                style={{
                  background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <span className="text-primary font-bold">{v.key}</span>
                <span className="text-[11px] text-muted-foreground font-sans">
                  • {isAr ? v.labelAr : v.labelEn}
                </span>
                {copiedKey === v.key ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Unified 4-Mode Embed & Message Editor */}
        <div className="pt-1">
          <EmbedEditor
            value={msgToEmbed(msg)}
            onChange={(emb) => onChange(applyEmbedToMsg(msg, emb))}
            config={{
              isAr,
              botName: "Dorx Bot",
              placeholders: WELCOME_PLACEHOLDERS,
              showContent: true,
              showAuthor: false,
              showThumbnail,
              showImage: true,
              hideImageWhenChildren: true,
              showFooter,
              showFields: false,
              showTimestampToggle: false,
            }}
          >
            {welcomeImage}
          </EmbedEditor>
        </div>

        {extra}
      </div>
    </EnableCard>
  );
}
