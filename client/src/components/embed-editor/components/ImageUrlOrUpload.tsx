import React from "react";
import { ImageUploader } from "@/components/ui/image-uploader";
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
  return (
    <div className="p-3.5 w-72 space-y-3 bg-[#1e1f22] border border-white/10 rounded-xl text-left shadow-2xl">
      {" "}
      <p className="text-xs font-bold text-[#dbdee1]">
        {isAr ? "رابط الصورة..." : "Image URL..."}
      </p>{" "}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-[#111214] border border-white/5 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
      />{" "}
      <div className="flex items-center justify-center gap-2">
        {" "}
        <span className="h-[1px] bg-white/10 flex-1" />{" "}
        <span className="text-[10px] font-bold text-muted-foreground uppercase">
          {isAr ? "أو" : "or"}
        </span>{" "}
        <span className="h-[1px] bg-white/10 flex-1" />{" "}
      </div>{" "}
      <ImageUploader
        value={value}
        onChange={onChange}
        placeholder={isAr ? "رفع صورة" : "Upload Image"}
        className="py-3"
      />{" "}
    </div>
  );
}
