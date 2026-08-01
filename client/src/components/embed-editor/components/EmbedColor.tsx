import React from "react";
import { Palette } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ColorPopover } from "./ColorPopover";
interface EmbedColorProps {
  color: string;
  onChange: (color: string) => void;
  isAr: boolean;
}
export function EmbedColor({ color, onChange, isAr }: EmbedColorProps) {
  return (
    <Popover>
      {" "}
      <PopoverTrigger asChild>
        <button
          type="button"
          className="w-8 h-8 rounded-lg border border-white/10 bg-[#2b2d31] hover:bg-white/5 flex items-center justify-center shrink-0 shadow-md text-white transition-all mt-1"
          title={isAr ? "لون الإيمبيد" : "Embed color"}
        >
          <Palette className="w-4 h-4" style={{ color }} />
        </button>
      </PopoverTrigger>{" "}
      <PopoverContent
        className="p-0 border-0 bg-transparent shadow-none"
        align="start"
      >
        {" "}
        <ColorPopover color={color} onChange={onChange} isAr={isAr} />{" "}
      </PopoverContent>{" "}
    </Popover>
  );
}
