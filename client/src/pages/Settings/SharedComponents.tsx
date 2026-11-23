import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
export const cl = (isDark: boolean, light: string, dark: string) =>
  isDark ? dark : light;
export const ACCENT = "#ffffff";
export function ToggleSwitch({
  enabled,
  onChange,
  isDark,
}: {
  enabled: boolean;
  onChange: (v: boolean) => void;
  isDark: boolean;
}) {
  // Monochrome iOS-style toggle — NO color. On: white track in dark theme,
  // black track in light theme; the thumb always flips to the contrast color.
  // Medium-slim proportions (44×26 track, 22 thumb) instead of the chunky
  // 51×31 default.
  const onTrack = isDark ? "#FFFFFF" : "#000000";
  const offTrack = cl(isDark, "#E9E9EA", "#39393D");
  const thumbOn = isDark ? "#0A0A0A" : "#FFFFFF";
  return (
    <button
      onClick={() => onChange(!enabled)}
      className="relative w-[44px] h-[26px] rounded-full shrink-0 transition-colors duration-200"
      style={{ background: enabled ? onTrack : offTrack }}
      aria-pressed={enabled}
    >
      {" "}
      <motion.div
        className="absolute top-[2px] left-[2px] w-[22px] h-[22px] rounded-full shadow-sm"
        style={{ background: enabled ? thumbOn : "#FFFFFF" }}
        animate={{ x: enabled ? 18 : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      />{" "}
    </button>
  );
}
export function ColorSwatch({
  color,
  selected,
  onClick,
  custom,
  isDark,
}: {
  color?: string;
  selected: boolean;
  onClick: () => void;
  custom?: boolean;
  isDark: boolean;
}) {
  if (custom) {
    return (
      <div className="flex items-center gap-1.5">
        {" "}
        <button
          onClick={onClick}
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          style={{
            background:
              "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
            border: selected ? "2px solid #ffffff" : "2px solid transparent",
            boxShadow: selected ? "0 0 0 3px rgba(0,107,255,0.2)" : "none",
          }}
        >
          {" "}
          <span
            className="bg-white/80 rounded-full w-4 h-4 flex items-center justify-center text-[8px] font-bold"
            style={{ color: "#3A3A3C" }}
          >
            +
          </span>{" "}
        </button>{" "}
        <input
          type="text"
          defaultValue="#000000"
          className="w-[72px] h-7 rounded-lg text-xs px-2 outline-none border font-mono"
          style={{
            borderColor: cl(isDark, "#D1D1D6", "#48484A"),
            background: cl(isDark, "#F5F5F7", "#2C2C2E"),
            color: cl(isDark, "#3A3A3C", "#EBEBF0"),
          }}
        />{" "}
      </div>
    );
  }
  return (
    <button
      onClick={onClick}
      className="w-7 h-7 rounded-full shrink-0 transition-transform hover:scale-110 active:scale-95"
      style={{
        background: color,
        border: selected ? `2px solid ${ACCENT}` : "2px solid transparent",
        boxShadow: selected ? `0 0 0 3px ${ACCENT}33` : "none",
      }}
    />
  );
}
export function ThemeCard({
  label,
  preview,
  selected,
  onClick,
  isDark,
}: {
  label: string;
  preview: React.ReactNode;
  selected: boolean;
  onClick: () => void;
  isDark: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="relative flex-1 rounded-[10px] overflow-hidden border-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
      style={{
        borderColor: selected ? ACCENT : cl(isDark, "#E5E5EA", "#38383A"),
        boxShadow: selected ? "0 0 0 3px rgba(232,56,13,0.15)" : "none",
      }}
    >
      {" "}
      {selected && (
        <div
          className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center z-10"
          style={{ background: ACCENT }}
        >
          {" "}
          {/* White accent circle → the check itself must be dark to be seen */}
          <Check className="w-3 h-3" style={{ color: "#000000" }} />{" "}
        </div>
      )}{" "}
      <div className="p-2.5 pb-1.5">{preview}</div>{" "}
      <div
        className="text-[11px] font-medium text-center pb-2"
        style={{ color: cl(isDark, "#3A3A3C", "#EBEBF0") }}
      >
        {label}
      </div>{" "}
    </button>
  );
}
export function FontToggle({
  label,
  selected,
  onClick,
  isDark,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  isDark: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="flex-1 py-2 rounded-[10px] text-xs font-medium transition-all active:scale-95"
      style={{
        background: selected ? ACCENT : cl(isDark, "#F2F2F7", "#3A3A3C"),
        color: selected ? "#000000" : cl(isDark, "#3A3A3C", "#EBEBF0"),
        fontSize: "15px",
      }}
    >
      {" "}
      {label}{" "}
    </button>
  );
}
export function Divider({ isDark }: { isDark: boolean }) {
  return (
    <div
      className="h-px my-4"
      style={{ background: cl(isDark, "#E5E5EA", "#38383A") }}
    />
  );
}
export function SectionLabel({
  title,
  subtitle,
  isDark,
}: {
  title: string;
  subtitle?: string;
  isDark: boolean;
}) {
  return (
    <div className="mb-2.5">
      {" "}
      <div
        className="text-[13px] font-semibold"
        style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
      >
        {title}
      </div>{" "}
      {subtitle && (
        <div className="text-[11px] mt-0.5" style={{ color: "#8E8E93" }}>
          {subtitle}
        </div>
      )}{" "}
    </div>
  );
}
export function Dropdown({
  value,
  options,
  icon,
  onChange,
  isDark,
}: {
  value: string;
  options: { value: string; label: string }[];
  icon?: React.ReactNode;
  onChange: (v: string) => void;
  isDark: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <div className="relative">
      {" "}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-sm transition-colors"
        style={{
          background: cl(isDark, "#F2F2F7", "#3A3A3C"),
          color: cl(isDark, "#1C1C1E", "#FFFFFF"),
        }}
      >
        {" "}
        <span className="flex items-center gap-2 text-[13px]">
          {" "}
          {icon}
          {selected?.label || value}{" "}
        </span>{" "}
        <motion.div
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.15 }}
        >
          {" "}
          <ChevronDown className="w-4 h-4" style={{ color: "#8E8E93" }} />{" "}
        </motion.div>{" "}
      </button>{" "}
      <AnimatePresence>
        {" "}
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute top-full left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-20 shadow-lg"
            style={{
              background: cl(isDark, "#FFFFFF", "#2C2C2E"),
              border: `1px solid ${cl(isDark, "#E5E5EA", "#38383A")}`,
              boxShadow: "0 8px 30px rgba(0,0,0,0.08)",
            }}
          >
            {" "}
            {options.map((opt) => (
              <button
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className="w-full text-left px-3.5 py-2.5 text-[13px] transition-colors"
                style={{
                  color: cl(isDark, "#1C1C1E", "#FFFFFF"),
                  fontWeight: opt.value === value ? 600 : 400,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = cl(
                    isDark,
                    "#F2F2F7",
                    "#3A3A3C",
                  );
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "transparent";
                }}
              >
                {" "}
                {opt.label}{" "}
              </button>
            ))}{" "}
          </motion.div>
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
