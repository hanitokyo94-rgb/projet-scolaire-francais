import { BRAND_ORANGE } from "@/lib/brand";
import type { AppColors } from "@/lib/use-app-theme";
export function XpSlider({
  label,
  icon: Icon,
  value,
  min: minVal,
  max: maxVal,
  onChange,
  colors,
  isDark,
}: {
  label: string;
  icon: any;
  value: { min: number; max: number; cooldown: number };
  min: number;
  max: number;
  onChange: (v: any) => void;
  colors: AppColors;
  isDark: boolean;
}) {
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const inputStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  return (
    <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
      {" "}
      <div className="flex items-center gap-3">
        {" "}
        <div
          className="p-2 rounded-xl"
          style={{
            background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)",
          }}
        >
          {" "}
          <Icon className="w-4 h-4" style={{ color: BRAND_ORANGE }} />{" "}
        </div>{" "}
        <span className="font-medium text-sm">{label}</span>{" "}
      </div>{" "}
      <div className="grid grid-cols-3 gap-3">
        {" "}
        <div className="space-y-1">
          {" "}
          <label
            className="text-[10px] uppercase tracking-widest"
            style={{ color: colors.sub }}
          >
            XP Min
          </label>{" "}
          <input
            type="number"
            min={0}
            max={value.max}
            value={value.min}
            onChange={(e) => onChange({ ...value, min: +e.target.value })}
            className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center"
            style={inputStyle}
          />{" "}
        </div>{" "}
        <div className="space-y-1">
          {" "}
          <label
            className="text-[10px] uppercase tracking-widest"
            style={{ color: colors.sub }}
          >
            XP Max
          </label>{" "}
          <input
            type="number"
            min={value.min}
            max={maxVal}
            value={value.max}
            onChange={(e) => onChange({ ...value, max: +e.target.value })}
            className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center"
            style={inputStyle}
          />{" "}
        </div>{" "}
        <div className="space-y-1">
          {" "}
          <label
            className="text-[10px] uppercase tracking-widest"
            style={{ color: colors.sub }}
          >
            Cooldown (s)
          </label>{" "}
          <input
            type="number"
            min={0}
            value={value.cooldown}
            onChange={(e) => onChange({ ...value, cooldown: +e.target.value })}
            className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center"
            style={inputStyle}
          />{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
