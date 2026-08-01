import React from "react";
import { EmbedPlaceholder } from "../types";
export function PlaceholderPopover({
  placeholders,
  isAr,
  onPick,
  onClose,
}: {
  placeholders: EmbedPlaceholder[];
  isAr: boolean;
  onPick: (val: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="w-64 max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-[#1e1f22] p-1.5 shadow-2xl">
      {" "}
      {placeholders.length === 0 && (
        <div className="px-3 py-2 text-xs text-white/40">
          {isAr ? "لا يوجد متغيرات" : "No placeholders"}
        </div>
      )}{" "}
      {placeholders.map((p) => (
        <button
          key={p.value}
          onClick={() => {
            onPick(p.value);
            onClose();
          }}
          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-white/5 text-left font-sans"
        >
          {" "}
          <code className="text-xs font-bold text-orange-500">
            {" "}
            {p.value}{" "}
          </code>{" "}
          <span className="text-[10px] text-zinc-400 font-medium">
            {isAr ? p.descAr : p.descEn}
          </span>{" "}
        </button>
      ))}{" "}
    </div>
  );
}
