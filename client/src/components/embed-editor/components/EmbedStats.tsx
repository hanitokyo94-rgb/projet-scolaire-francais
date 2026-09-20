import React from "react";

interface EmbedStatsProps {
  calculateTotalSize: () => number;
  max?: number;
}

export function EmbedStats({
  calculateTotalSize,
  max = 6000,
}: EmbedStatsProps) {
  const size = calculateTotalSize();
  const isOver = size > max;

  return (
    <div className="flex justify-end gap-3 mt-3 pr-2 select-none text-[10px] font-bold">
      <span className={isOver ? "text-red-500" : "text-muted-foreground/80"}>
        SIZE {size}/{max}
      </span>
    </div>
  );
}
