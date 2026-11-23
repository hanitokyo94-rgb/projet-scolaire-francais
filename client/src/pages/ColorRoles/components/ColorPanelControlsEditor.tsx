// Color panel controls — inline editor rendered INSIDE the Components V2
// panel-design editor (as children of EmbedEditor → ContainerV2Editor),
// exactly like the Streak panel editor.
//
// Mirrors the sender exactly (shared/config/color-roles-defaults →
// buildColorPanelControls): button rows (5 per row) / one select menu, plus
// the optional reset button, appended AFTER the container. Every control is
// editable in place:
//   • layout switch: buttons ↔ select menu
//   • label grammar: numbering only / name only / emoji only / "1. Name"
//   • per-button label + emoji (EmojiPicker) + color style + reset override
//   • select placeholder + per-option label/description/emoji
// Click a rendered button or option row to open its editor card below.
import { useMemo, useState } from "react";
import { ChevronDown, Pencil, RotateCcw } from "lucide-react";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { EmojiBadge } from "@/components/ui/discord-emoji";
import { Switch } from "@/components/ui/switch";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  buildColorPanelControls,
  type ColorButtonMeta,
  type ColorLabelMode,
} from "@shared/config/color-roles-defaults";
import type { GradientDef } from "../gradient-canvas";

export interface ColorPanelControlsState {
  type: "buttons" | "select";
  labelMode: ColorLabelMode;
  showReset: boolean;
  selectPlaceholder: string;
  custom?: Record<string, ColorButtonMeta>;
}

interface ColorPanelControlsEditorProps {
  value: ColorPanelControlsState;
  onChange: (patch: Partial<ColorPanelControlsState>) => void;
  gradients: GradientDef[];
  guildId?: string;
  isAr: boolean;
  readOnly?: boolean;
}

/** Discord button colors per style, for dark and light surfaces. */
function buttonColors(style: string, isDark: boolean) {
  switch (style) {
    case "primary":
      return { background: "#5865F2", color: "#FFFFFF" };
    case "success":
      return { background: "#248046", color: "#FFFFFF" };
    case "danger":
      return { background: "#DA373C", color: "#FFFFFF" };
    default:
      return isDark
        ? { background: "#4E5058", color: "#FFFFFF" }
        : { background: "#E3E5E8", color: "#2E3338" };
  }
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export function ColorPanelControlsEditor({
  value,
  onChange,
  gradients,
  guildId,
  isAr,
  readOnly,
}: ColorPanelControlsEditorProps) {
  const { isDark, colors } = useAppTheme();
  const [selected, setSelected] = useState<string | null>(null);

  /** Identical shapes to what the server sender / bot will produce. */
  const controls = useMemo(
    () =>
      buildColorPanelControls({
        gradients,
        panel: {
          type: value.type,
          labelMode: value.labelMode,
          showReset: value.showReset,
          selectPlaceholder: value.selectPlaceholder,
          custom: value.custom,
        },
      } as any),
    [gradients, value],
  );

  const metaOf = (i: number): ColorButtonMeta => value.custom?.[String(i)] || {};
  const patchMeta = (i: number, patch: Partial<ColorButtonMeta>) =>
    onChange({
      custom: {
        ...(value.custom || {}),
        [String(i)]: { ...(value.custom?.[String(i)] || {}), ...patch },
      },
    });
  const resetMeta = (i: number) => {
    const next = { ...(value.custom || {}) };
    delete next[String(i)];
    onChange({ custom: next });
  };

  const cardBorder = `1px solid ${colors.border}`;
  const cardBg = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)";
  const inputBg = isDark ? "rgba(0,0,0,0.2)" : "#ffffff";
  const subText = colors.sub;

  /** Editor card for one gradient button / select option. */
  const editorCard = (i: number) => {
    const m = metaOf(i);
    const g = gradients[i];
    const defaultLabel = `${i + 1}. ${g?.name ?? ""}`;
    return (
      <div dir={isAr ? "rtl" : "ltr"} className="rounded-xl p-3 space-y-3" style={{ background: cardBg, border: cardBorder }}>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="text-[11px] font-bold flex items-center gap-1.5 min-w-0" style={{ color: colors.text }}>
            <EmojiBadge value={m.emoji || "🎨"} size={16} fallback={<span>🎨</span>} />
            <span className="truncate">{g?.name ?? `#${i + 1}`}</span>
            <span
              className="w-4 h-4 rounded-full shrink-0"
              style={{ background: `linear-gradient(90deg, ${(g?.colors || ["#5865F2"]).join(", ")})` }}
            />
          </span>
          {value.custom?.[String(i)] && (
            <button
              type="button"
              disabled={readOnly}
              onClick={() => resetMeta(i)}
              className="h-7 px-2.5 rounded-[10px] text-[10px] font-bold inline-flex items-center gap-1 transition-all active:scale-95"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: subText }}
            >
              <RotateCcw className="w-3 h-3" />
              {isAr ? "استعادة الافتراضي" : "Reset to default"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-bold uppercase" style={{ color: subText }}>
              {isAr ? "الإيموجي" : "Emoji"}
            </span>
            <EmojiPicker
              guildId={guildId}
              isAr={isAr}
              value={m.emoji || "🎨"}
              onSelect={(emoji) => {
                if (emoji) patchMeta(i, { emoji });
              }}
              triggerClassName="w-9 h-9 rounded-lg flex items-center justify-center text-lg border transition-all hover:opacity-80 active:scale-95"
              placeholderText={m.emoji || "🎨"}
            />
          </div>
          <div className="flex items-center gap-1.5 min-w-[150px] flex-1">
            <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: subText }}>
              {isAr ? "النص" : "Label"}
            </span>
            <input
              type="text"
              value={m.label ?? ""}
              maxLength={80}
              disabled={readOnly}
              placeholder={value.type === "select" ? defaultLabel.slice(0, 100) : `${i + 1}. ${g?.name ?? ""}`}
              onChange={(e) => patchMeta(i, { label: e.target.value })}
              className="h-9 min-w-0 flex-1 rounded-lg px-2.5 text-xs outline-none focus:ring-2 focus:ring-ring/20"
              style={{ background: inputBg, border: cardBorder, color: colors.text }}
            />
          </div>
        </div>

        {value.type === "select" && (
          <div className="flex items-center gap-1.5 min-w-[150px]">
            <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: subText }}>
              {isAr ? "الوصف" : "Desc"}
            </span>
            <input
              type="text"
              value={m.desc ?? ""}
              maxLength={100}
              disabled={readOnly}
              placeholder={g ? `${g.colors[0]} → ${g.colors[g.colors.length - 1]}` : ""}
              onChange={(e) => patchMeta(i, { desc: e.target.value })}
              className="h-9 min-w-0 flex-1 rounded-lg px-2.5 text-xs outline-none focus:ring-2 focus:ring-ring/20"
              style={{ background: inputBg, border: cardBorder, color: colors.text }}
            />
          </div>
        )}

        {value.type === "buttons" && (
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: subText }}>
              {isAr ? "اللون" : "Style"}
            </span>
            {(["primary", "secondary", "success", "danger"] as const).map((s) => {
              const c = buttonColors(s, isDark);
              const active = (m.style || "secondary") === s;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={readOnly}
                  onClick={() => patchMeta(i, { style: s })}
                  title={s}
                  className="w-6 h-6 rounded-[10px] transition-all active:scale-90"
                  style={{ background: c.background, outline: active ? `2px solid ${colors.text}` : "none", outlineOffset: 2 }}
                />
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2.5 min-w-0" dir="ltr">
      {/* layout + label grammar — all the owner's requested modes */}
      <div dir={isAr ? "rtl" : "ltr"} className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg p-0.5 gap-0.5" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" }}>
          {([
            { v: "buttons", label: isAr ? "أزرار" : "Buttons" },
            { v: "select", label: isAr ? "قائمة منسدلة" : "Select" },
          ] as const).map((o) => (
            <button
              key={o.v}
              type="button"
              disabled={readOnly}
              onClick={() => onChange({ type: o.v })}
              className="h-7 px-2.5 rounded-[10px] text-[11px] font-bold transition-all"
              style={value.type === o.v ? { background: "#5865F2", color: "#fff" } : { color: subText }}
            >
              {o.label}
            </button>
          ))}
        </div>
        {value.type === "buttons" && (
          <div className="inline-flex rounded-lg p-0.5 gap-0.5 flex-wrap" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" }}>
            {([
              { v: "number", label: "1 2 3" },
              { v: "name", label: isAr ? "أسماء" : "Names" },
              { v: "emoji", label: "🎨" },
              { v: "number_name", label: "1. اسم" },
            ] as const).map((o) => (
              <button
                key={o.v}
                type="button"
                disabled={readOnly}
                onClick={() => onChange({ labelMode: o.v })}
                className="h-7 px-2.5 rounded-[10px] text-[11px] font-bold transition-all"
                style={value.labelMode === o.v ? { background: "#5865F2", color: "#fff" } : { color: subText }}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold" style={{ color: subText }} dir={isAr ? "rtl" : "ltr"}>
          <Switch
            checked={value.showReset}
            disabled={readOnly}
            onCheckedChange={(v) => onChange({ showReset: v })}
            className="data-[state=checked]:bg-[#5865F2] scale-75 -m-1"
          />
          {isAr ? "زر الإزالة" : "Reset button"}
        </label>
      </div>

      {/* rendered buttons — chunked 5 per row like Discord, click to edit */}
      {value.type === "buttons" && (
        <>
          {chunk(controls.buttons, 5).map((row, rowIdx) => (
            <div key={`row-${rowIdx}`} className="flex flex-wrap gap-2">
              {row.map((b) => {
                const c = buttonColors(b.style, isDark);
                const active = selected === String(b.index);
                return (
                  <button
                    key={b.customId}
                    type="button"
                    disabled={readOnly}
                    onClick={() => setSelected(active ? null : String(b.index))}
                    className="h-8 px-3.5 max-w-full rounded-[10px] text-[13px] font-medium inline-flex items-center gap-1.5 transition-all hover:brightness-110 active:scale-95"
                    style={{ background: c.background, color: c.color, outline: active ? `2px solid ${colors.text}` : "none", outlineOffset: 2 }}
                  >
                    <EmojiBadge value={b.emoji} size={16} fallback={<span>🎨</span>} />
                    {b.label && <span className="truncate max-w-[150px]">{b.label}</span>}
                    {!readOnly && <Pencil className="w-2.5 h-2.5 opacity-60" />}
                  </button>
                );
              })}
            </div>
          ))}
          {controls.reset && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="h-8 px-3.5 rounded-[10px] text-[13px] font-medium inline-flex items-center gap-1.5"
                style={{ background: "#DA373C", color: "#FFFFFF" }}
              >
                <EmojiBadge value={controls.reset.emoji} size={16} fallback={<span>🗑️</span>} />
                <span>{controls.reset.label}</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* rendered select menu — click to edit placeholder, options editable in list */}
      {value.type === "select" && controls.select && (
        <div className="space-y-2">
          <div
            className="w-full h-10 px-3 rounded-lg flex items-center justify-between"
            style={{
              background: isDark ? "rgba(0,0,0,0.2)" : "#f2f3f5",
              border: `1px solid ${isDark ? "rgba(255,255,255,0.14)" : "#b8bcc4"}`,
            }}
          >
            <span className="text-[13px] font-medium truncate" style={{ color: "#949AA4" }}>
              {value.selectPlaceholder?.trim() || (isAr ? "اختر لونك…" : "Pick your color…")}
            </span>
            <ChevronDown className="w-4 h-4" style={{ color: "#949AA4" }} />
          </div>
          <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#dcdee1"}` }}>
            {controls.select.options.map((o, idx) => {
              const m = metaOf(o.index);
              const active = selected === String(o.index);
              return (
                <button
                  key={o.value}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setSelected(active ? null : String(o.index))}
                  className="w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors hover:bg-white/5"
                  style={{
                    background: active ? (isDark ? "rgba(88,101,242,0.15)" : "rgba(88,101,242,0.08)") : isDark ? "rgba(0,0,0,0.12)" : "#f2f3f5",
                    borderTop: idx > 0 ? `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#e3e5e8"}` : "none",
                  }}
                >
                  <EmojiBadge value={o.emoji} size={18} fallback={<span>🎨</span>} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium truncate" style={{ color: colors.text }}>{o.label}</span>
                    <span className="block text-[11px] truncate" style={{ color: "#949AA4" }}>{o.desc}</span>
                  </span>
                  {!readOnly && <Pencil className="w-2.5 h-2.5 opacity-50 shrink-0" style={{ color: "#949AA4" }} />}
                  {m.label && <span className="text-[9px] font-bold px-1 rounded shrink-0" style={{ background: "rgba(88,101,242,0.2)", color: "#7983F5" }}>✎</span>}
                </button>
              );
            })}
          </div>
          {/* placeholder editor inline */}
          <div className="flex items-center gap-1.5 min-w-[150px]">
            <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: subText }}>
              {isAr ? "العنوان المؤقت" : "Placeholder"}
            </span>
            <input
              type="text"
              value={value.selectPlaceholder || ""}
              maxLength={100}
              disabled={readOnly}
              placeholder={isAr ? "اختر لونك…" : "Pick your color…"}
              onChange={(e) => onChange({ selectPlaceholder: e.target.value })}
              className="h-9 min-w-0 flex-1 rounded-lg px-2.5 text-xs outline-none focus:ring-2 focus:ring-ring/20"
              style={{ background: inputBg, border: cardBorder, color: colors.text }}
            />
          </div>
        </div>
      )}

      {/* editor card for the current selection */}
      {!readOnly && selected !== null && editorCard(parseInt(selected, 10))}
    </div>
  );
}
