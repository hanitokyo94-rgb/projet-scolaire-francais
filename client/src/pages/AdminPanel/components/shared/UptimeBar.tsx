import React from "react";

interface Props {
  uptimePercent?: number;
  history?: { success: boolean; checkedAt: string }[];
}

export function UptimeBar({ uptimePercent = 100, history = [] }: Props) {
  const maxChecks = 20;
  const paddingLength = Math.max(0, maxChecks - history.length);
  const paddedHistory = [
    ...Array(paddingLength).fill({ success: true }),
    ...history.slice(0, maxChecks).reverse(),
  ];

  return (
    <div className="flex flex-col gap-1 w-full max-w-[200px]" dir="ltr">
      <div className="flex gap-0.5 items-center">
        {paddedHistory.map((h, i) => (
          <div
            key={i}
            className={`h-4 w-1.5 rounded-sm transition-all ${
              h.success
                ? "bg-emerald-500/80 hover:bg-emerald-400"
                : "bg-rose-500/80 hover:bg-rose-400"
            }`}
            title={
              h.checkedAt
                ? `Checked at: ${new Date(h.checkedAt).toLocaleTimeString()}`
                : "Seeded online status"
            }
          />
        ))}
      </div>
      <span className="text-[10px] text-[var(--ap-muted)] font-semibold mt-0.5 self-start">
        {uptimePercent}% Uptime
      </span>
    </div>
  );
}
