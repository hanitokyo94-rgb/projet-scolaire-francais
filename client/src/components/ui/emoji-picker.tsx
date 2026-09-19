import React, { useState, useEffect, useRef } from "react";
import { Smile } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { Dialog, DialogContent } from "./dialog";
import { EmojiPickerContent } from "./emoji-picker-content"; // Inline Trigger Popover Mode
import { EmojiBadge, parseEmoji } from "./discord-emoji";
export interface EmojiPickerProps {
  guildId?: string;
  onSelect: (emoji: string) => void;
  isAr?: boolean;
  triggerClassName?: string;
  placeholderText?: string;
  /** Current selected emoji value — rendered as its real image/char in the trigger. */
  value?: string;
  align?: "left" | "right";
}
export function EmojiPicker({
  guildId,
  onSelect,
  isAr = false,
  triggerClassName = "",
  placeholderText,
  value,
  align = "right",
}: EmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        buttonRef.current?.contains(e.target as Node) ||
        popoverRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);
  // Render the current emoji (real image for server emojis) when known;
  // fall back to legacy behavior of showing placeholderText as label.
  const current = value ?? (placeholderText && parseEmoji(placeholderText) ? placeholderText : "");
  const parsedCurrent = parseEmoji(current);
  const label = placeholderText || (isAr ? "ايموجي" : "Emoji");
  return (
    <div className="relative inline-block text-right">
      {" "}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white font-medium text-xs border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] transition-all cursor-pointer ${triggerClassName}`}
      >
        {" "}
        {current ? (
          <EmojiBadge value={current} size={18} />
        ) : (
          <Smile className="w-4 h-4 text-orange-500" />
        )}{" "}
        {parsedCurrent ? (
          <span className="truncate max-w-[120px]">:{parsedCurrent.name}:</span>
        ) : (
          !current && <span className="truncate max-w-[120px]">{label}</span>
        )}{" "}
      </button>{" "}
      {open && (
        <div
          ref={popoverRef}
          className="absolute z-50 mt-2 shadow-2xl"
          style={{
            right: align === "right" ? 0 : "auto",
            left: align === "left" ? 0 : "auto",
          }}
        >
          {" "}
          <EmojiPickerContent
            guildId={guildId}
            isAr={isAr}
            onSelect={(e) => {
              onSelect(e);
              setOpen(false);
            }}
          />{" "}
        </div>
      )}{" "}
    </div>
  );
} // Dialog Modal Mode
export interface EmojiPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (emoji: string) => void;
  guildId?: string;
  value?: string;
}
export function EmojiPickerModal({
  open,
  onClose,
  onSelect,
  guildId,
  value,
}: EmojiPickerModalProps) {
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      {" "}
      <DialogContent className="p-0 border-0 bg-transparent shadow-none max-w-fit overflow-visible flex items-center justify-center">
        {" "}
        <EmojiPickerContent
          guildId={guildId}
          isAr={isAr}
          onSelect={(emoji) => {
            onSelect(emoji);
            onClose();
          }}
        />{" "}
      </DialogContent>{" "}
    </Dialog>
  );
}
