import { EmbedField, MessageButton } from "./types";
import { EmojiText, EmojiBadge } from "@/components/ui/discord-emoji";
export function EmbedPreview({
  value,
  fields,
  buttons,
  isDark,
  cardBg,
  borderColor,
  embedColor,
  formatTime,
  textColor,
  mutedColor,
}: {
  value: any;
  fields: EmbedField[];
  buttons: MessageButton[];
  isDark: boolean;
  cardBg: string;
  borderColor: string;
  embedColor: string;
  formatTime: () => string;
  textColor: string;
  mutedColor: string;
}) {
  return (
    <>
      {" "}
      {/* ─── Visual Embed Preview ─── */}{" "}
      <div
        className="rounded-xl overflow-hidden"
        style={{ background: cardBg, border: `1px solid ${borderColor}` }}
      >
        {" "}
        <div className="flex" style={{ minHeight: "100px" }}>
          {" "}
          {/* Color strip */}{" "}
          <div
            className="flex-shrink-0"
            style={{
              width: "4px",
              background:
                value.embedColorEnabled === false ? "transparent" : embedColor,
              borderRadius: "4px 0 0 4px",
            }}
          />{" "}
          {/* Main content */}{" "}
          <div className="flex-1 p-3 space-y-2">
            {" "}
            {/* Header row: title + thumbnail */}{" "}
            <div className="flex gap-3">
              {" "}
              <div className="flex-1 min-w-0 space-y-1">
                {" "}
                {value.embedTitle && (
                  <span
                    className="font-semibold truncate block"
                    style={{
                      color: "#00AFF4",
                      fontSize: "16px",
                      lineHeight: "1.2",
                    }}
                  >
                    {" "}
                    <EmojiText text={value.embedTitle} size={16} />{" "}
                  </span>
                )}{" "}
                {value.embedDescription && (
                  <p
                    className="text-sm whitespace-pre-wrap"
                    style={{
                      color: isDark ? "#B5B5B8" : "#5A5A5E",
                      lineHeight: "1.4",
                      fontSize: "14px",
                    }}
                  >
                    {" "}
                    <EmojiText text={value.embedDescription} size={14} />{" "}
                  </p>
                )}{" "}
              </div>{" "}
              {value.embedThumbnail && (
                <img
                  src={value.embedThumbnail}
                  alt=""
                  className="flex-shrink-0 rounded-lg object-cover"
                  style={{ width: "80px", height: "80px", borderRadius: "8px" }}
                />
              )}{" "}
            </div>{" "}
            {/* Fields */}{" "}
            {fields.length > 0 && (
              <div
                className="flex flex-wrap gap-2"
                style={{ marginTop: "4px" }}
              >
                {" "}
                {fields.map((field, i) => (
                  <div
                    key={i}
                    style={{
                      flex: field.inline ? "1" : "100%",
                      minWidth: field.inline ? "120px" : "100%",
                    }}
                  >
                    {" "}
                    {field.name && (
                      <p
                        className="text-xs font-semibold"
                        style={{
                          color: textColor,
                          fontSize: "12px",
                          marginBottom: "1px",
                        }}
                      >
                        {" "}
                        <EmojiText text={field.name} size={12} />{" "}
                      </p>
                    )}{" "}
                    {field.value && (
                      <p
                        className="text-sm whitespace-pre-wrap"
                        style={{
                          color: isDark ? "#B5B5B8" : "#5A5A5E",
                          fontSize: "12px",
                          lineHeight: "1.3",
                        }}
                      >
                        {" "}
                        <EmojiText text={field.value} size={12} />{" "}
                      </p>
                    )}{" "}
                  </div>
                ))}{" "}
              </div>
            )}{" "}
            {/* Large image */}{" "}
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
            )}{" "}
            {/* Footer */}{" "}
            {(value.embedFooterText || value.embedFooterIcon) && (
              <div
                className="flex items-center gap-1.5"
                style={{ marginTop: "4px" }}
              >
                {" "}
                {value.embedFooterIcon && (
                  <img
                    src={value.embedFooterIcon}
                    alt=""
                    className="w-4 h-4 rounded-full object-cover"
                  />
                )}{" "}
                {value.embedFooterText && (
                  <span
                    className="text-xs"
                    style={{ color: mutedColor, fontSize: "11px" }}
                  >
                    {" "}
                    <EmojiText text={value.embedFooterText} size={11} />{" "}
                  </span>
                )}{" "}
                <span style={{ color: mutedColor, fontSize: "11px" }}>
                  {" "}
                  • {formatTime()}{" "}
                </span>{" "}
              </div>
            )}{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {/* ─── Buttons preview ─── */}{" "}
      {buttons.length > 0 && (
        <div
          className="flex flex-wrap gap-2 px-3 py-2 rounded-xl"
          style={{ background: cardBg, border: `1px solid ${borderColor}` }}
        >
          {" "}
          {buttons.map((btn, i) => {
            const btnBg =
              btn.style === "primary"
                ? embedColor
                : btn.style === "danger"
                  ? "#DA373C"
                  : btn.style === "secondary"
                    ? isDark
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(0,0,0,0.06)"
                    : "transparent";
            const btnText =
              btn.style === "link"
                ? "#00AFF4"
                : btn.style === "primary" || btn.style === "danger"
                  ? "#fff"
                  : textColor;
            const btnBorder =
              btn.style === "link" || !btn.style
                ? `1px solid ${isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)"}`
                : "none";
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
                {" "}
                {btn.emoji && <EmojiBadge value={btn.emoji} size={15} />} {btn.label}{" "}
              </div>
            );
          })}{" "}
        </div>
      )}{" "}
    </>
  );
}
