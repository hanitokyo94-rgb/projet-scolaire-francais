import React, { useState, useEffect, useRef } from "react";
import { Smile } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { Dialog, DialogContent } from "./dialog";
import { EmojiPickerContent } from "./emoji-picker-content"; // Inline Trigger Popover Mode
export interface EmojiPickerProps {
  guildId?: string;
  onSelect: (emoji: string) => void;
  isAr?: boolean;
  triggerClassName?: string;
  placeholderText?: string;
  align?: "left" | "right";
}
export function EmojiPicker({
  guildId,
  onSelect,
  isAr = false,
  triggerClassName = "",
  placeholderText,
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
        <Smile className="w-4 h-4 text-orange-500" />{" "}
        <span>{placeholderText || (isAr ? "ايموجي" : "Emoji")}</span>{" "}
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
}
export function EmojiPickerModal({
  open,
  onClose,
  onSelect,
  guildId,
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
