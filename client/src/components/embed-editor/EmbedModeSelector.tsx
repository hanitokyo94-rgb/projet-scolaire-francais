import React from "react";
import { Check, LayoutTemplate, Sparkles } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";

export type EmbedEditorMode = "classic" | "v2";

const IDENTITY: Record<
  EmbedEditorMode,
  { color: string; soft: string }
> = {
  classic: { color: "#5865F2", soft: "rgba(88,101,242,0.14)" },
  v2: { color: "#F0B232", soft: "rgba(240,178,50,0.16)" },
};

function ModeCard({
  mode,
  active,
  isAr,
  icon,
  title,
  subtitle,
  chips,
  onSelect,
}: {
  mode: EmbedEditorMode;
  active: boolean;
  isAr: boolean;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  chips: string[];
  onSelect: () => void;
}) {
  const { isDark } = useAppTheme();
  const { color, soft } = IDENTITY[mode];

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className="group relative flex-1 min-w-0 text-start rounded-xl px-3 py-2.5 outline-none cursor-pointer transition-all duration-200 active:scale-[0.985] select-none"
      style={{
        border: `1px solid ${active ? color : "transparent"}`,
        boxShadow: active
          ? `0 0 0 1px ${color}, 0 6px 20px -8px ${color}66`
          : `0 0 0 1px ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)"}`,
        background: active
          ? `linear-gradient(135deg, ${soft} 0%, transparent 55%)`
          : isDark
            ? "rgba(255,255,255,0.03)"
            : "rgba(0,0,0,0.02)",
      }}
    >
      {active && (
        <span
          className="absolute flex items-center justify-center rounded-full"
          style={{
            top: -7,
            insetInlineEnd: -6,
            width: 18,
            height: 18,
            background: color,
            boxShadow: `0 2px 8px -2px ${color}99`,
          }}
        >
          <Check className="w-3 h-3" style={{ color: "#fff" }} strokeWidth={3.2} />
        </span>
      )}
      <div className="flex items-center gap-2.5">
        <span
          className="flex items-center justify-center shrink-0 rounded-lg transition-colors"
          style={{
            width: 32,
            height: 32,
            background: active ? color : soft,
            color: active ? "#fff" : color,
          }}
        >
          {icon}
        </span>
        <span className="min-w-0">
          <span
            className="block text-[12px] font-extrabold leading-tight truncate"
            style={{ color: active ? color : undefined }}
          >
            {title}
          </span>
          <span className="block text-[10px] font-medium leading-tight text-zinc-500 truncate">
            {subtitle}
          </span>
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1" dir={isAr ? "rtl" : "ltr"}>
        {chips.map((chip) => (
          <span
            key={chip}
            className="px-1.5 py-0.5 rounded-md text-[9px] font-bold"
            style={{
              background: active ? soft : isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
              color: active ? color : "rgb(113 113 122)",
            }}
          >
            {chip}
          </span>
        ))}
      </div>
    </button>
  );
}

/**
 * Distinctive identity switcher between the Classic embed editor and the
 * Components V2 editor. Rendered above whichever editor is active.
 */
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

  return (
    <div
      className="rounded-2xl border p-2.5 w-full min-w-0"
      style={{ background: colors.card, borderColor: colors.border }}
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <span
          className="text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5"
          style={{ color: colors.sub }}
        >
          <Sparkles className="w-3 h-3" style={{ color: IDENTITY.v2.color }} />
          {isAr ? "نمط الإيمبيد" : "Embed style"}
        </span>
        <span className="text-[9px] font-semibold text-zinc-500 select-none">
          {isAr ? "التبديل ينقل المحتوى تلقائياً" : "Switching carries your content over"}
        </span>
      </div>
      <div className="flex items-stretch gap-2" dir={isAr ? "rtl" : "ltr"}>
        <ModeCard
          mode="classic"
          active={mode === "classic"}
          isAr={isAr}
          icon={<LayoutTemplate className="w-4 h-4" />}
          title={isAr ? "كلاسيكي" : "Classic"}
          subtitle={isAr ? "الشكل التقليدي المألوف" : "The traditional Discord embed"}
          chips={
            isAr ? ["عنوان", "وصف", "حقول", "فوتر"] : ["Title", "Description", "Fields", "Footer"]
          }
          onSelect={() => onChange("classic")}
        />
        <ModeCard
          mode="v2"
          active={mode === "v2"}
          isAr={isAr}
          icon={<Sparkles className="w-4 h-4" />}
          title={isAr ? "Components V2" : "Components V2"}
          subtitle={isAr ? "تخطيط متقدم بحاويات" : "Advanced container layouts"}
          chips={
            isAr ? ["حاويات", "أقسام", "معرض صور"] : ["Containers", "Sections", "Gallery"]
          }
          onSelect={() => onChange("v2")}
        />
      </div>
    </div>
  );
}
