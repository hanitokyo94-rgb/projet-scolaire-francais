// Streak panel controls — inline editor rendered INSIDE the Components V2
// panel-design editor (as children of EmbedEditor → ContainerV2Editor).
//
// Mirrors the bot renderer exactly (shared/config/streak-defaults →
// splitStreakControls): buttons rows / one select menu / mixed, appended at
// the END of the container. Every control is editable in place:
//   • button label + emoji (EmojiPicker) + color style + visibility toggle
//   • select placeholder + per-option label/description/emoji + toggle
// Click a rendered button, an option row or the select box to open its
// editor card right below the controls.
import { useState } from "react";
import { ChevronDown, Pencil, Plus, RotateCcw } from "lucide-react";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { EmojiBadge } from "@/components/ui/discord-emoji";
import { Switch } from "@/components/ui/switch";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  STREAK_CONTROLS,
  STREAK_CONTROL_KEYS,
  splitStreakControls,
  type StreakControlKey,
  type StreakControlMeta,
  type StreakControlStyle,
} from "@shared/config/streak-defaults";

const SELECT_ID = "__select";

type CustomMap = Partial<Record<StreakControlKey, StreakControlMeta>>;

export interface PanelControlsState {
  style: "buttons" | "select" | "mixed";
  controls: Partial<Record<StreakControlKey, boolean>>;
  custom?: CustomMap;
  selectPlaceholder?: string;
}

interface PanelControlsEditorProps {
  value: PanelControlsState;
  onChange: (patch: Partial<PanelControlsState>) => void;
  brandEmoji: string;
  guildId?: string;
  isAr: boolean;
  readOnly?: boolean;
}

/** Discord button colors per style, for dark and light surfaces. */
function buttonColors(style: StreakControlStyle, isDark: boolean) {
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

export function PanelControlsEditor({
  value,
  onChange,
  brandEmoji,
  guildId,
  isAr,
  readOnly,
}: PanelControlsEditorProps) {
  const { isDark, colors } = useAppTheme();
  const [selected, setSelected] = useState<string | null>(null);

  const { buttons, selects } = splitStreakControls({
    style: value.style,
    controls: value.controls,
  });
  const disabledKeys = STREAK_CONTROL_KEYS.filter(
    (k) => value.controls[k] === false,
  );

  /** Effective appearance = built-in catalogue + per-control overrides. */
  const meta = (k: StreakControlKey): StreakControlMeta & { style: StreakControlStyle } => {
    const over = value.custom?.[k] || {};
    const base = STREAK_CONTROLS[k];
    return {
      label: (over.label ?? "").trim() || base.label,
      emoji: over.emoji || (k === "view" ? brandEmoji : base.emoji),
      desc: (over.desc ?? "").trim() || base.desc,
      style: over.style || base.style,
    };
  };

  const patchMeta = (k: StreakControlKey, patch: Partial<StreakControlMeta>) =>
    onChange({ custom: { ...(value.custom || {}), [k]: { ...(value.custom?.[k] || {}), ...patch } } });
  const resetMeta = (k: StreakControlKey) => {
    const next = { ...(value.custom || {}) };
    delete next[k];
    onChange({ custom: next });
  };
  const toggleControl = (k: StreakControlKey, on: boolean) =>
    onChange({ controls: { ...value.controls, [k]: on } });

  const cardBorder = `1px solid ${colors.border}`;
  const cardBg = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)";
  const subText = colors.sub;

  /** Editor card for one control (button row member or select option). */
  const editorCard = (k: StreakControlKey) => {
    const m = meta(k);
    const on = value.controls[k] !== false;
    const isButton = buttons.includes(k);
    return (
      <div
        dir={isAr ? "rtl" : "ltr"}
        className="rounded-xl p-3 space-y-3"
        style={{ background: cardBg, border: cardBorder }}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="text-[11px] font-bold flex items-center gap-1.5 min-w-0" style={{ color: colors.text }}>
            <EmojiBadge value={m.emoji} size={16} fallback={<span>{STREAK_CONTROLS[k].emoji}</span>} />
            <span className="truncate">{STREAK_CONTROLS[k].label}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-semibold" style={{ color: subText }}>
              {isAr ? "ظاهر في اللوحة" : "Visible on panel"}
            </span>
            <Switch
              checked={on}
              disabled={readOnly}
              onCheckedChange={(v) => toggleControl(k, v)}
              className="data-[state=checked]:bg-[#5865F2] scale-75"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-bold uppercase" style={{ color: subText }}>
              {isAr ? "الإيموجي" : "Emoji"}
            </span>
            <EmojiPicker
              guildId={guildId}
              isAr={isAr}
              value={m.emoji}
              onSelect={(emoji) => {
                if (emoji) patchMeta(k, { emoji });
              }}
              triggerClassName="w-9 h-9 rounded-lg flex items-center justify-center text-lg border transition-all hover:opacity-80 active:scale-95"
              placeholderText={m.emoji}
            />
          </div>
          <div className="flex items-center gap-1.5 min-w-[150px] flex-1">
            <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: subText }}>
              {isAr ? "النص" : "Label"}
            </span>
            <input
              type="text"
              value={m.label}
              maxLength={80}
              disabled={readOnly}
              onChange={(e) => patchMeta(k, { label: e.target.value })}
              className="h-9 min-w-0 flex-1 rounded-lg px-2.5 text-xs outline-none focus:ring-2 focus:ring-ring/20"
              style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: cardBorder, color: colors.text }}
            />
          </div>
          {isButton && (
            <div className="flex items-center gap-1 shrink-0">
              {(["primary", "secondary", "success", "danger"] as StreakControlStyle[]).map((s) => {
                const c = buttonColors(s, isDark);
                const active = m.style === s;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={readOnly}
                    onClick={() => patchMeta(k, { style: s })}
                    title={s}
                    className="w-6 h-6 rounded-[10px] transition-all active:scale-90"
                    style={{
                      background: c.background,
                      outline: active ? `2px solid ${colors.text}` : "none",
                      outlineOffset: 2,
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>

        {!isButton && (
          <div className="flex items-center gap-1.5 min-w-[150px]">
            <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: subText }}>
              {isAr ? "الوصف" : "Desc"}
            </span>
            <input
              type="text"
              value={m.desc}
              maxLength={100}
              disabled={readOnly}
              onChange={(e) => patchMeta(k, { desc: e.target.value })}
              className="h-9 min-w-0 flex-1 rounded-lg px-2.5 text-xs outline-none focus:ring-2 focus:ring-ring/20"
              style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: cardBorder, color: colors.text }}
            />
          </div>
        )}

        {value.custom?.[k] && (
          <button
            type="button"
            disabled={readOnly}
            onClick={() => resetMeta(k)}
            className="h-7 px-2.5 rounded-[10px] text-[10px] font-bold inline-flex items-center gap-1 transition-all active:scale-95"
            style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: subText }}
          >
            <RotateCcw className="w-3 h-3" />
            {isAr ? "استعادة الافتراضي" : "Reset to default"}
          </button>
        )}
      </div>
    );
  };

  /** Editor card for the select menu: placeholder + all option rows. */
  const selectEditorCard = (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="rounded-xl p-3 space-y-3"
      style={{ background: cardBg, border: cardBorder }}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: subText }}>
          {isAr ? "العنوان المؤقت" : "Placeholder"}
        </span>
        <input
          type="text"
          value={value.selectPlaceholder || ""}
          maxLength={100}
          disabled={readOnly}
          placeholder={isAr ? "اختر إجراء…" : "Pick an action…"}
          onChange={(e) => onChange({ selectPlaceholder: e.target.value })}
          className="h-9 min-w-0 flex-1 rounded-lg px-2.5 text-xs outline-none focus:ring-2 focus:ring-ring/20"
          style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: cardBorder, color: colors.text }}
        />
      </div>
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase" style={{ color: subText }}>
          {isAr ? "خيارات القائمة" : "Menu options"}
        </span>
        {STREAK_CONTROL_KEYS.map((k) => {
          const m = meta(k);
          const on = value.controls[k] !== false;
          return (
            <div
              key={k}
              className="rounded-lg px-2 py-2 space-y-1.5"
              style={{
                background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.02)",
                border: cardBorder,
                opacity: on ? 1 : 0.55,
              }}
            >
              {/* line 1 — emoji + label (flexible, never fixed-width) + switch:
                  the switch can no longer be pushed off-screen on phones */}
              <div className="flex items-center gap-2 min-w-0">
                <EmojiPicker
                  guildId={guildId}
                  isAr={isAr}
                  value={m.emoji}
                  onSelect={(emoji) => {
                    if (emoji) patchMeta(k, { emoji });
                  }}
                  triggerClassName="w-8 h-8 rounded-lg flex items-center justify-center text-base border transition-all hover:opacity-80 active:scale-95 shrink-0"
                  placeholderText={m.emoji}
                />
                <input
                  type="text"
                  value={m.label}
                  maxLength={80}
                  disabled={readOnly}
                  onChange={(e) => patchMeta(k, { label: e.target.value })}
                  className="h-8 min-w-0 flex-1 rounded-lg px-2 text-xs outline-none focus:ring-2 focus:ring-ring/20"
                  style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: cardBorder, color: colors.text }}
                />
                <Switch
                  checked={on}
                  disabled={readOnly}
                  onCheckedChange={(v) => toggleControl(k, v)}
                  className="data-[state=checked]:bg-[#5865F2] scale-75 shrink-0 -m-1"
                />
              </div>
              {/* line 2 — description gets the FULL row width on mobile */}
              <input
                type="text"
                value={m.desc}
                maxLength={100}
                disabled={readOnly}
                placeholder={isAr ? "الوصف…" : "Description…"}
                onChange={(e) => patchMeta(k, { desc: e.target.value })}
                className="h-8 w-full rounded-lg px-2 text-xs outline-none focus:ring-2 focus:ring-ring/20"
                style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: cardBorder, color: colors.text }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-2.5 min-w-0" dir="ltr">
      {/* rendered buttons — chunked 5 per row like Discord, click to edit */}
      {chunk(buttons, 5).map((row, rowIdx) => (
        <div key={`row-${rowIdx}`} className="flex flex-wrap gap-2">
          {row.map((bk) => {
            const m = meta(bk);
            const c = buttonColors(m.style, isDark);
            const active = selected === bk;
            return (
              <button
                key={bk}
                type="button"
                disabled={readOnly}
                onClick={() => setSelected(active ? null : bk)}
                className="h-8 px-3.5 max-w-full rounded-[10px] text-[13px] font-medium inline-flex items-center gap-1.5 transition-all hover:brightness-110 active:scale-95"
                style={{
                  background: c.background,
                  color: c.color,
                  outline: active ? `2px solid ${colors.text}` : "none",
                  outlineOffset: 2,
                }}
              >
                <EmojiBadge value={m.emoji} size={16} fallback={<span>{STREAK_CONTROLS[bk].emoji}</span>} />
                <span className="truncate max-w-[160px]">{m.label}</span>
                {!readOnly && <Pencil className="w-2.5 h-2.5 opacity-60" />}
              </button>
            );
          })}
        </div>
      ))}

      {/* rendered select menu — click to edit placeholder + options */}
      {selects.length > 0 && (
        <div className="space-y-2">
          <button
            type="button"
            disabled={readOnly}
            onClick={() => setSelected(selected === SELECT_ID ? null : SELECT_ID)}
            className="w-full h-10 px-3 rounded-[10px] flex items-center justify-between transition-all hover:brightness-110"
            style={{
              background: isDark ? "rgba(0,0,0,0.2)" : "#f2f3f5",
              border: `1px solid ${isDark ? "rgba(255,255,255,0.14)" : "#b8bcc4"}`,
              outline: selected === SELECT_ID ? `2px solid ${colors.text}` : "none",
              outlineOffset: 2,
            }}
          >
            <span className="text-[13px] font-medium truncate" style={{ color: "#949AA4" }}>
              {value.selectPlaceholder?.trim() || (isAr ? "اختر إجراء…" : "Pick an action…")}
            </span>
            <span className="flex items-center gap-1.5">
              {!readOnly && <Pencil className="w-2.5 h-2.5 opacity-60" style={{ color: "#949AA4" }} />}
              <ChevronDown className="w-4 h-4" style={{ color: "#949AA4" }} />
            </span>
          </button>
          {/* options preview — what the user sees when opening the menu */}
          <div
            className="rounded-lg overflow-hidden"
            style={{ border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#dcdee1"}` }}
          >
            {selects.map((k, idx) => {
              const m = meta(k);
              const active = selected === k;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setSelected(active ? null : k)}
                  className="w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors hover:bg-white/5"
                  style={{
                    background: active ? (isDark ? "rgba(88,101,242,0.15)" : "rgba(88,101,242,0.08)") : isDark ? "rgba(0,0,0,0.12)" : "#f2f3f5",
                    borderTop: idx > 0 ? `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#e3e5e8"}` : "none",
                  }}
                >
                  <EmojiBadge value={m.emoji} size={18} fallback={<span>{STREAK_CONTROLS[k].emoji}</span>} />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium truncate" style={{ color: colors.text }}>{m.label}</span>
                    <span className="block text-[11px] truncate" style={{ color: "#949AA4" }}>{m.desc}</span>
                  </span>
                  {!readOnly && <Pencil className="w-2.5 h-2.5 opacity-50 shrink-0 ml-auto" style={{ color: "#949AA4" }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* disabled controls strip — click to edit / re-enable */}
      {disabledKeys.length > 0 && (
        <div className="flex items-center flex-wrap gap-1.5 pt-0.5">
          <span className="text-[10px] font-bold" style={{ color: "#949AA4" }}>
            {isAr ? "معطّلة:" : "Disabled:"}
          </span>
          {disabledKeys.map((k) => (
            <button
              key={k}
              type="button"
              disabled={readOnly}
              onClick={() => setSelected(selected === k ? null : k)}
              className="h-6 px-2 rounded-[10px] text-[10px] font-semibold inline-flex items-center gap-1 transition-all active:scale-95"
              style={{
                background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                color: "#949AA4",
                border: "1px dashed rgba(148,154,164,0.4)",
                outline: selected === k ? `2px solid ${colors.text}` : "none",
                outlineOffset: 1,
              }}
            >
              <Plus className="w-2.5 h-2.5" />
              {STREAK_CONTROLS[k].label}
            </button>
          ))}
        </div>
      )}

      {/* editor card for the current selection */}
      {!readOnly && selected && selected !== SELECT_ID && editorCard(selected as StreakControlKey)}
      {!readOnly && selected === SELECT_ID && selectEditorCard}

      {!buttons.length && !selects.length && (
        <p className="text-[11px] py-1" style={{ color: "#949AA4" }}>
          {isAr ? "جميع الإجراءات معطّلة — فعّل إجراءً واحداً على الأقل" : "All controls are disabled — enable at least one"}
        </p>
      )}
    </div>
  );
}
