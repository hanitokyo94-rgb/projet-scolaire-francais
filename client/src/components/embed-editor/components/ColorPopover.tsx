import React, { useState, useEffect } from "react";
import { HexColorPicker } from "react-colorful";
export function ColorPopover({
  color,
  onChange,
  isAr = false,
}: {
  color: string;
  onChange: (c: string) => void;
  isAr?: boolean;
}) {
  const [hexInput, setHexInput] = useState(color);
  useEffect(() => {
    setHexInput(color);
  }, [color]);
  const handleHexChange = (val: string) => {
    setHexInput(val);
    if (/^#[0-9A-F]{6}$/i.test(val)) {
      onChange(val);
    }
  };
  return (
    <div
      className="p-3 w-64 rounded-xl border border-white/10 bg-[#1e1f22] shadow-2xl space-y-3 flex flex-col items-center"
      dir={isAr ? "rtl" : "ltr"}
    >
      {" "}
      <HexColorPicker
        color={color}
        onChange={onChange}
        className="w-full !h-36 shrink-0"
      />{" "}
      <div className="flex items-center gap-2 w-full mt-1">
        {" "}
        <div
          className="w-7 h-7 rounded-lg border border-white/10 shrink-0"
          style={{ backgroundColor: color }}
        />{" "}
        <input
          type="text"
          value={hexInput}
          onChange={(e) => handleHexChange(e.target.value)}
          placeholder="#5865F2"
          className="w-full bg-[#111214] border border-white/5 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none uppercase font-bold text-center"
        />{" "}
      </div>{" "}
    </div>
  );
}
