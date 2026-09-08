import React from "react";
import { AlertTriangle } from "@/components/ui/glass-icons";
interface Props {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
}
export function ConfirmDialog({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = "تأكيد الحذف",
  cancelText = "إلغاء",
}: Props) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      {" "}
      <div className="ap-card w-full max-w-md p-6 space-y-4 border border-rose-500/20 shadow-2xl bg-[var(--ap-surface)] animate-in zoom-in-95 duration-200">
        {" "}
        <div className="flex items-center gap-3 text-rose-400">
          {" "}
          <div className="p-2 bg-rose-500/10 rounded-lg">
            {" "}
            <AlertTriangle size={20} />{" "}
          </div>{" "}
          <h3 className="text-base font-semibold text-[var(--ap-text)]">
            {title}
          </h3>{" "}
        </div>{" "}
        <p className="text-sm text-[var(--ap-muted)] leading-relaxed">
          {" "}
          {message}{" "}
        </p>{" "}
        <div className="flex justify-end gap-3 pt-2">
          {" "}
          <button
            className="px-4 py-2 text-xs font-semibold text-[var(--ap-text)] bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition"
            onClick={onCancel}
          >
            {" "}
            {cancelText}{" "}
          </button>{" "}
          <button
            className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-500 transition"
            onClick={onConfirm}
          >
            {" "}
            {confirmText}{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
