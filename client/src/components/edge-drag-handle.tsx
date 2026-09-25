/* edge-drag-handle.tsx — the mobile launcher for the Dorx AI Assistant.
   A thin vertical "Edge Drag Handle" glued to the middle of the RIGHT
   screen edge. Drag it LEFT (or just tap it) and the AI chat bottom sheet
   opens (the same iOS-style sheet that rises from the bottom edge and
   settles around mid-screen).

   Spec (per user request):
   • Visible bar: 6px wide × 96px tall, position:fixed, right edge,
     vertically centered (top: 50%).
   • Color: animated gradient looping between orange #ff7a30 and purple
     #b23bff — visible and animating ALL the time, not only on touch.
   • Hit area much larger than the visible shape (44×132px) so grabbing
     it on a phone is easy.
   • While dragging / interacting the handle's opacity increases slightly
     as a visual signal, and the bar follows the finger a little.
   • Vanilla JS only — plain touchstart/touchmove/touchend listeners on
     DOM refs, zero external libraries (no framer-motion here). */
import React, { useEffect, useRef } from "react";

interface EdgeDragHandleProps {
  /** Called when the sheet should open (drag passed threshold / tap). */
  onOpen: () => void;
  /** Accessible label (ar/en). */
  label?: string;
}

/* Interaction tuning */
const OPEN_THRESHOLD = 26; // px of leftward drag that opens the sheet
const FLICK_DISTANCE = 14; // a quick small flick also opens
const FLICK_MAX_MS = 280; // flick must be faster than this
const TAP_MAX_MS = 350; // tap = short touch, barely moved
const MAX_FOLLOW = 40; // how far the bar itself follows the finger

export default function EdgeDragHandle({ onOpen, label }: EdgeDragHandleProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  /* latest onOpen without re-binding listeners */
  const openRef = useRef(onOpen);
  openRef.current = onOpen;

  useEffect(() => {
    const root = rootRef.current;
    const bar = barRef.current;
    if (!root || !bar) return;

    const s = {
      active: false,
      startX: 0,
      startY: 0,
      startTime: 0,
      opened: false,
      moved: false,
    };

    const setInteracting = (on: boolean) => {
      root.classList.toggle("edh-interacting", on);
    };
    const setFollow = (dx: number) => {
      const capped = Math.max(0, Math.min(dx, MAX_FOLLOW));
      bar.style.transform =
        capped > 0 ? `translateX(${-capped}px)` : "translateX(0)";
    };
    const fireOpen = () => {
      setInteracting(false);
      setFollow(0);
      openRef.current();
    };

    /* ── touch (primary, per spec) ───────────────────────────────────── */
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      s.active = true;
      s.startX = t.clientX;
      s.startY = t.clientY;
      s.startTime = Date.now();
      s.opened = false;
      s.moved = false;
      setInteracting(true);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!s.active) return;
      const t = e.touches[0];
      if (!t) return;
      const dx = s.startX - t.clientX; // leftward is positive
      const dy = t.clientY - s.startY;
      if (dx > 6 || Math.abs(dy) > 6) s.moved = true;
      setFollow(dx);
      if (dx >= OPEN_THRESHOLD && !s.opened) {
        s.opened = true;
        fireOpen();
      }
      /* keep the page from scrolling while the finger drags the handle */
      if (e.cancelable) e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!s.active) return;
      s.active = false;
      const t = e.changedTouches[0];
      const dx = s.startX - (t ? t.clientX : s.startX);
      const dt = Date.now() - s.startTime;
      if (!s.opened) {
        const isTap = !s.moved && dt < TAP_MAX_MS;
        const isFlick = dx >= FLICK_DISTANCE && dt <= FLICK_MAX_MS;
        if (isTap || isFlick) {
          fireOpen();
          return;
        }
      }
      setInteracting(false);
      setFollow(0);
    };
    const onTouchCancel = () => {
      s.active = false;
      setInteracting(false);
      setFollow(0);
    };

    /* ── mouse fallback (desktop preview / testing) ──────────────────── */
    const onMouseDown = (e: MouseEvent) => {
      s.active = true;
      s.startX = e.clientX;
      s.startY = e.clientY;
      s.startTime = Date.now();
      s.opened = false;
      s.moved = false;
      setInteracting(true);
      e.preventDefault();
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!s.active) return;
      const dx = s.startX - e.clientX;
      if (dx > 6 || Math.abs(e.clientY - s.startY) > 6) s.moved = true;
      setFollow(dx);
      if (dx >= OPEN_THRESHOLD && !s.opened) {
        s.opened = true;
        fireOpen();
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (!s.active) return;
      s.active = false;
      const dx = s.startX - e.clientX;
      const dt = Date.now() - s.startTime;
      if (!s.opened) {
        const isTap = !s.moved && dt < TAP_MAX_MS;
        const isFlick = dx >= FLICK_DISTANCE && dt <= FLICK_MAX_MS;
        if (isTap || isFlick) {
          fireOpen();
          return;
        }
      }
      setInteracting(false);
      setFollow(0);
    };

    /* ── keyboard accessibility ──────────────────────────────────────── */
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fireOpen();
      }
    };

    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("touchend", onTouchEnd);
    root.addEventListener("touchcancel", onTouchCancel);
    root.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    root.addEventListener("keydown", onKeyDown);
    return () => {
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("touchend", onTouchEnd);
      root.removeEventListener("touchcancel", onTouchCancel);
      root.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      root.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <>
      <style>{EDH_CSS}</style>
      <div
        ref={rootRef}
        className="edh"
        role="button"
        tabIndex={0}
        aria-label={label || "Open AI chat"}
      >
        <div ref={barRef} className="edh-bar" />
      </div>
    </>
  );
}

/* Self-contained styles — scoped by the .edh prefix so nothing leaks.
   The gradient animates forever (background-position loop), the whole
   handle only brightens on interaction. Hit area = .edh (44×132), the
   visible shape = .edh-bar (6×96). */
const EDH_CSS = `
.edh {
  position: fixed;
  top: 50%;
  right: 0;
  transform: translateY(-50%);
  width: 44px;
  height: 132px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  z-index: 100;
  cursor: grab;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
  outline: none;
  opacity: 0.78;
  transition: opacity 0.2s ease;
}
.edh:focus-visible { opacity: 1; }
.edh-interacting {
  opacity: 1;
  cursor: grabbing;
}
.edh-bar {
  width: 6px;
  height: 96px;
  border-radius: 999px 0 0 999px;
  background: linear-gradient(180deg, #ff7a30 0%, #b23bff 50%, #ff7a30 100%);
  background-size: 100% 220%;
  animation: edh-gradient 2.6s ease-in-out infinite;
  box-shadow:
    0 0 12px rgba(255, 122, 48, 0.55),
    0 0 22px rgba(178, 59, 255, 0.4);
  transition: box-shadow 0.2s ease;
  will-change: transform;
}
.edh-interacting .edh-bar {
  box-shadow:
    0 0 18px rgba(255, 122, 48, 0.8),
    0 0 30px rgba(178, 59, 255, 0.65);
}
@keyframes edh-gradient {
  0%   { background-position: 50% 0%; }
  50%  { background-position: 50% 100%; }
  100% { background-position: 50% 0%; }
}
@media (prefers-reduced-motion: reduce) {
  .edh-bar { animation: none; background-position: 50% 50%; }
}
`;
