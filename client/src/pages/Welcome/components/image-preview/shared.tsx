import React from "react";
import { O } from "../../constants";
export function SelectionFrame({
  rounded = false,
  onResizeDown,
  onResizeUp,
}: {
  rounded?: boolean;
  onResizeDown?: (e: React.PointerEvent) => void;
  onResizeUp?: (e: React.PointerEvent) => void;
}) {
  const corner = "absolute w-2 h-2 bg-white border z-30";
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        inset: -6,
        border: `1.5px solid ${O}`,
        borderRadius: rounded ? "50%" : 6,
      }}
    >
      {" "}
      {/* Corner squares */}{" "}
      <span className={corner} style={{ top: -4, left: -4, borderColor: O }} />{" "}
      <span className={corner} style={{ top: -4, right: -4, borderColor: O }} />{" "}
      <span
        className={corner}
        style={{ bottom: -4, left: -4, borderColor: O }}
      />{" "}
      {onResizeDown ? (
        <span
          className="absolute w-3.5 h-3.5 rounded-sm bg-white border-2 cursor-se-resize pointer-events-auto z-40 touch-none"
          style={{ bottom: -7, right: -7, borderColor: O }}
          onPointerDown={onResizeDown}
          onPointerUp={onResizeUp}
        />
      ) : (
        <span
          className={corner}
          style={{ bottom: -4, right: -4, borderColor: O }}
        />
      )}{" "}
    </div>
  );
}
export function Adjuster({
  label,
  value,
  min,
  max,
  onChange,
  step = 1,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  const safe = isNaN(value) ? min : value;
  const clamp = (v: number) =>
    Math.max(min, Math.min(max, Math.round(v * 100) / 100));
  const handleDec = () => onChange(clamp(safe - step));
  const handleInc = () => onChange(clamp(safe + step));
  return (
    <div className="space-y-2 flex-1">
      {" "}
      <div className="flex items-center justify-between">
        {" "}
        <label className="text-[11px] font-semibold text-muted-foreground select-none">
          {label}
        </label>{" "}
        <div
          className="flex items-center rounded-lg p-0.5 border shrink-0"
          style={{
            background: "hsl(var(--background))",
            borderColor: "hsl(var(--card-border))",
          }}
        >
          {" "}
          <button
            type="button"
            onClick={handleDec}
            className="w-6 h-6 rounded-[10px] flex items-center justify-center text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all select-none"
          >
            {" "}
            -{" "}
          </button>{" "}
          <input
            type="number"
            min={min}
            max={max}
            value={safe}
            onChange={(e) => onChange(clamp(parseFloat(e.target.value) || min))}
            className="w-11 text-center bg-transparent border-0 font-mono text-xs h-6 focus:outline-none focus:ring-0 p-0"
          />{" "}
          <button
            type="button"
            onClick={handleInc}
            className="w-6 h-6 rounded-[10px] flex items-center justify-center text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all select-none"
          >
            {" "}
            +{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={safe}
        onChange={(e) => onChange(clamp(parseFloat(e.target.value)))}
        className="w-full h-1.5 rounded-full cursor-pointer accent-[#ffffff]"
      />{" "}
    </div>
  );
}
export function Inp({ ...props }: any) {
  return (
    <input
      className="w-full h-10 rounded-xl px-3.5 text-sm outline-none transition-all focus:ring-2 focus:ring-[#ffffff]/20 border"
      style={{
        background: "hsl(var(--background))",
        borderColor: "hsl(var(--card-border))",
      }}
      {...props}
    />
  );
}
