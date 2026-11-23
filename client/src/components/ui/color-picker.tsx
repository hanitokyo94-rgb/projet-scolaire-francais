/**
 * Shared theme-aware Color Picker (server-management standard).
 *
 * - `ColorPickerPanel`  → the picker card: saturation/hue area (react-colorful),
 *   one-tap Discord preset swatches, hex input, and an eyedropper button when
 *   the browser supports the EyeDropper API.
 * - `ColorPickerButton` → compact swatch trigger + Radix Popover (portal, so it
 *   always opens above modals/pages just like date-time.tsx).
 *
 * Replaces every native `<input type="color">` and the old dark-only
 * ColorPopover so colour picking looks and behaves the same everywhere.
 */
import * as React from "react";
import { HexColorPicker } from "react-colorful";
import { Check, ChevronDown, Pipette } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

const DEFAULT_PRESETS = [
  "#5865F2", // Discord blurple
  "#57F287", // Discord green
  "#FEE75C", // Discord yellow
  "#EB459E", // Discord fuchsia
  "#ED4245", // Discord red
  "#00A8FC", // sky
  "#1ABC9C", // teal
  "#9B59B6", // purple
  "#E67E22", // orange
  "#F1C40F", // gold
  "#99AAB5", // greyple
  "#2C2F33", // dark butler
];

function normalizeHex(raw: string): string | null {
  let v = raw.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(v)) {
    v = v.split("").map((c) => c + c).join("");
  }
  return /^[0-9a-f]{6}$/i.test(v) ? `#${v.toUpperCase()}` : null;
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

export function ColorPickerPanel({
  value,
  onChange,
  presets,
  isAr = false,
}: {
  value: string;
  onChange: (hex: string) => void;
  presets?: string[];
  isAr?: boolean;
}) {
  const { isDark, colors } = useAppTheme();
  const { _ } = useTranslation();
  const [hexInput, setHexInput] = React.useState(value);
  const swatches = presets ?? DEFAULT_PRESETS;

  React.useEffect(() => {
    setHexInput(value);
  }, [value]);

  const commitHex = (raw: string) => {
    setHexInput(raw);
    const norm = normalizeHex(raw);
    if (norm) onChange(norm);
  };

  const pickWithEyedropper = async () => {
    const EyeDropper = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!EyeDropper) return;
    try {
      const result = await new EyeDropper().open();
      if (result?.sRGBHex) onChange(normalizeHex(result.sRGBHex) || result.sRGBHex);
    } catch {
      /* user cancelled */
    }
  };

  const hasEyedropper = typeof window !== "undefined" && "EyeDropper" in window;
  const cardBg = isDark ? "#1e1f22" : "#ffffff";
  const fieldBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";

  return (
    <div
      className="color-picker-root p-3 w-64 rounded-2xl border shadow-2xl space-y-2.5"
      style={{ background: cardBg, borderColor: colors.border }}
      dir={isAr ? "rtl" : "ltr"}
    >
      <HexColorPicker
        color={normalizeHex(value) || "#5865F2"}
        onChange={onChange}
        className="w-full !h-36 shrink-0"
      />

      {/* Preset swatches */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: colors.sub }}>
          {isAr ? "ألوان سريعة" : "Quick colors"}
        </p>
        <div className="grid grid-cols-6 gap-1.5">
          {swatches.map((preset) => {
            const active = preset.toLowerCase() === (normalizeHex(value) || "").toLowerCase();
            return (
              <button
                key={preset}
                type="button"
                title={preset}
                onClick={() => onChange(preset)}
                className="color-swatch w-full aspect-square rounded-[10px] border transition-transform hover:scale-110 flex items-center justify-center"
                style={{
                  background: preset,
                  ["--swatch" as string]: preset,
                  borderColor: isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)",
                  boxShadow: active ? `0 0 0 2px ${colors.text}` : "none",
                } as React.CSSProperties}
              >
                {active && <Check className="w-3 h-3 text-white drop-shadow" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hex + eyedropper */}
      <div className="flex items-center gap-2">
        <div
          className="w-8 h-8 rounded-lg border shrink-0"
          style={{ backgroundColor: value, borderColor: isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)" }}
        />
        <input
          type="text"
          value={hexInput}
          onChange={(e) => commitHex(e.target.value)}
          onBlur={() => setHexInput(normalizeHex(hexInput) || value)}
          placeholder="#5865F2"
          dir="ltr"
          className="flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-xs outline-none uppercase font-bold text-center border"
          style={{
            background: fieldBg,
            borderColor: colors.border,
            color: colors.text,
          }}
        />
        {hasEyedropper && (
          <button
            type="button"
            onClick={pickWithEyedropper}
            title={isAr ? "قط عينة لون من الشاشة" : "Pick color from screen"}
            className="w-8 h-8 rounded-[10px] border flex items-center justify-center shrink-0 transition-colors hover:bg-muted"
            style={{ borderColor: colors.border, color: colors.text }}
          >
            <Pipette className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trigger button + popover                                            */
/* ------------------------------------------------------------------ */

export function ColorPickerButton({
  value,
  onChange,
  disabled,
  className,
  compact = false,
  align = "start",
  title,
  presets,
  isAr = false,
}: {
  value: string;
  onChange: (hex: string) => void;
  disabled?: boolean;
  className?: string;
  /** Hide the hex label and show the swatch only. */
  compact?: boolean;
  align?: "start" | "center" | "end";
  title?: string;
  presets?: string[];
  isAr?: boolean;
}) {
  const { isDark, colors } = useAppTheme();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          title={title}
          className={cn(
            "inline-flex items-center gap-2 rounded-[10px] px-2.5 h-9 border outline-none transition-all",
            disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-muted/60",
            className,
          )}
          style={{
            background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
            borderColor: colors.border,
          }}
        >
          <span
            className="w-5 h-5 rounded-md shrink-0 border"
            style={{
              background: value || "#5865F2",
              borderColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)",
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.2)",
            }}
          />
          {!compact && (
            <span className="text-[11px] font-mono font-bold uppercase min-w-0 truncate" dir="ltr" style={{ color: colors.text }}>
              {value || "#5865F2"}
            </span>
          )}
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" style={{ color: colors.text }} />
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-auto p-0 border-0 bg-transparent shadow-none rounded-2xl overflow-hidden">
        <ColorPickerPanel value={value} onChange={onChange} presets={presets} isAr={isAr} />
      </PopoverContent>
    </Popover>
  );
}
