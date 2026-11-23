import React from "react";
import { Palette } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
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
  const { colors } = useAppTheme();
  return (
    <Popover>
      {" "}
      <PopoverTrigger asChild>
        <button
          type="button"
          className="w-8 h-8 rounded-[10px] border flex items-center justify-center shrink-0 transition-none mt-1"
          style={{ background: colors.card, borderColor: colors.border }}
          title={isAr ? "لون الإيمبيد" : "Embed color"}
        >
          <Palette className="w-4 h-4" style={{ color }} />
        </button>
      </PopoverTrigger>{" "}
      <PopoverContent
        className="p-0 border-0 bg-transparent shadow-none rounded-2xl overflow-hidden"
        align="start"
      >
        {" "}
        <ColorPopover color={color} onChange={onChange} isAr={isAr} />{" "}
      </PopoverContent>{" "}
    </Popover>
  );
}
