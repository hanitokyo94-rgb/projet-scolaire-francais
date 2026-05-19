import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, GripVertical } from "lucide-react";

export interface EmbedField {
  name: string;
  value: string;
  inline: boolean;
}

export interface MessageConfig {
  type: "embed" | "plain";
  content?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedThumbnail?: boolean;
  embedFooter?: string;
  fields?: EmbedField[];
}

interface Props {
  value: MessageConfig;
  onChange: (cfg: MessageConfig) => void;
  brandColor: string;
  isDark: boolean;
  lang?: string;
}

export default function MessageEditor({ value, onChange, brandColor, isDark, lang = "en" }: Props) {
  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";
  const cardBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";

  const fields = value.fields || [];

  const update = (patch: Partial<MessageConfig>) => onChange({ ...value, ...patch });

  const addField = () => {
    update({ fields: [...fields, { name: "", value: "", inline: false }] });
  };

  const removeField = (i: number) => {
    const f = fields.filter((_, idx) => idx !== i);
    update({ fields: f });
  };

  const updateField = (i: number, patch: Partial<EmbedField>) => {
    const f = fields.map((field, idx) => (idx === i ? { ...field, ...patch } : field));
    update({ fields: f });
  };

  const inputStyle = {
    background: inputBg,
    border: `1px solid ${borderColor}`,
    color: textColor,
    outline: "none" as const,
    borderRadius: "10px",
    padding: "8px 12px",
    fontSize: "13px",
    width: "100%" as const,
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-sm" style={{ color: textColor }}>
          {lang === "ar" ? "تنسيق الرسالة" : "Message Format"}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: mutedColor }}>
            {value.type === "embed" ? "Embed" : lang === "ar" ? "نص عادي" : "Plain"}
          </span>
          <Switch
            checked={value.type === "embed"}
            onCheckedChange={(v) => update({ type: v ? "embed" : "plain" })}
          />
        </div>
      </div>

      {value.type === "plain" ? (
        <textarea
          value={value.content || ""}
          onChange={(e) => update({ content: e.target.value })}
          placeholder={lang === "ar" ? "رسالة الإشعار..." : "Notification message..."}
          rows={3}
          style={inputStyle}
          className="resize-none"
        />
      ) : (
        <div className="space-y-2.5 rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${borderColor}` }}>
          {/* Embed preview bar */}
          <div className="h-1 rounded-full" style={{ background: brandColor, width: "40px" }} />

          <input
            value={value.embedTitle || ""}
            onChange={(e) => update({ embedTitle: e.target.value })}
            placeholder={lang === "ar" ? "عنوان الإيمبد" : "Embed title"}
            style={inputStyle}
          />

          <textarea
            value={value.embedDescription || ""}
            onChange={(e) => update({ embedDescription: e.target.value })}
            placeholder={lang === "ar" ? "وصف الإيمبد..." : "Embed description..."}
            rows={2}
            style={inputStyle}
            className="resize-none"
          />

          {/* Color picker */}
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: mutedColor }}>
              {lang === "ar" ? "لون" : "Color"}
            </span>
            <input
              type="color"
              value={value.embedColor || brandColor}
              onChange={(e) => update({ embedColor: e.target.value })}
              className="w-8 h-8 rounded-lg cursor-pointer border-0"
            />
            <label className="flex items-center gap-1.5 text-xs" style={{ color: mutedColor }}>
              <input
                type="checkbox"
                checked={value.embedThumbnail ?? true}
                onChange={(e) => update({ embedThumbnail: e.target.checked })}
              />
              {lang === "ar" ? "صورة القناة" : "Channel thumbnail"}
            </label>
          </div>

          <input
            value={value.embedFooter || ""}
            onChange={(e) => update({ embedFooter: e.target.value })}
            placeholder={lang === "ar" ? "تذييل" : "Footer text"}
            style={inputStyle}
          />

          {/* Fields */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: mutedColor }}>
                {lang === "ar" ? "حقول إضافية" : "Fields"}
              </span>
              <button onClick={addField} className="flex items-center gap-1 text-xs" style={{ color: brandColor }}>
                <Plus className="w-3 h-3" />
                {lang === "ar" ? "إضافة" : "Add"}
              </button>
            </div>
            {fields.map((field, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="flex-1 space-y-1">
                  <input
                    value={field.name}
                    onChange={(e) => updateField(i, { name: e.target.value })}
                    placeholder={lang === "ar" ? "اسم الحقل" : "Field name"}
                    style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
                  />
                  <input
                    value={field.value}
                    onChange={(e) => updateField(i, { value: e.target.value })}
                    placeholder={lang === "ar" ? "قيمة الحقل" : "Field value"}
                    style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
                  />
                </div>
                <div className="flex items-center gap-1 pt-1">
                  <label className="text-[10px]" style={{ color: mutedColor }}>
                    <input
                      type="checkbox"
                      checked={field.inline}
                      onChange={(e) => updateField(i, { inline: e.target.checked })}
                      className="mr-0.5"
                    />
                    Inline
                  </label>
                  <button onClick={() => removeField(i)} className="p-1 rounded-lg hover:bg-red-500/10 text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
