import type { ReactNode } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";

// Shared modal shell for the three rule editors: overlay, scroll container,
// title, body, and Cancel/Save footer.
export function RuleModal({ title, icon, onCancel, onSave, children }: {
  title: string;
  icon?: ReactNode;
  onCancel: () => void;
  onSave: () => void;
  children: ReactNode;
}) {
  const { _ } = useTranslation();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/10 p-6 space-y-5" style={{ background: "var(--app-surface)" }}>
        <h3 className="font-bold text-base text-[var(--app-text)] flex items-center gap-2">{icon}{title}</h3>
        <div className="space-y-4">{children}</div>
        <div className="flex justify-end gap-3 pt-3 border-t border-white/5">
          <Button onClick={onCancel} className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-[var(--app-text)] font-semibold cursor-pointer">{_("إلغاء", "Cancel")}</Button>
          <Button onClick={onSave} className="h-9 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer active:scale-95">{_("حفظ", "Save")}</Button>
        </div>
      </div>
    </div>
  );
}

export function FieldGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-bold text-[var(--app-text)]">{label}</label>
      {children}
    </div>
  );
}
