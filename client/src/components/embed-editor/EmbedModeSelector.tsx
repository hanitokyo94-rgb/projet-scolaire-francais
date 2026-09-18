import React, { useEffect, useMemo } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { NucleoIcon } from "@/components/sidebar/nucleoIcons";
import type { EmbedEditorMode } from "./types";

export type { EmbedEditorMode };

/** All 4 message format modes with their Nucleo glass icons. */
const ALL_MODES: {
  id: EmbedEditorMode;
  glassIcon: string;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
}[] = [
  {
    id: "classic",
    glassIcon: "rect-layout-grid",
    labelAr: "إيمبيد عادي",
    labelEn: "Standard Embed",
    descAr: "رسالة إيمبيد كلاسيكية بالحقول والألوان",
    descEn: "Classic embed with fields & color",
  },
  {
    id: "v2",
    glassIcon: "layers",
    labelAr: "Component v2",
    labelEn: "Component v2",
    descAr: "نظام الحاويات والأقسام المتطور",
    descEn: "Modern Container & Sections layout",
  },
  {
    id: "image_only",
    glassIcon: "image",
    labelAr: "صورة فقط",
    labelEn: "Image Only",
    descAr: "عرض صورة فقط بدون إطار إيمبيد",
    descEn: "Direct image display without embed",
  },
  {
    id: "text_only",
    glassIcon: "msgs",
    labelAr: "نص فقط",
    labelEn: "Plain Message",
    descAr: "نص رسالة طبيعي بدون إطار",
    descEn: "Simple text message without embed",
  },
];

export const ALL_MODE_IDS: EmbedEditorMode[] = ALL_MODES.map((m) => m.id);
export const MODE_CLASSIC_V2: EmbedEditorMode[] = ["classic", "v2"];
export const MODE_CLASSIC_ONLY: EmbedEditorMode[] = ["classic"];

export function EmbedModeSelector({
  mode,
  onChange,
  isAr,
  supported,
}: {
  mode: EmbedEditorMode;
  onChange: (mode: EmbedEditorMode) => void;
  isAr: boolean;
  /** Which formats this page/feature actually supports — the dropdown only
   *  lists these. Defaults to all 4 when omitted. */
  supported?: EmbedEditorMode[];
}) {
  const { colors } = useAppTheme();

  const visible = useMemo(() => {
    if (!supported || !supported.length) return ALL_MODES;
    const set = new Set(supported);
    return ALL_MODES.filter((m) => set.has(m.id));
  }, [supported]);

  // Auto-correct a stored mode this page doesn't support (legacy saves etc.)
  useEffect(() => {
    if (visible.length && !visible.some((m) => m.id === mode)) {
      onChange(visible[0].id);
    }
  }, [mode, visible, onChange]);

  const selectOptions: SelectOption[] = visible.map((m) => ({
    value: m.id,
    label: isAr ? m.labelAr : m.labelEn,
    icon: (
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[hsl(var(--brand)/0.08)]">
        <NucleoIcon name={m.glassIcon} size={15} />
      </span>
    ),
  }));

  const current = visible.find((m) => m.id === mode) || visible[0];

  return (
    <div
      className="rounded-2xl border p-3 w-full min-w-0 transition-all"
      style={{ background: colors.card, borderColor: colors.border }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-[hsl(var(--brand)/0.1)] shrink-0">
            <NucleoIcon name="magic-wand-sparkle" size={16} />
          </span>
          <div className="min-w-0">
            <span className="text-xs font-bold block leading-tight" style={{ color: colors.text }}>
              {isAr ? "شكل الرسالة في ديسكورد" : "Discord Message Style"}
            </span>
            <span className="text-[10px] text-muted-foreground block truncate">
              {isAr
                ? "الأنماط المتاحة لهذه الصفحة فقط — التبديل يحفظ محتواك"
                : "Only formats this page supports — switching keeps your content"}
            </span>
          </div>
        </div>

        {/* Dropdown-only selector (سيليكت) */}
        <div className="w-52 sm:w-64 shrink-0">
          <CustomSelect
            value={current?.id}
            onChange={(val) => onChange(val as EmbedEditorMode)}
            options={selectOptions}
            placeholder={isAr ? "اختر النمط..." : "Select style..."}
            searchable={false}
          />
        </div>
      </div>

      {/* Selected mode hint */}
      {current && (
        <div className="mt-2 px-1 text-[11px] text-muted-foreground flex items-center gap-1.5">
          <NucleoIcon name={current.glassIcon} size={13} />
          <span>{isAr ? current.descAr : current.descEn}</span>
        </div>
      )}
    </div>
  );
}
