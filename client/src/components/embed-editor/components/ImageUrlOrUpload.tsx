import React from "react";
import { useParams } from "wouter";
import { ImageUploader } from "@/components/ui/image-uploader";
import { useAppTheme } from "@/lib/use-app-theme";
export function ImageUrlOrUpload({
  value,
  onChange,
  placeholder = "Image URL...",
  isAr = false,
}: {
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  isAr?: boolean;
}) {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId?: string }>();
  return (
    <div className="p-3.5 w-[min(18rem,calc(100vw-2rem))] space-y-3 rounded-xl border text-left"
      style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
      {" "}
      <p className="text-xs font-bold" style={{ color: colors.text }}>
        {isAr ? "رابط الصورة..." : "Image URL..."}
      </p>{" "}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
        style={{ background: isDark ? "rgba(0,0,0,0.18)" : "rgba(0,0,0,0.04)", borderColor: colors.border, color: colors.text }}
      />{" "}
      <div className="flex items-center justify-center gap-2">
        {" "}
        <span className="h-px bg-border flex-1" />{" "}
        <span className="text-[10px] font-bold text-muted-foreground uppercase">
          {isAr ? "أو" : "or"}
        </span>{" "}
        <span className="h-px bg-border flex-1" />{" "}
      </div>{" "}
      <ImageUploader
        value={value}
        onChange={onChange}
        placeholder={isAr ? "رفع صورة" : "Upload Image"}
        guildId={guildId}
        className="py-3"
      />{" "}
    </div>
  );
}
