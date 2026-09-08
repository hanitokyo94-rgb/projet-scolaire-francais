import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Smile } from "@/components/ui/glass-icons";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import { MessageButton } from "./types";
export function ButtonsEditor({
  buttons,
  addButton,
  removeButton,
  updateButton,
  setEmojiPickerFor,
  emojiPickerFor,
  isAr,
  isDark,
  inputStyle,
  labelStyle,
  inputBg,
  borderColor,
  mutedColor,
  BUTTON_STYLES,
}: {
  buttons: MessageButton[];
  addButton: () => void;
  removeButton: (i: number) => void;
  updateButton: (i: number, patch: Partial<MessageButton>) => void;
  setEmojiPickerFor: (val: number | null) => void;
  emojiPickerFor: number | null;
  isAr: boolean;
  isDark: boolean;
  inputStyle: any;
  labelStyle: any;
  inputBg: string;
  borderColor: string;
  mutedColor: string;
  BUTTON_STYLES: any[];
}) {
  return (
    <div>
      {" "}
      <div className="flex items-center justify-between mb-1">
        {" "}
        <span style={labelStyle}>
          {" "}
          {isAr ? "الأزرار" : "Buttons"}{" "}
          <span className="text-[10px] font-normal ml-1.5 opacity-60">
            {" "}
            ({isAr ? "ترتبط تلقائياً بالستريم" : "auto-linked to stream"}){" "}
          </span>{" "}
        </span>{" "}
        <button
          onClick={addButton}
          className="flex items-center gap-1 text-xs font-medium"
          style={{ color: "#00AFF4" }}
          disabled={buttons.length >= 5}
        >
          {" "}
          <Plus className="w-3 h-3" /> {isAr ? "إضافة" : "Add"}{" "}
        </button>{" "}
      </div>{" "}
      {buttons.map((btn, i) => (
        <div
          key={i}
          className="flex items-center gap-2 p-2.5 rounded-xl mb-1.5"
          style={{ background: inputBg, border: `1px solid ${borderColor}` }}
        >
          {" "}
          {/* Emoji */}{" "}
          <div className="relative">
            {" "}
            <button
              type="button"
              onClick={() => setEmojiPickerFor(emojiPickerFor === i ? null : i)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-lg"
              style={{
                background: isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.04)",
                border: `1px solid ${borderColor}`,
              }}
            >
              {" "}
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
              )}{" "}
            </button>{" "}
            {emojiPickerFor === i && (
              <div
                className="absolute bottom-full left-0 mb-2 z-50"
                onClick={() => setEmojiPickerFor(null)}
              >
                {" "}
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    borderRadius: "12px",
                    overflow: "hidden",
                    boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
                  }}
                >
                  {" "}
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
                  />{" "}
                </div>{" "}
              </div>
            )}{" "}
          </div>{" "}
          {/* Label */}{" "}
          <input
            value={btn.label}
            onChange={(e) => updateButton(i, { label: e.target.value })}
            placeholder={isAr ? "نص الزر" : "Button label"}
            style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
          />{" "}
          {/* Style */}{" "}
          <select
            value={btn.style || "link"}
            onChange={(e) =>
              updateButton(i, {
                style: e.target.value as MessageButton["style"],
              })
            }
            style={{
              ...inputStyle,
              padding: "6px 8px",
              fontSize: "11px",
              width: "auto",
              minWidth: "70px",
              cursor: "pointer",
            }}
          >
            {" "}
            {BUTTON_STYLES.map((s) => (
              <option key={s.value} value={s.value}>
                {isAr ? s.labelAr : s.label}
              </option>
            ))}{" "}
          </select>{" "}
          <button
            onClick={() => removeButton(i)}
            className="p-1.5 rounded-lg hover:bg-red-500/10 flex-shrink-0"
          >
            {" "}
            <Trash2 className="w-3.5 h-3.5 text-red-400" />{" "}
          </button>{" "}
        </div>
      ))}{" "}
    </div>
  );
}
