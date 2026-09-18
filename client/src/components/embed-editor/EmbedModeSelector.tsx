import React from "react";
import { Check, LayoutTemplate, Sparkles, Image as ImageIcon, MessageSquare } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import type { EmbedEditorMode } from "./types";

export type { EmbedEditorMode };

interface ModeDef {
  id: EmbedEditorMode;
  icon: React.ReactNode;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
}

const MODES: ModeDef[] = [
  {
    id: "classic",
    icon: <LayoutTemplate className="w-4 h-4" />,
    labelAr: "إيمبيد عادي",
    labelEn: "Standard Embed",
    descAr: "رسالة إيمبيد كلاسيكية بالحقول والألوان",
    descEn: "Classic embed with fields & color",
  },
  {
    id: "v2",
    icon: <Sparkles className="w-4 h-4" />,
    labelAr: "إيمبيد v2 (Component v2)",
    labelEn: "Component v2",
    descAr: "نظام الحاويات والأقسام المتطور",
    descEn: "Modern Container & Sections layout",
  },
  {
    id: "image_only",
    icon: <ImageIcon className="w-4 h-4" />,
    labelAr: "صورة فقط",
    labelEn: "Image Only",
    descAr: "عرض صورة فقط بدون إطار إيمبيد",
    descEn: "Direct image display without embed",
  },
  {
    id: "text_only",
    icon: <MessageSquare className="w-4 h-4" />,
    labelAr: "نص فقط (Plain Text)",
    labelEn: "Plain Message",
    descAr: "نص رسالة طبيعي بدون إطار",
    descEn: "Simple text message without embed",
  },
];

export function EmbedModeSelector({
  mode,
  onChange,
  isAr,
}: {
  mode: EmbedEditorMode;
  onChange: (mode: EmbedEditorMode) => void;
  isAr: boolean;
}) {
  const { isDark, colors } = useAppTheme();

  const selectOptions: SelectOption[] = MODES.map((m) => ({
    value: m.id,
    label: isAr ? m.labelAr : m.labelEn,
    icon: m.icon,
  }));

  return (
    <div
      className="rounded-2xl border p-3 w-full min-w-0 transition-all space-y-3"
      style={{ background: colors.card, borderColor: colors.border }}
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg flex items-center justify-center bg-emerald-500/10 text-emerald-500">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <div>
            <span className="text-xs font-bold block leading-tight" style={{ color: colors.text }}>
              {isAr ? "تحديد شكل الرسالة" : "Message Format & Style"}
            </span>
            <span className="text-[10px] text-muted-foreground block">
              {isAr ? "التبديل ينقل المحتوى تلقائياً دون فقدانه" : "Switching automatically carries over your content"}
            </span>
          </div>
        </div>

        {/* Dropdown Select Menu (سيليكت) */}
        <div className="w-48 sm:w-56 shrink-0">
          <CustomSelect
            value={mode}
            onChange={(val) => onChange(val as EmbedEditorMode)}
            options={selectOptions}
            placeholder={isAr ? "اختر النمط..." : "Select style..."}
            searchable={false}
          />
        </div>
      </div>

      {/* Segmented Choice Buttons (أزرار الاختيار) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" dir={isAr ? "rtl" : "ltr"}>
        {MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-pressed={active}
              className="relative flex flex-col items-start p-2.5 rounded-xl border transition-all text-start outline-none cursor-pointer group"
              style={{
                borderColor: active ? "#10b981" : colors.border,
                background: active
                  ? isDark
                    ? "rgba(16,185,129,0.08)"
                    : "rgba(16,185,129,0.04)"
                  : isDark
                  ? "rgba(255,255,255,0.02)"
                  : "rgba(0,0,0,0.01)",
              }}
            >
              {active && (
                <span className="absolute top-2 inset-inline-end-2 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              )}

              <div className="flex items-center gap-2 mb-1">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                  style={{
                    background: active
                      ? "rgba(16,185,129,0.2)"
                      : isDark
                      ? "rgba(255,255,255,0.05)"
                      : "rgba(0,0,0,0.04)",
                    color: active ? "#10b981" : colors.sub,
                  }}
                >
                  {item.icon}
                </span>
                <span
                  className="text-xs font-bold leading-tight"
                  style={{ color: active ? "#10b981" : colors.text }}
                >
                  {isAr ? item.labelAr : item.labelEn}
                </span>
              </div>

              <span className="text-[10px] text-muted-foreground line-clamp-1 leading-normal">
                {isAr ? item.descAr : item.descEn}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
