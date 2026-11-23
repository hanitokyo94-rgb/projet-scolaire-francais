import React from "react";
import { EmbedPlaceholder } from "../types";
import { useAppTheme } from "@/lib/use-app-theme";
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
  const { colors } = useAppTheme();
  return (
    <div className="w-[min(16rem,calc(100vw-2rem))] max-h-64 overflow-y-auto rounded-xl border p-1.5"
      style={{ background: colors.card, borderColor: colors.border }}>
      {" "}
      {placeholders.length === 0 && (
        <div className="px-3 py-2 text-xs" style={{ color: colors.sub }}>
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
          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] hover:bg-muted text-left font-sans"
        >
          {" "}
          <code className="text-xs font-bold" style={{ color: colors.text }}>
            {" "}
            {p.value}{" "}
          </code>{" "}
          <span className="text-[10px] font-medium" style={{ color: colors.sub }}>
            {isAr ? p.descAr : p.descEn}
          </span>{" "}
        </button>
      ))}{" "}
    </div>
  );
}
