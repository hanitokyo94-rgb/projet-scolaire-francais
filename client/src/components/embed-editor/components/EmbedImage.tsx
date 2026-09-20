import React from "react";
import { ImageIcon } from "@/components/ui/glass-icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ImageUrlOrUpload } from "./ImageUrlOrUpload";
interface EmbedImageProps {
  imageUrl?: string;
  onChange: (url: string) => void;
  isAr: boolean;
}
export function EmbedImage({ imageUrl, onChange, isAr }: EmbedImageProps) {
  return (
    <div className="pt-2 select-none">
      {" "}
      <Popover>
        {" "}
        <PopoverTrigger asChild>
          <div className="rounded-xl border-2 border-dashed border-border bg-muted/40 h-36 flex items-center justify-center cursor-pointer overflow-hidden group hover:border-orange-500/50 transition-all relative">
            {imageUrl ? (
              <img
                src={imageUrl}
                className="w-full h-full object-cover"
                alt="embed gallery"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-muted-foreground/60 group-hover:text-muted-foreground">
                <ImageIcon className="w-6 h-6" />
                <span className="text-[10px] font-bold uppercase">
                  {isAr ? "معرض الصور (Media Gallery)" : "Media Gallery"}
                </span>
              </div>
            )}
          </div>
        </PopoverTrigger>{" "}
        <PopoverContent
          className="p-0 border-0 bg-transparent shadow-none"
          align="center"
        >
          {" "}
          <ImageUrlOrUpload
            value={imageUrl || ""}
            onChange={onChange}
            placeholder={isAr ? "رابط الصورة المعروضة" : "Large Image URL..."}
            isAr={isAr}
          />{" "}
        </PopoverContent>{" "}
      </Popover>{" "}
    </div>
  );
}
