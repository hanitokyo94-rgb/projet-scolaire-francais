import { useState, useRef } from "react";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, GripVertical, Image, Smile, X, Upload } from "lucide-react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";

export interface MessageButton {
  label: string;
  url?: string;
  emoji?: string;
  style?: "link" | "primary" | "secondary" | "danger";
}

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
  embedColorEnabled?: boolean;

  embedThumbnail?: string;
  embedImage?: string;
  embedFooterText?: string;
  embedFooterIcon?: string;

  fields?: EmbedField[];
  buttons?: MessageButton[];
}

interface Props {
  value: MessageConfig;
  onChange: (cfg: MessageConfig) => void;
  brandColor: string;
  isDark: boolean;
  lang?: string;
}

const BUTTON_STYLES: { value: MessageButton["style"]; label: string; labelAr: string }[] = [
  { value: "link", label: "Link", labelAr: "رابط" },
  { value: "primary", label: "Primary", labelAr: "أساسي" },
  { value: "secondary", label: "Secondary", labelAr: "ثانوي" },
  { value: "danger", label: "Danger", labelAr: "خطر" },
];

export default function MessageEditor({ value, onChange, brandColor, isDark, lang = "en" }: Props) {
  const isAr = lang === "ar";
  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";
  const cardBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";

  const fields = value.fields || [];
  const buttons = value.buttons || [];
  const thumbnailFileRef = useRef<HTMLInputElement>(null);
  const imageFileRef = useRef<HTMLInputElement>(null);
  const footerIconRef = useRef<HTMLInputElement>(null);
  const [emojiPickerFor, setEmojiPickerFor] = useState<number | null>(null);

  const update = (patch: Partial<MessageConfig>) => onChange({ ...value, ...patch });

  const addField = () => update({ fields: [...fields, { name: "", value: "", inline: false }] });
  const removeField = (i: number) => update({ fields: fields.filter((_, idx) => idx !== i) });
  const updateField = (i: number, patch: Partial<EmbedField>) =>
    update({ fields: fields.map((f, idx) => (idx === i ? { ...f, ...patch } : f)) });

  const addButton = () => update({ buttons: [...buttons, { label: "", emoji: "", style: "link" }] });
  const removeButton = (i: number) => update({ buttons: buttons.filter((_, idx) => idx !== i) });
  const updateButton = (i: number, patch: Partial<MessageButton>) =>
    update({ buttons: buttons.map((b, idx) => (idx === i ? { ...b, ...patch } : b)) });

  const handleFile = (file: File | undefined, key: "embedThumbnail" | "embedImage" | "embedFooterIcon") => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => update({ [key]: e.target?.result as string || "" });
    reader.readAsDataURL(file);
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

  const labelStyle = { color: mutedColor, fontSize: "12px", fontWeight: 600, marginBottom: "4px", display: "block" as const };

  const embedColor = value.embedColorEnabled !== false && value.embedColor ? value.embedColor : brandColor;

  const formatTime = () => {
    const d = new Date();
    const h = d.getHours().toString().padStart(2, "0");
    const m = d.getMinutes().toString().padStart(2, "0");
    return `${isAr ? "اليوم الساعة" : "Today at"} ${h}:${m}`;
  };

  return (
    <div className="space-y-3">
      {/* Plain/Embed toggle */}
      <div className="flex items-center justify-between">
        <p className="font-semibold text-sm" style={{ color: textColor }}>
          {isAr ? "تنسيق الرسالة" : "Message Format"}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: mutedColor }}>
            {value.type === "embed" ? "Embed" : isAr ? "نص عادي" : "Plain"}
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
          placeholder={isAr ? "رسالة الإشعار..." : "Notification message..."}
          rows={3}
          style={inputStyle}
          className="resize-none"
        />
      ) : (
        <>
          {/* ─── Visual Embed Preview ─── */}
          <div
            className="rounded-xl overflow-hidden"
            style={{
              background: cardBg,
              border: `1px solid ${borderColor}`,
            }}
          >
            <div className="flex" style={{ minHeight: "100px" }}>
              {/* Color strip */}
              <div
                className="flex-shrink-0"
                style={{
                  width: "4px",
                  background: value.embedColorEnabled === false ? "transparent" : embedColor,
                  borderRadius: "4px 0 0 4px",
                }}
              />

              {/* Main content */}
              <div className="flex-1 p-3 space-y-2">
                {/* Header row: title + thumbnail */}
                <div className="flex gap-3">
                  <div className="flex-1 min-w-0 space-y-1">
                    {value.embedTitle && (
                      <span
                        className="font-semibold truncate block"
                        style={{
                          color: "#00AFF4",
                          fontSize: "16px",
                          lineHeight: "1.2",
                        }}
                      >
                        {value.embedTitle}
                      </span>
                    )}

                    {value.embedDescription && (
                      <p
                        className="text-sm whitespace-pre-wrap"
                        style={{
                          color: isDark ? "#B5B5B8" : "#5A5A5E",
                          lineHeight: "1.4",
                          fontSize: "14px",
                        }}
                      >
                        {value.embedDescription}
                      </p>
                    )}
                  </div>

                  {value.embedThumbnail && (
                    <img
                      src={value.embedThumbnail}
                      alt=""
                      className="flex-shrink-0 rounded-lg object-cover"
                      style={{
                        width: "80px",
                        height: "80px",
                        borderRadius: "8px",
                      }}
                    />
                  )}
                </div>

                {/* Fields */}
                {fields.length > 0 && (
                  <div className="flex flex-wrap gap-2" style={{ marginTop: "4px" }}>
                    {fields.map((field, i) => (
                      <div
                        key={i}
                        style={{
                          flex: field.inline ? "1" : "100%",
                          minWidth: field.inline ? "120px" : "100%",
                        }}
                      >
                        {field.name && (
                          <p
                            className="text-xs font-semibold"
                            style={{ color: textColor, fontSize: "12px", marginBottom: "1px" }}
                          >
                            {field.name}
                          </p>
                        )}
                        {field.value && (
                          <p
                            className="text-sm whitespace-pre-wrap"
                            style={{
                              color: isDark ? "#B5B5B8" : "#5A5A5E",
                              fontSize: "12px",
                              lineHeight: "1.3",
                            }}
                          >
                            {field.value}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Large image */}
                {value.embedImage && (
                  <img
                    src={value.embedImage}
                    alt=""
                    className="w-full rounded-lg object-cover"
                    style={{
                      maxHeight: "200px",
                      borderRadius: "8px",
                      marginTop: "4px",
                    }}
                  />
                )}

                {/* Footer */}
                {(value.embedFooterText || value.embedFooterIcon) && (
                  <div className="flex items-center gap-1.5" style={{ marginTop: "4px" }}>
                    {value.embedFooterIcon && (
                      <img
                        src={value.embedFooterIcon}
                        alt=""
                        className="w-4 h-4 rounded-full object-cover"
                      />
                    )}
                    {value.embedFooterText && (
                      <span className="text-xs" style={{ color: mutedColor, fontSize: "11px" }}>
                        {value.embedFooterText}
                      </span>
                    )}
                    <span style={{ color: mutedColor, fontSize: "11px" }}>
                      • {formatTime()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ─── Buttons preview ─── */}
          {buttons.length > 0 && (
            <div
              className="flex flex-wrap gap-2 px-3 py-2 rounded-xl"
              style={{
                background: cardBg,
                border: `1px solid ${borderColor}`,
              }}
            >
              {buttons.map((btn, i) => {
                const btnBg =
                  btn.style === "primary" ? embedColor :
                  btn.style === "danger" ? "#DA373C" :
                  btn.style === "secondary" ? (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)") :
                  "transparent";
                const btnText =
                  btn.style === "link" ? "#00AFF4" :
                  btn.style === "primary" || btn.style === "danger" ? "#fff" : textColor;
                const btnBorder =
                  btn.style === "link" || !btn.style ? `1px solid ${isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)"}` :
                  "none";
                return (
                  <div
                    key={i}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                    style={{
                      background: btnBg,
                      color: btnText,
                      border: btnBorder,
                      cursor: "default",
                    }}
                  >
                    {btn.emoji && <span>{btn.emoji}</span>}
                    {btn.label || (isAr ? "زر" : "Button")}
                  </div>
                );
              })}
            </div>
          )}

          {/* ─── Edit Controls ─── */}
          <div className="space-y-3">

            {/* Title */}
            <div>
              <span style={labelStyle}>{isAr ? "العنوان" : "Title"}</span>
              <input
                value={value.embedTitle || ""}
                onChange={(e) => update({ embedTitle: e.target.value })}
                placeholder={isAr ? "عنوان الإيمبد" : "Embed title"}
                style={inputStyle}
              />
            </div>

            {/* Description */}
            <div>
              <span style={labelStyle}>{isAr ? "الوصف" : "Description"}</span>
              <textarea
                value={value.embedDescription || ""}
                onChange={(e) => update({ embedDescription: e.target.value })}
                placeholder={isAr ? "وصف الإيمبد..." : "Embed description..."}
                rows={3}
                style={inputStyle}
                className="resize-none"
              />
            </div>

            {/* Color */}
            <div>
              <span style={labelStyle}>{isAr ? "اللون" : "Color"}</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={value.embedColorEnabled === false ? brandColor : (value.embedColor || brandColor)}
                  onChange={(e) => update({ embedColor: e.target.value, embedColorEnabled: true })}
                  className="w-8 h-8 rounded-lg cursor-pointer border-0 flex-shrink-0"
                  style={{ opacity: value.embedColorEnabled === false ? 0.4 : 1 }}
                />
                <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: mutedColor }}>
                  <input
                    type="checkbox"
                    checked={value.embedColorEnabled !== false}
                    onChange={(e) => update({ embedColorEnabled: e.target.checked })}
                  />
                  {isAr ? "إظهار اللون" : "Show color"}
                </label>
              </div>
            </div>

            {/* Images */}
            <div>
              <span style={labelStyle}>{isAr ? "الصور" : "Images"}</span>
              <div className="grid grid-cols-3 gap-2">
                <UploadBox
                  image={value.embedThumbnail}
                  label={isAr ? "صورة مصغرة" : "Thumbnail"}
                  onUpload={() => thumbnailFileRef.current?.click()}
                  onClear={() => update({ embedThumbnail: undefined })}
                  mutedColor={mutedColor}
                  borderColor={borderColor}
                  inputBg={inputBg}
                />
                <UploadBox
                  image={value.embedImage}
                  label={isAr ? "صورة كبيرة" : "Large Image"}
                  onUpload={() => imageFileRef.current?.click()}
                  onClear={() => update({ embedImage: undefined })}
                  mutedColor={mutedColor}
                  borderColor={borderColor}
                  inputBg={inputBg}
                />
                <UploadBox
                  image={value.embedFooterIcon}
                  label={isAr ? "أيقونة التذييل" : "Footer Icon"}
                  onUpload={() => footerIconRef.current?.click()}
                  onClear={() => update({ embedFooterIcon: undefined })}
                  mutedColor={mutedColor}
                  borderColor={borderColor}
                  inputBg={inputBg}
                />
              </div>
              <input ref={thumbnailFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0], "embedThumbnail")} />
              <input ref={imageFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0], "embedImage")} />
              <input ref={footerIconRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0], "embedFooterIcon")} />
            </div>

            {/* Footer text */}
            <div>
              <span style={labelStyle}>{isAr ? "نص التذييل" : "Footer Text"}</span>
              <input
                value={value.embedFooterText || ""}
                onChange={(e) => update({ embedFooterText: e.target.value })}
                placeholder={isAr ? "نص التذييل" : "Footer text"}
                style={inputStyle}
              />
            </div>

            {/* Fields */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span style={labelStyle}>{isAr ? "الحقول" : "Fields"}</span>
                <button onClick={addField} className="flex items-center gap-1 text-xs font-medium" style={{ color: "#00AFF4" }}>
                  <Plus className="w-3 h-3" />
                  {isAr ? "إضافة" : "Add"}
                </button>
              </div>
              {fields.map((field, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 p-2.5 rounded-xl mb-1.5"
                  style={{ background: inputBg, border: `1px solid ${borderColor}` }}
                >
                  <GripVertical className="w-4 h-4 mt-2 flex-shrink-0" style={{ color: mutedColor }} />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        value={field.name}
                        onChange={(e) => updateField(i, { name: e.target.value })}
                        placeholder={isAr ? "اسم الحقل" : "Field name"}
                        style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
                      />
                      <label className="flex items-center gap-1 text-[10px] whitespace-nowrap" style={{ color: mutedColor }}>
                        <input
                          type="checkbox"
                          checked={field.inline}
                          onChange={(e) => updateField(i, { inline: e.target.checked })}
                        />
                        {isAr ? "جنباً" : "Inline"}
                      </label>
                    </div>
                    <input
                      value={field.value}
                      onChange={(e) => updateField(i, { value: e.target.value })}
                      placeholder={isAr ? "قيمة الحقل" : "Field value"}
                      style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
                    />
                  </div>
                  <button onClick={() => removeField(i)} className="p-1.5 rounded-lg hover:bg-red-500/10 mt-1 flex-shrink-0">
                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </div>
              ))}
            </div>

            {/* Buttons */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span style={labelStyle}>
                  {isAr ? "الأزرار" : "Buttons"}
                  <span className="text-[10px] font-normal ml-1.5 opacity-60">
                    ({isAr ? "ترتبط تلقائياً بالستريم" : "auto-linked to stream"})
                  </span>
                </span>
                <button
                  onClick={addButton}
                  className="flex items-center gap-1 text-xs font-medium"
                  style={{ color: "#00AFF4" }}
                  disabled={buttons.length >= 5}
                >
                  <Plus className="w-3 h-3" />
                  {isAr ? "إضافة" : "Add"}
                </button>
              </div>
              {buttons.map((btn, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 p-2.5 rounded-xl mb-1.5"
                  style={{ background: inputBg, border: `1px solid ${borderColor}` }}
                >
                  {/* Emoji */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setEmojiPickerFor(emojiPickerFor === i ? null : i)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-lg"
                      style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", border: `1px solid ${borderColor}` }}
                    >
                      {btn.emoji ? (
                        btn.emoji.includes(":") ? (
                          <img
                            src={`https://cdn.discordapp.com/emojis/${btn.emoji.split(":")[2]?.replace(">", "")}.${btn.emoji.startsWith("<a:") ? "gif" : "png"}?size=32`}
                            className="w-5 h-5"
                            alt=""
                          />
                        ) : (
                          <span>{btn.emoji}</span>
                        )
                      ) : (
                        <Smile className="w-4 h-4" style={{ color: mutedColor }} />
                      )}
                    </button>
                    {emojiPickerFor === i && (
                      <div
                        className="absolute bottom-full left-0 mb-2 z-50"
                        onClick={() => setEmojiPickerFor(null)}
                      >
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            borderRadius: "12px",
                            overflow: "hidden",
                            boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
                          }}
                        >
                          <Picker
                            data={data}
                            onEmojiSelect={(emoji: any) => {
                              const emojiStr = emoji.src
                                ? `:${emoji.name}:${emoji.id}`
                                : emoji.native;
                              updateButton(i, { emoji: emojiStr });
                              setEmojiPickerFor(null);
                            }}
                            theme={isDark ? "dark" : "light"}
                            previewPosition="none"
                            skinTonePosition="none"
                            set="native"
                            maxFrequentRows={2}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Label */}
                  <input
                    value={btn.label}
                    onChange={(e) => updateButton(i, { label: e.target.value })}
                    placeholder={isAr ? "نص الزر" : "Button label"}
                    style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
                  />

                  {/* Style */}
                  <select
                    value={btn.style || "link"}
                    onChange={(e) => updateButton(i, { style: e.target.value as MessageButton["style"] })}
                    style={{ ...inputStyle, padding: "6px 8px", fontSize: "11px", width: "auto", minWidth: "70px", cursor: "pointer" }}
                  >
                    {BUTTON_STYLES.map((s) => (
                      <option key={s.value} value={s.value}>{isAr ? s.labelAr : s.label}</option>
                    ))}
                  </select>

                  <button onClick={() => removeButton(i)} className="p-1.5 rounded-lg hover:bg-red-500/10 flex-shrink-0">
                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </div>
              ))}
            </div>

          </div>
        </>
      )}
    </div>
  );
}

function UploadBox({
  image,
  label,
  onUpload,
  onClear,
  mutedColor,
  borderColor,
  inputBg,
}: {
  image?: string;
  label: string;
  onUpload: () => void;
  onClear: () => void;
  mutedColor: string;
  borderColor: string;
  inputBg: string;
}) {
  return (
    <div
      className="relative rounded-xl overflow-hidden flex items-center justify-center"
      style={{
        aspectRatio: "1",
        background: image ? `url(${image}) center/cover no-repeat` : inputBg,
        border: `1px solid ${borderColor}`,
      }}
    >
      {image ? (
        <>
          <button
            type="button"
            onClick={onClear}
            className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center z-10"
            style={{ background: "rgba(0,0,0,0.6)" }}
          >
            <X className="w-3 h-3 text-white" />
          </button>
          <div
            className="absolute bottom-0 left-0 right-0 text-[9px] text-center py-1 font-medium truncate px-1"
            style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}
          >
            {label}
          </div>
        </>
      ) : (
        <button type="button" onClick={onUpload} className="w-full h-full flex flex-col items-center justify-center gap-1">
          <Upload className="w-4 h-4" style={{ color: mutedColor }} />
          <span className="text-[9px] font-medium" style={{ color: mutedColor }}>{label}</span>
        </button>
      )}
    </div>
  );
}
