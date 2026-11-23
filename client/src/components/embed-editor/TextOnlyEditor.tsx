import React from "react";
import { MessageSquare } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { EmbedData, EmbedEditorConfig } from "./types";
import { useBotProfile } from "./hooks/useBotProfile";
import { EmbedHeader } from "./components/EmbedHeader";
import { EmbedToolbar } from "./components/EmbedToolbar";
import { CharCounter } from "./components/CharCounter";

/**
 * Text-Only message editor.
 *
 * Renders a standard Discord plain text message without any embed frame,
 * supporting Discord markdown formatting and interactive components underneath.
 */
export function TextOnlyEditor({
  value,
  onChange,
  config,
  children,
}: {
  value: EmbedData;
  onChange: (v: EmbedData) => void;
  config: EmbedEditorConfig;
  children?: React.ReactNode;
}) {
  const { isAr } = config;
  const { isDark, colors } = useAppTheme();
  const botProfile = useBotProfile();

  const activeBotName = botProfile?.name || config.botName || "";
  const activeBotAvatar = botProfile?.avatarUrl || config.botAvatarUrl;

  const contentText = value.content || value.description || "";

  const handleContentChange = (text: string) => {
    onChange({
      ...value,
      mode: "text_only",
      content: text,
      isComponentsV2: false,
    });
  };

  const handlePickPlaceholder = (placeholder: string) => {
    handleContentChange(contentText ? `${contentText} {${placeholder}}` : `{${placeholder}}`);
  };

  return (
    <div
      className="text-only-editor space-y-4 font-sans text-left w-full min-w-0"
      dir={isAr ? "rtl" : "ltr"}
    >
      {/* Placeholders Toolbar */}
      <EmbedToolbar
        isAr={isAr}
        placeholders={config.placeholders}
        onPickPlaceholder={handlePickPlaceholder}
      />

      <div
        className="rounded-2xl border p-3 select-text sm:p-4"
        style={{ background: colors.card, borderColor: colors.border, color: colors.text }}
      >
        {/* Discord Bot Message Header */}
        <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
          <EmbedHeader avatarUrl={activeBotAvatar} botName={activeBotName} />
          <span
            className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider shrink-0 flex items-center gap-1"
            style={{
              background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
              color: colors.sub,
              border: `1px solid ${colors.border}`,
            }}
          >
            <MessageSquare className="w-3 h-3 text-orange-500" />
            {isAr ? "رسالة عادية" : "Plain Message"}
          </span>
        </div>

        {/* Message Content Input */}
        <div className="space-y-2">
          <textarea
            value={contentText}
            onChange={(e) => handleContentChange(e.target.value)}
            rows={5}
            maxLength={2000}
            placeholder={
              isAr
                ? "اكتب نص الرسالة هنا... يدعم تنسيقات ديسكورد (مثل **عريض** أو *مائل* والمنشن)"
                : "Type message content here... Supports Discord markdown (**bold**, *italics*, mentions)"
            }
            className="w-full text-sm leading-relaxed p-3.5 rounded-xl border outline-none resize-y transition-all"
            style={{
              background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.01)",
              borderColor: colors.border,
              color: colors.text,
            }}
          />

          <div className="flex items-center justify-between text-xs px-1">
            <span className="text-[11px] text-muted-foreground">
              {isAr ? "يدعم الرموز التعبيرية والمتغيرات التلقائية" : "Supports emojis & dynamic variables"}
            </span>
            {/* CharCounter takes the raw string (it counts internally) — passing
                a number as `current` left `value` undefined and crashed on
                value.length when the Plain Message mode rendered. */}
            <CharCounter value={contentText} max={2000} />
          </div>

          {/* Interactive Components (Buttons / Select Menus) */}
          {children && (
            <div className="pt-2">
              {children}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
