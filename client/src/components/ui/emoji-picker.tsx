import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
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
  /** Badge-only trigger: never renders the :name: label or fallback text —
   *  for small square triggers where the label would overflow off-button. */
  compact?: boolean;
}

/** Viewport margins kept around the floating picker. */
const EDGE = 10;

/**
 * Computes a fixed position for the picker relative to the trigger, clamped
 * inside the viewport so it can never render off-screen (mobile or desktop).
 * The picker PREFERS opening BELOW the trigger: when the space under the
 * button is short, it shrinks (down to MIN_H) before it ever flips above —
 * it only opens above when the button sits in the very bottom of a short
 * viewport, and centers as a last resort on tiny screens.
 * On narrow viewports the picker is horizontally centered — a sheet-like
 * behavior that always fits — instead of anchored to the trigger edge.
 */
export function computePosition(
  rect: DOMRect,
  align: "left" | "right",
): { top: number; left: number; width: number; height: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(340, vw - EDGE * 2);
  const GAP = 8;
  const DESIRED_H = 430; // full picker height (search + nav + 340 grid + padding)
  const MIN_H = 320; // compact but still fully usable

  // Height that fits into a given space, never shrinking below MIN_H.
  const fit = (space: number) => Math.min(DESIRED_H, Math.max(MIN_H, space));

  let left: number;
  if (vw < 640) {
    left = (vw - width) / 2;
  } else if (align === "right") {
    left = rect.right - width;
  } else {
    left = rect.left;
  }
  left = Math.max(EDGE, Math.min(left, vw - width - EDGE));

  // 1) Below the trigger — shrink to the space under the button first.
  const spaceBelow = vh - EDGE - (rect.bottom + GAP);
  if (spaceBelow >= MIN_H) {
    return { top: rect.bottom + GAP, left, width, height: fit(spaceBelow) };
  }

  // 2) Flip above only when below can't fit even the compact picker.
  const spaceAbove = rect.top - GAP - EDGE;
  if (spaceAbove >= MIN_H) {
    const height = fit(spaceAbove);
    return { top: rect.top - GAP - height, left, width, height };
  }

  // 3) Last resort on tiny viewports: take (almost) the whole height.
  const height = Math.min(DESIRED_H, vh - EDGE * 2);
  return { top: Math.max(EDGE, (vh - height) / 2), left, width, height };
}

export function EmojiPicker({
  guildId,
  onSelect,
  isAr = false,
  triggerClassName = "",
  placeholderText,
  value,
  align = "right",
  compact = false,
}: EmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  // The full-screen click-catcher closes the picker on pointerdown; without
  // this guard the following `click` lands on the just-uncovered trigger and
  // instantly reopens the picker (it could never be closed via its button).
  const reopenGuardUntil = useRef(0);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const update = () => {
      if (buttonRef.current) {
        setPos(computePosition(buttonRef.current.getBoundingClientRect(), align));
      }
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  // Render the current emoji (real image for server emojis) when known;
  // fall back to legacy behavior of showing placeholderText as label.
  const current = value ?? (placeholderText && parseEmoji(placeholderText) ? placeholderText : "");
  const parsedCurrent = parseEmoji(current);
  const label = placeholderText || (isAr ? "ايموجي" : "Emoji");

  const picker = (
    <div
      ref={popoverRef}
      className="fixed z-[61] shadow-2xl [&>div]:!w-full [&>div]:!max-w-none"
      style={{
        top: pos?.top ?? -9999,
        left: pos?.left ?? -9999,
        width: pos?.width,
        visibility: pos ? "visible" : "hidden",
      }}
    >
      <EmojiPickerContent
        guildId={guildId}
        isAr={isAr}
        height={pos?.height}
        onSelect={(e) => {
          onSelect(e);
          setOpen(false);
        }}
      />
    </div>
  );

  return (
    <div className="relative inline-block text-right">
      {" "}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (Date.now() < reopenGuardUntil.current) return;
          setOpen(!open);
        }}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-white font-medium text-xs border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] transition-all cursor-pointer overflow-hidden ${triggerClassName}`}
      >
        {" "}
        {current ? (
          <EmojiBadge value={current} size={18} />
        ) : (
          <Smile className="w-4 h-4 text-orange-500" />
        )}{" "}
        {!compact &&
          (parsedCurrent ? (
            <span className="truncate max-w-[120px]">:{parsedCurrent.name}:</span>
          ) : (
            !current && <span className="truncate max-w-[120px]">{label}</span>
          ))}{" "}
      </button>{" "}
      {open &&
        createPortal(
          <>
            {/* Click-catcher behind the picker — closes it on any outside tap,
                including scrolls/interactions far from the trigger. Clicks
                inside the picker never reach it (picker sits above it), so
                category taps and emoji picks keep the picker open. */}
            <div
              className="fixed inset-0 z-[60]"
              onPointerDown={() => {
                reopenGuardUntil.current = Date.now() + 400;
                setOpen(false);
              }}
              aria-hidden="true"
            />
            {picker}
          </>,
          document.body,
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
      <DialogContent className="p-0 border-0 bg-transparent shadow-none w-[calc(100vw-20px)] max-w-[364px] overflow-visible flex items-center justify-center">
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
