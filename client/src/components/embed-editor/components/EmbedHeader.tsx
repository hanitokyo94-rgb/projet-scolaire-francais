import React from "react";
interface EmbedHeaderProps {
  avatarUrl?: string;
  botName: string;
}
import { useAppTheme } from "@/lib/use-app-theme";

export function EmbedHeader({ avatarUrl, botName }: EmbedHeaderProps) {
  const { isDark, colors } = useAppTheme();
  return (
    <div className="flex items-center gap-3 mb-3 select-none">
      {" "}
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt="Avatar"
          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
          style={{ background: isDark ? "#2b2d31" : "#e5e5ea", color: colors.text }}>
          {" "}
          {botName.slice(0, 4).toUpperCase()}{" "}
        </div>
      )}{" "}
      <div className="flex items-center gap-2 min-w-0">
        {" "}
        <span className="text-sm font-semibold truncate min-w-0" style={{ color: colors.text }}>
          {botName}
        </span>{" "}
        <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider shrink-0" style={{ background: isDark ? "#d1d1d6" : "#5f6066", color: isDark ? "#111113" : "#ffffff" }}>
          APP
        </span>{" "}
        <span className="text-[10px] font-medium ml-1 shrink-0 hidden sm:inline" style={{ color: colors.sub }}>
          Today at 5:56 PM
        </span>{" "}
      </div>{" "}
    </div>
  );
}
