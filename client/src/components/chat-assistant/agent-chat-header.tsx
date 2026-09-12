// agent-chat-header.tsx — floating conversation header for the agent chats.
//
// Sits above the transcript as a frosted-glass pill (iOS 26 language):
//   · left  — new-chat button (plus in a glass circle)
//   · center — the conversation TITLE; clicking it reveals inline rename
//     (auto-focused field, Enter/blur saves, Esc cancels) — the little
//     pencil glyph hints editability on hover
//   · right — delete-conversation button (trash, red hover) with an iOS
//     alert-style confirm sheet ("حذف المحادثة؟") before actually deleting
//
// Used by BOTH the Admin Agent console (/admin?tab=agent) and the hidden
// User Agent (/agent) so the two stay visually identical.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";

const spring = { type: "spring" as const, stiffness: 420, damping: 32 };

function CircleButton({
  onClick,
  label,
  danger,
  children,
  disabled,
}: {
  onClick: () => void;
  label: string;
  danger?: boolean;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background/60 text-muted-foreground backdrop-blur-xl transition-all",
        danger
          ? "hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-500"
          : "hover:border-border hover:bg-muted hover:text-foreground",
        disabled && "pointer-events-none opacity-40",
      )}
    >
      {children}
    </button>
  );
}

/* iOS alert-style delete confirmation (centered, spring scale-in). */
function DeleteConfirm({
  title,
  onCancel,
  onConfirm,
}: {
  title: string;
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
            <h3 className="text-[16px] font-semibold text-foreground">حذف المحادثة؟</h3>
            <p className="mt-1.5 line-clamp-2 break-words px-2 text-[13px] font-light leading-relaxed text-muted-foreground">
              سيتم حذف «{title}» نهائياً ولا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="h-10 flex-1 rounded-full border border-border/70 bg-muted/40 text-[14px] font-medium text-foreground transition-colors hover:bg-muted"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="h-10 flex-1 rounded-full bg-red-500 text-[14px] font-medium text-white shadow-lg shadow-red-500/25 transition-transform hover:bg-red-500/90 active:scale-95"
              >
                حذف
              </button>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}

export function AgentChatHeader({
  title,
  onRename,
  onDelete,
  onNewChat,
  busy,
}: {
  title: string;
  onRename: (title: string) => void;
  onDelete: () => void;
  onNewChat: () => void;
  busy?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const [confirming, setConfirming] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      setDraft(title);
      // Focus after the field mounts.
      requestAnimationFrame(() => inputRef.current?.select());
    }
  }, [editing, title]);

  function commit() {
    const next = draft.trim();
    if (next && next !== title) onRename(next);
    setEditing(false);
  }

  return (
    <div className="flex items-center gap-2 rounded-full border border-border/60 bg-background/55 py-1.5 pl-1.5 pr-1.5 shadow-lg shadow-black/5 backdrop-blur-xl">
      <CircleButton onClick={onNewChat} label="محادثة جديدة" disabled={busy}>
        <Plus className="h-4 w-4" />
      </CircleButton>

      <div className="min-w-0 flex-1 px-1">
        {editing ? (
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") setEditing(false);
              }}
              maxLength={80}
              dir="auto"
              className="h-8 w-full rounded-full border border-border/70 bg-background/80 px-3 text-[13.5px] font-medium text-foreground outline-none ring-2 ring-foreground/10"
              aria-label="إعادة تسمية المحادثة"
            />
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="إلغاء التعديل"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={commit}
              aria-label="حفظ العنوان"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-transform active:scale-95"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="group flex h-8 w-full min-w-0 items-center justify-center gap-1.5 rounded-full px-2 transition-colors hover:bg-foreground/5"
            title="اضغط لتغيير عنوان المحادثة"
          >
            <span className="min-w-0 truncate text-[13.5px] font-medium text-foreground" dir="auto">
              {title}
            </span>
            <Pencil className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-70" />
          </button>
        )}
      </div>

      <CircleButton onClick={() => setConfirming(true)} label="حذف المحادثة" danger disabled={busy}>
        <Trash2 className="h-4 w-4" />
      </CircleButton>

      {confirming ? (
        <DeleteConfirm
          title={title}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            onDelete();
          }}
        />
      ) : null}
    </div>
  );
}
