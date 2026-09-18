import type { ReactNode } from "react";
import { Hash } from "@/components/ui/glass-icons";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { EmbedEditor, type EmbedData } from "@/components/embed-editor/EmbedEditor";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { EnableCard } from "./EnableCard";
import { WELCOME_PLACEHOLDERS } from "../constants";
import type { Msg } from "../constants";

const msgToEmbed = (msg: Partial<Msg>): EmbedData => ({
  mode: (msg as { mode?: EmbedData["mode"] }).mode,
  content: msg.content || "",
  title: msg.embedTitle || "",
  description: msg.embedDescription || "",
  color: msg.embedColor || "#8E8E93",
  thumbnailUrl: (msg as { embedThumbnail?: string }).embedThumbnail || "",
  imageUrl: (msg as { imageUrl?: string }).imageUrl || "",
  footerText: (msg as { embedFooter?: string }).embedFooter || "",
  fields: [],
  isComponentsV2: (msg as { isComponentsV2?: boolean }).isComponentsV2 !== false,
  componentsV2: (msg as { componentsV2?: EmbedData["componentsV2"] }).componentsV2,
});

const applyEmbedToMsg = <T extends Msg>(msg: T, emb: EmbedData): T => ({
  ...msg,
  mode: emb.mode,
  content: emb.content || msg.content || "",
  embedTitle: emb.title || "",
  embedDescription: emb.description || "",
  embedColor: emb.color || "#8E8E93",
  embedThumbnail: emb.thumbnailUrl || "",
  imageUrl: emb.imageUrl || "",
  embedFooter: emb.footerText || "",
  // Persist the real Components V2 tree so the bot sends it as-is.
  isComponentsV2: emb.isComponentsV2 !== false,
  ...(emb.componentsV2 ? { componentsV2: emb.componentsV2 } : {}),
} as T);

// The shared body for welcome / goodbye / boost — a channel picker, a text vs
// embed toggle, the matching editor, and the variables strip. Boost passes its
// reactions UI via `extra`, and embed capabilities differ via showThumbnail /
// showFooter.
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
}) {
  const { colors } = useAppTheme();
  const { isAr, _ } = useTranslation();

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

      <TypeToggle
        value={msg.type}
        color={accentColor}
        disabled={readOnly}
        onChange={(t) => onChange({ type: t } as Partial<T>)}
      />

      {msg.type === "text" ? (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold" style={{ color: colors.sub }}>{_("نص الرسالة", "Message Text", "Texte du message")}</label>
          <SmartTextarea
            value={msg.content}
            onChange={(val) => onChange({ content: val } as Partial<T>)}
            rows={3}
            placeholder="{user} {server} {tag} {count}"
            placeholders={WELCOME_PLACEHOLDERS}
            isAr={isAr}
            disabled={readOnly}
          />
        </div>
      ) : (
        <div className="pt-2">
          <EmbedEditor
            value={msgToEmbed(msg)}
            onChange={(emb) => onChange(applyEmbedToMsg(msg, emb))}
            config={{
              isAr,
              botName: "Dorx Bot",
              placeholders: WELCOME_PLACEHOLDERS,
              showContent: false,
              showAuthor: false,
              showThumbnail,
              showImage: false,
              showFooter,
              showFields: false,
              showTimestampToggle: false,
            }}
          />
        </div>
      )}

      {extra}
    </EnableCard>
  );
}

function TypeToggle({ value, onChange, color, disabled }: { value: "text" | "embed"; onChange: (v: "text" | "embed") => void; color: string; disabled?: boolean }) {
  const { _ } = useTranslation();
  return (
    <div className="flex rounded-xl overflow-hidden p-0.5" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--card-border))", opacity: disabled ? 0.6 : 1 }}>
      {(["text", "embed"] as const).map((t) => (
        <button
          key={t}
          type="button"
          disabled={disabled}
          onClick={() => onChange(t)}
          className="flex-1 py-2 text-xs font-semibold transition-all rounded-[10px]"
          style={{ background: value === t ? color : "transparent", color: value === t ? "white" : "hsl(var(--muted-foreground))", cursor: disabled ? "default" : "pointer" }}
        >
          {t === "text" ? _("نصي", "Text", "Texte") : _("مضمّن", "Embed", "Embed")}
        </button>
      ))}
    </div>
  );
}
