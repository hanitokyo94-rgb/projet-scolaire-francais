import React from "react";
import { useParams } from "wouter";
import { Eye, EyeOff, ImageIcon } from "@/components/ui/glass-icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { ImageUrlOrUpload } from "./ImageUrlOrUpload";
import { CharCounter } from "./CharCounter";
import { insertAtCursor } from "../utils";
interface EmbedFooterProps {
  value: { text?: string; iconUrl?: string; showTimestamp?: boolean };
  onChange: (updates: {
    footerText?: string;
    footerIconUrl?: string;
    showTimestamp?: boolean;
  }) => void;
  registerFocus: (
    el: HTMLTextAreaElement | HTMLInputElement,
    setter: (v: string) => void,
  ) => void;
  activeTarget: React.MutableRefObject<{
    el: HTMLTextAreaElement | HTMLInputElement;
    setter: (v: string) => void;
  } | null>;
  max: number;
  isAr: boolean;
  config: any;
}
export function EmbedFooter({
  value,
  onChange,
  registerFocus,
  activeTarget,
  max,
  isAr,
  config,
}: EmbedFooterProps) {
  const { guildId } = useParams<{ guildId?: string }>();
  return (
    <div className="space-y-1.5 border-t border-border pt-3.5 mt-2 flex flex-col gap-2">
      {" "}
      <div className="flex items-center gap-2 group/footer">
        {" "}
        <Popover>
          {" "}
          <PopoverTrigger asChild>
            <div className="w-5 h-5 rounded-full bg-muted flex-shrink-0 cursor-pointer overflow-hidden flex items-center justify-center hover:bg-muted/80 transition-all">
              {value.iconUrl ? (
                <img
                  src={value.iconUrl}
                  alt="footer icon"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-3 h-3 text-muted-foreground/70" />
              )}
            </div>
          </PopoverTrigger>{" "}
          <PopoverContent
            className="p-0 border-0 bg-transparent shadow-none"
            align="start"
          >
            {" "}
            <ImageUrlOrUpload
              value={value.iconUrl || ""}
              onChange={(url) => onChange({ footerIconUrl: url })}
              placeholder={isAr ? "رابط أيقونة الفوتر" : "Footer icon URL..."}
              isAr={isAr}
            />{" "}
          </PopoverContent>{" "}
        </Popover>{" "}
        <input
          type="text"
          value={value.text || ""}
          onChange={(e) => onChange({ footerText: e.target.value })}
          onFocus={(e) =>
            registerFocus(e.target, (v) => onChange({ footerText: v }))
          }
          placeholder={
            config.emptyLabels?.footer || (isAr ? "نص الفوتر" : "Footer text")
          }
          className="flex-1 bg-transparent outline-none text-[11px] text-muted-foreground placeholder:text-muted-foreground/50 font-medium"
        />{" "}
        <div className="opacity-0 group-focus-within/footer:opacity-100 group-hover/footer:opacity-100 transition-opacity flex items-center gap-1.5 select-none">
          {" "}
          <CharCounter value={value.text || ""} max={max} />{" "}
          {config.showTimestampToggle && (
            <button
              type="button"
              onClick={() => onChange({ showTimestamp: !value.showTimestamp })}
              className={`p-1 rounded-[10px] hover:bg-muted transition-all ${value.showTimestamp ? "text-orange-500" : "text-muted-foreground/70"}`}
              title={isAr ? "إظهار/إخفاء التوقيت" : "Toggle timestamp"}
            >
              {" "}
              {value.showTimestamp ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}{" "}
            </button>
          )}{" "}
          <EmojiPicker
              guildId={guildId}
            onSelect={(emoji) => {
              const el = activeTarget.current?.el;
              if (el)
                insertAtCursor(
                  el,
                  el.value,
                  (v) => onChange({ footerText: v }),
                  emoji,
                );
              else onChange({ footerText: (value.text || "") + emoji });
            }}
            isAr={isAr}
            triggerClassName="p-1 border-0 bg-transparent hover:bg-muted rounded-lg"
            placeholderText=" "
          />{" "}
        </div>{" "}
      </div>{" "}
      {value.showTimestamp && (
        <div className="text-[10px] text-muted-foreground/80 font-semibold pl-7 select-none">
          {" "}
          {isAr ? "اليوم في 5:56 م" : "Today at 5:56 PM"}{" "}
        </div>
      )}{" "}
    </div>
  );
}
