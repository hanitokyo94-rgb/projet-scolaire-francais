import { useState, useEffect } from "react";
import { Switch } from "@/components/ui/switch";
import { ProLockedControl, ProLockedTitle } from "@/components/dashboard";
import { EmbedEditor, type EmbedData } from "@/components/embed-editor/EmbedEditor";
import {
  MessageConfig,
  MessageButton,
} from "./message-editor/types";
import { ButtonsEditor } from "./message-editor/ButtonsEditor";
export type { MessageConfig };
interface Props {
  value: MessageConfig;
  onChange: (cfg: MessageConfig) => void;
  brandColor: string;
  isDark: boolean;
  lang?: string;
  guildId?: string;
  /** Free plan: the Embed format is Premium only — plain text stays free. */
  embedLocked?: boolean;
}
const BUTTON_STYLES: {
  value: MessageButton["style"];
  label: string;
  labelAr: string;
}[] = [
  { value: "link", label: "Link", labelAr: "رابط" },
  { value: "primary", label: "Primary", labelAr: "أساسي" },
  { value: "secondary", label: "Secondary", labelAr: "ثانوي" },
  { value: "danger", label: "Danger", labelAr: "خطر" },
];

/** MessageConfig (flat embed fields) → shared EmbedEditor value. */
const cfgToEmbed = (cfg: MessageConfig): EmbedData => ({
  mode: (cfg as any).mode,
  content: (cfg as any).content || "",
  title: cfg.embedTitle || "",
  description: cfg.embedDescription || "",
  color: cfg.embedColor || "",
  thumbnailUrl: cfg.embedThumbnail || "",
  imageUrl: cfg.embedImage || "",
  footerText: cfg.embedFooterText || "",
  footerIconUrl: cfg.embedFooterIcon || "",
  fields: (cfg.fields || []).map((f, i) => ({ id: `field_${i}`, name: f.name, value: f.value, inline: !!f.inline })),
  showTimestamp: true,
  isComponentsV2: cfg.isComponentsV2 !== false,
  componentsV2: cfg.componentsV2,
});

/** Shared editor value → MessageConfig. Flat fields stay in sync so any
 *  legacy renderer keeps working, and the real V2 tree rides along. */
const applyEmbedToCfg = (cfg: MessageConfig, emb: EmbedData): MessageConfig => ({
  ...cfg,
  ...((emb.mode ? { mode: emb.mode } : {}) as any),
  ...((emb.content !== undefined ? { content: emb.content } : {}) as any),
  embedTitle: emb.title || "",
  embedDescription: emb.description || "",
  embedColor: emb.color || cfg.embedColor,
  embedThumbnail: emb.thumbnailUrl || undefined,
  embedImage: emb.imageUrl || undefined,
  embedFooterText: emb.footerText || "",
  embedFooterIcon: emb.footerIconUrl || undefined,
  fields: (emb.fields || []).map((f) => ({ name: f.name, value: f.value, inline: !!f.inline })),
  isComponentsV2: emb.isComponentsV2 !== false,
  ...(emb.componentsV2 ? { componentsV2: emb.componentsV2 } : {}),
});

export default function MessageEditor({
  value,
  onChange,
  brandColor,
  isDark,
  lang = "en",
  guildId,
  embedLocked = false,
}: Props) {
  const isAr = lang === "ar";
  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = "#8E8E93";
  const buttons = value.buttons || [];
  const [emojiPickerFor, setEmojiPickerFor] = useState<number | null>(null);
  const update = (patch: Partial<MessageConfig>) =>
    onChange({ ...value, ...patch });
  // Free plan: demote an existing embed message to plain once (after plan load).
  useEffect(() => {
    if (embedLocked && value.type === "embed") {
      onChange({ ...value, type: "plain" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedLocked]);
  const addButton = () =>
    update({ buttons: [...buttons, { label: "", emoji: "", style: "link" }] });
  const removeButton = (i: number) =>
    update({ buttons: buttons.filter((_, idx) => idx !== i) });
  const updateButton = (i: number, patch: Partial<MessageButton>) =>
    update({
      buttons: buttons.map((b, idx) => (idx === i ? { ...b, ...patch } : b)),
    });
  const inputStyle = {
    border: "1px solid rgba(127,127,127,0.25)",
    color: textColor,
    outline: "none" as const,
    borderRadius: "10px",
    padding: "8px 12px",
    fontSize: "13px",
    width: "100%" as const,
  };
  const labelStyle = {
    color: mutedColor,
    fontSize: "12px",
    fontWeight: 600,
    marginBottom: "4px",
    display: "block" as const,
  };
  return (
    <div className="space-y-3">
      {" "}
      {/* Plain/Embed toggle */}{" "}
      <div className="flex items-center justify-between">
        {" "}
        <p className="font-semibold text-sm" style={{ color: textColor }}>
          {" "}
          <ProLockedTitle
            locked={embedLocked}
            feature={isAr ? "تنسيق إيمبد مخصص للإشعار" : "Custom embed notification format"}
            title={isAr ? "تنسيق الرسالة" : "Message Format"}
          />{" "}
        </p>{" "}
        <div className="flex items-center gap-2">
          {" "}
          <span className="text-xs" style={{ color: mutedColor }}>
            {" "}
            {value.type === "embed" ? "Embed" : isAr ? "نص عادي" : "Plain"}{" "}
          </span>{" "}
          <ProLockedControl locked={embedLocked}>
            <Switch
              checked={value.type === "embed"}
              onCheckedChange={(v) => update({ type: v ? "embed" : "plain" })}
            />
          </ProLockedControl>{" "}
        </div>{" "}
      </div>{" "}
      {value.type === "plain" ? (
        <textarea
          value={value.content || ""}
          onChange={(e) => update({ content: e.target.value })}
          placeholder={isAr ? "رسالة الإشعار..." : "Notification message..."}
          rows={3}
          style={inputStyle}
          className="resize-none"
        />
      ) : (
        <EmbedEditor
          value={cfgToEmbed(value)}
          onChange={(emb) => onChange(applyEmbedToCfg(value, emb))}
          config={{
            isAr,
            botName: "Dorx Bot",
            showContent: false,
            showAuthor: false,
            showThumbnail: true,
            showImage: true,
            showFooter: true,
            showFields: false,
            showTimestampToggle: false,
            emptyLabels: {
              footer: isAr ? "نص التذييل" : "Footer text",
            },
          }}
          supportedModes={["classic", "v2"]}
        >
          {/* Link buttons stay under the container, like other pages */}
          <ButtonsEditor
            buttons={buttons}
            addButton={addButton}
            removeButton={removeButton}
            updateButton={updateButton}
            setEmojiPickerFor={setEmojiPickerFor}
            emojiPickerFor={emojiPickerFor}
            guildId={guildId}
            isAr={isAr}
            isDark={isDark}
            inputStyle={inputStyle}
            labelStyle={labelStyle}
            inputBg="rgba(127,127,127,0.12)"
            borderColor="rgba(127,127,127,0.25)"
            mutedColor={mutedColor}
            BUTTON_STYLES={BUTTON_STYLES}
          />
        </EmbedEditor>
      )}{" "}
    </div>
  );
}
