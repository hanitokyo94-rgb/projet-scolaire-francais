import { useCallback } from "react";
import { Switch } from "@/components/ui/switch";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { EmbedEditor, type EmbedData } from "@/components/embed-editor/EmbedEditor";
import { useTranslation } from "@/hooks/use-translation";
import { PLACEHOLDERS } from "../../../constants";
import { BRAND, brandAlpha } from "../../../styles";
import type { DmMessage } from "../../../types";

interface DmMessageEditorProps {
  value: DmMessage;
  onChange: (next: DmMessage) => void;
  placeholder: string;
  readOnly: boolean;
}

/**
 * One DM stage: an enable switch, a Message/Embed mode toggle, and the editor
 * for whichever mode is active. Both modes keep their own content, so toggling
 * back and forth never discards what the user wrote in the other one.
 */
export function DmMessageEditor({
  value,
  onChange,
  placeholder,
  readOnly,
}: DmMessageEditorProps) {
  const { t, isAr } = useTranslation();

  const handleEmbedChange = useCallback(
    (next: EmbedData) => {
      if (readOnly) return;
      // The editor may omit optional keys; merge over the stored embed rather
      // than replacing it, which would drop whatever it didn't emit.
      onChange({ ...value, embed: { ...value.embed, ...next } });
    },
    [readOnly, onChange, value],
  );

  const modes: { key: DmMessage["mode"]; label: string }[] = [
    { key: "text", label: t("message") },
    { key: "embed", label: t("embed") },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-0.5 rounded-lg bg-secondary border border-card-border">
          {modes.map((m) => {
            const active = value.mode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => !readOnly && onChange({ ...value, mode: m.key })}
                disabled={readOnly}
                className="px-3 h-7 rounded-[10px] text-[11px] font-semibold transition-all disabled:opacity-60"
                style={
                  active
                    ? { background: brandAlpha(0.14), color: BRAND }
                    : { color: "inherit", opacity: 0.6 }
                }
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">{t("enabled")}</span>
          <Switch
            checked={value.enabled}
            onCheckedChange={(v) => onChange({ ...value, enabled: v })}
            disabled={readOnly}
            className="data-[state=checked]:bg-[hsl(var(--foreground))]"
          />
        </div>
      </div>

      {value.mode === "text" ? (
        <SmartTextarea
          value={value.text}
          onChange={(text: string) => onChange({ ...value, text })}
          placeholder={placeholder}
          rows={3}
          placeholders={PLACEHOLDERS}
          isAr={isAr}
          disabled={readOnly}
        />
      ) : (
        <EmbedEditor
          value={value.embed}
          onChange={handleEmbedChange}
          config={{ isAr, placeholders: PLACEHOLDERS }}
        />
      )}
    </div>
  );
}
