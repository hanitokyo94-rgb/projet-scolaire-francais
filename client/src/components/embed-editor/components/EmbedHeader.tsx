import React from "react";
interface EmbedHeaderProps {
  avatarUrl?: string;
  botName: string;
}
export function EmbedHeader({ avatarUrl, botName }: EmbedHeaderProps) {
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
        <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 bg-orange-500">
          {" "}
          {botName.slice(0, 4).toUpperCase()}{" "}
        </div>
      )}{" "}
      <div className="flex items-center gap-2">
        {" "}
        <span className="text-sm font-semibold text-[#F2F3F5]">
          {botName}
        </span>{" "}
        <span className="bg-[#5865F2] text-[9px] text-white px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
          APP
        </span>{" "}
        <span className="text-[10px] text-[#949BA4] font-medium ml-1">
          Today at 5:56 PM
        </span>{" "}
      </div>{" "}
    </div>
  );
}
