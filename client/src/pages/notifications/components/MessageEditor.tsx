import { useState, useRef, useEffect } from "react";
import { Switch } from "@/components/ui/switch";
import { ProLockedControl } from "@/components/dashboard";
import {
  MessageConfig,
  MessageButton,
  EmbedField,
} from "./message-editor/types";
import { UploadBox } from "./message-editor/UploadBox";
import { EmbedFields } from "./message-editor/EmbedFields";
import { ButtonsEditor } from "./message-editor/ButtonsEditor";
import { EmbedPreview } from "./message-editor/EmbedPreview";
export type { MessageConfig };
interface Props {
  value: MessageConfig;
  onChange: (cfg: MessageConfig) => void;
  brandColor: string;
  isDark: boolean;
  lang?: string;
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
export default function MessageEditor({
  value,
  onChange,
  brandColor,
  isDark,
  lang = "en",
  embedLocked = false,
}: Props) {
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
  const update = (patch: Partial<MessageConfig>) =>
    onChange({ ...value, ...patch });
  // Free plan: demote an existing embed message to plain once (after plan load).
  useEffect(() => {
    if (embedLocked && value.type === "embed") {
      onChange({ ...value, type: "plain" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedLocked]);
  const addField = () =>
    update({ fields: [...fields, { name: "", value: "", inline: false }] });
  const removeField = (i: number) =>
    update({ fields: fields.filter((_, idx) => idx !== i) });
  const updateField = (i: number, patch: Partial<EmbedField>) =>
    update({
      fields: fields.map((f, idx) => (idx === i ? { ...f, ...patch } : f)),
    });
  const addButton = () =>
    update({ buttons: [...buttons, { label: "", emoji: "", style: "link" }] });
  const removeButton = (i: number) =>
    update({ buttons: buttons.filter((_, idx) => idx !== i) });
  const updateButton = (i: number, patch: Partial<MessageButton>) =>
    update({
      buttons: buttons.map((b, idx) => (idx === i ? { ...b, ...patch } : b)),
    });
  const handleFile = (
    file: File | undefined,
    key: "embedThumbnail" | "embedImage" | "embedFooterIcon",
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) =>
      update({ [key]: (e.target?.result as string) || "" });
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
  const labelStyle = {
    color: mutedColor,
    fontSize: "12px",
    fontWeight: 600,
    marginBottom: "4px",
    display: "block" as const,
  };
  const embedColor =
    value.embedColorEnabled !== false && value.embedColor
      ? value.embedColor
      : brandColor;
  const formatTime = () => {
    const d = new Date();
    const h = d.getHours().toString().padStart(2, "0");
    const m = d.getMinutes().toString().padStart(2, "0");
    return `${isAr ? "اليوم الساعة" : "Today at"} ${h}:${m}`;
  };
  return (
    <div className="space-y-3">
      {" "}
      {/* Plain/Embed toggle */}{" "}
      <div className="flex items-center justify-between">
        {" "}
        <p className="font-semibold text-sm" style={{ color: textColor }}>
          {" "}
          {isAr ? "تنسيق الرسالة" : "Message Format"}{" "}
        </p>{" "}
        <div className="flex items-center gap-2">
          {" "}
          <span className="text-xs" style={{ color: mutedColor }}>
            {" "}
            {value.type === "embed" ? "Embed" : isAr ? "نص عادي" : "Plain"}{" "}
          </span>{" "}
          <ProLockedControl
            locked={embedLocked}
            feature={isAr ? "تنسيق إيمبد مخصص للإشعار" : "Custom embed notification format"}
          >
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
        <>
          {" "}
          <EmbedPreview
            value={value}
            fields={fields}
            buttons={buttons}
            isDark={isDark}
            cardBg={cardBg}
            borderColor={borderColor}
            embedColor={embedColor}
            formatTime={formatTime}
            textColor={textColor}
            mutedColor={mutedColor}
          />{" "}
          {/* ─── Edit Controls ─── */}{" "}
          <div className="space-y-3">
            {" "}
            {/* Title */}{" "}
            <div>
              {" "}
              <span style={labelStyle}>{isAr ? "العنوان" : "Title"}</span>{" "}
              <input
                value={value.embedTitle || ""}
                onChange={(e) => update({ embedTitle: e.target.value })}
                placeholder={isAr ? "عنوان الإيمبد" : "Embed title"}
                style={inputStyle}
              />{" "}
            </div>{" "}
            {/* Description */}{" "}
            <div>
              {" "}
              <span style={labelStyle}>
                {isAr ? "الوصف" : "Description"}
              </span>{" "}
              <textarea
                value={value.embedDescription || ""}
                onChange={(e) => update({ embedDescription: e.target.value })}
                placeholder={isAr ? "وصف الإيمبد..." : "Embed description..."}
                rows={3}
                style={inputStyle}
                className="resize-none"
              />{" "}
            </div>{" "}
            {/* Color */}{" "}
            <div>
              {" "}
              <span style={labelStyle}>{isAr ? "اللون" : "Color"}</span>{" "}
              <div className="flex items-center gap-2">
                {" "}
                <input
                  type="color"
                  value={
                    value.embedColorEnabled === false
                      ? brandColor
                      : value.embedColor || brandColor
                  }
                  onChange={(e) =>
                    update({
                      embedColor: e.target.value,
                      embedColorEnabled: true,
                    })
                  }
                  className="w-8 h-8 rounded-lg cursor-pointer border-0 flex-shrink-0"
                  style={{
                    opacity: value.embedColorEnabled === false ? 0.4 : 1,
                  }}
                />{" "}
                <label
                  className="flex items-center gap-1.5 text-xs cursor-pointer"
                  style={{ color: mutedColor }}
                >
                  {" "}
                  <input
                    type="checkbox"
                    checked={value.embedColorEnabled !== false}
                    onChange={(e) =>
                      update({ embedColorEnabled: e.target.checked })
                    }
                  />{" "}
                  {isAr ? "إظهار اللون" : "Show color"}{" "}
                </label>{" "}
              </div>{" "}
            </div>{" "}
            {/* Images */}{" "}
            <div>
              {" "}
              <span style={labelStyle}>{isAr ? "الصور" : "Images"}</span>{" "}
              <div className="grid grid-cols-3 gap-2">
                {" "}
                <UploadBox
                  image={value.embedThumbnail}
                  label={isAr ? "صورة مصغرة" : "Thumbnail"}
                  onUpload={() => thumbnailFileRef.current?.click()}
                  onClear={() => update({ embedThumbnail: undefined })}
                  mutedColor={mutedColor}
                  borderColor={borderColor}
                  inputBg={inputBg}
                />{" "}
                <UploadBox
                  image={value.embedImage}
                  label={isAr ? "صورة كبيرة" : "Large Image"}
                  onUpload={() => imageFileRef.current?.click()}
                  onClear={() => update({ embedImage: undefined })}
                  mutedColor={mutedColor}
                  borderColor={borderColor}
                  inputBg={inputBg}
                />{" "}
                <UploadBox
                  image={value.embedFooterIcon}
                  label={isAr ? "أيقونة التذييل" : "Footer Icon"}
                  onUpload={() => footerIconRef.current?.click()}
                  onClear={() => update({ embedFooterIcon: undefined })}
                  mutedColor={mutedColor}
                  borderColor={borderColor}
                  inputBg={inputBg}
                />{" "}
              </div>{" "}
              <input
                ref={thumbnailFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleFile(e.target.files?.[0], "embedThumbnail")
                }
              />{" "}
              <input
                ref={imageFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0], "embedImage")}
              />{" "}
              <input
                ref={footerIconRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleFile(e.target.files?.[0], "embedFooterIcon")
                }
              />{" "}
            </div>{" "}
            {/* Footer text */}{" "}
            <div>
              {" "}
              <span style={labelStyle}>
                {isAr ? "نص التذييل" : "Footer Text"}
              </span>{" "}
              <input
                value={value.embedFooterText || ""}
                onChange={(e) => update({ embedFooterText: e.target.value })}
                placeholder={isAr ? "نص التذييل" : "Footer text"}
                style={inputStyle}
              />{" "}
            </div>{" "}
            {/* Fields */}{" "}
            <EmbedFields
              fields={fields}
              addField={addField}
              removeField={removeField}
              updateField={updateField}
              isAr={isAr}
              inputStyle={inputStyle}
              labelStyle={labelStyle}
              inputBg={inputBg}
              borderColor={borderColor}
              mutedColor={mutedColor}
            />{" "}
            {/* Buttons */}{" "}
            <ButtonsEditor
              buttons={buttons}
              addButton={addButton}
              removeButton={removeButton}
              updateButton={updateButton}
              setEmojiPickerFor={setEmojiPickerFor}
              emojiPickerFor={emojiPickerFor}
              isAr={isAr}
              isDark={isDark}
              inputStyle={inputStyle}
              labelStyle={labelStyle}
              inputBg={inputBg}
              borderColor={borderColor}
              mutedColor={mutedColor}
              BUTTON_STYLES={BUTTON_STYLES}
            />{" "}
          </div>{" "}
        </>
      )}{" "}
    </div>
  );
}
