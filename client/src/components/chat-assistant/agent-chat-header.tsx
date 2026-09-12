// agent-chat-header.tsx — header CONTROLS for the agent chats.
//
// Per user feedback the standalone floating pill header was REMOVED — the
// conversation title and delete action now live inside the ORIGINAL
// dashboard header (components/app/app-content.tsx), which already shows
// the identity avatar. This module only provides the two building blocks:
//
//   · AgentChatTitleInline — the conversation title rendered as plain
//     header text; clicking it enters inline rename (auto-focused input,
//     Enter/blur saves, Esc cancels). A tiny pencil glyph appears on hover
//     to hint editability.
//   · AgentChatDeleteConfirm — the iOS alert-style confirmation
//     ("حذف المحادثة؟") shown before a delete actually happens.
//
// Used by the dashboard header for BOTH the Admin Agent (/admin?tab=agent)
// and the hidden User Agent (/agent).

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const spring = { type: "spring" as const, stiffness: 420, damping: 32 };

export type AgentChatDeleteLabels = {
  heading: string;
  body: string;
  cancel: string;
  confirm: string;
};

/* ── Inline, click-to-rename conversation title ──────────────────────────
   Blends into the dashboard header: same 13px scale, muted color inherited
   through className. Editing swaps the span for a slim input that inherits
   the header's glass vocabulary (rounded, hairline border). */
export function AgentChatTitleInline({
  title,
  onRename,
  className,
  editHint = "Click to rename",
  ariaLabel = "Rename conversation",
}: {
  title: string;
  onRename: (title: string) => void;
  /** Extra classes for the non-editing span (color etc. from the header). */
  className?: string;
  editHint?: string;
  ariaLabel?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      setDraft(title);
      // Focus + select after the field mounts so typing replaces instantly.
      requestAnimationFrame(() => inputRef.current?.select());
    }
  }, [editing, title]);

  function commit() {
    const next = draft.trim();
    if (next && next !== title) onRename(next);
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
        maxLength={80}
        dir="auto"
        aria-label={ariaLabel}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "h-7 w-44 rounded-lg border border-border/70 bg-background/85 px-2.5 text-[12.5px] font-medium text-foreground outline-none ring-2 ring-foreground/10",
          className,
        )}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      title={editHint}
      aria-label={editHint}
      className={cn(
        "group flex min-w-0 items-center gap-1 rounded-lg px-1 py-0.5 transition-colors hover:bg-foreground/8",
        className,
      )}
    >
      <span className="min-w-0 truncate text-[13px] font-medium" dir="auto">
        {title}
      </span>
      <Pencil className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-60" />
    </button>
  );
}

/* ── iOS alert-style delete confirmation (centered, spring scale-in) ── */
export function AgentChatDeleteConfirm({
  title,
  labels,
  onCancel,
  onConfirm,
}: {
  title: string;
  labels: AgentChatDeleteLabels;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="del-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-[130] bg-black/45 backdrop-blur-[6px]"
        onClick={onCancel}
      >
        <div className="flex h-full items-center justify-center p-4">
          <motion.div
            role="alertdialog"
            aria-modal="true"
            initial={{ scale: 0.88, opacity: 0, y: 14 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 8 }}
            transition={spring}
            onClick={(e) => e.stopPropagation()}
            className="w-[min(360px,100%)] overflow-hidden rounded-[26px] border border-white/12 bg-background/85 p-5 text-center shadow-[0_28px_80px_-16px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
          >
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-500/12 text-red-500">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="text-[16px] font-semibold text-foreground">
              {labels.heading}
            </h3>
            <p className="mt-1.5 line-clamp-2 break-words px-2 text-[13px] font-light leading-relaxed text-muted-foreground">
              {labels.body.replace("{title}", title)}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="h-10 flex-1 rounded-full border border-border/70 bg-muted/40 text-[14px] font-medium text-foreground transition-colors hover:bg-muted"
              >
                {labels.cancel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="h-10 flex-1 rounded-full bg-red-500 text-[14px] font-medium text-white shadow-lg shadow-red-500/25 transition-transform hover:bg-red-500/90 active:scale-95"
              >
                {labels.confirm}
              </button>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
