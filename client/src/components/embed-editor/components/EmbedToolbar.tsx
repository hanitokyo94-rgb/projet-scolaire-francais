import React from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Braces } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { PlaceholderPopover } from "./PlaceholderPopover";
import { EmbedPlaceholder } from "../types";

export function EmbedToolbar({
  isV2,
  isAr,
  placeholders,
  onSetV2,
  onPickPlaceholder,
}: {
  isV2: boolean;
  isAr: boolean;
  placeholders?: EmbedPlaceholder[];
  onSetV2: (v: boolean) => void;
  onPickPlaceholder: (val: string) => void;
}) {
  const { colors } = useAppTheme();
  if (!placeholders?.length) return null;

  return (
    <div className="flex items-center justify-end p-3 rounded-2xl border" style={{ background: colors.card, borderColor: colors.border }}>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="text-xs font-bold gap-1.5 h-8"
          >
            <Braces className="w-3.5 h-3.5" />
            {isAr ? "إدراج متغير" : "Insert placeholder"}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="p-0 border-0 bg-transparent shadow-none"
          align={isAr ? "start" : "end"}
        >
          <PlaceholderPopover
            placeholders={placeholders}
            isAr={isAr}
            onPick={onPickPlaceholder}
            onClose={() => {}}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
