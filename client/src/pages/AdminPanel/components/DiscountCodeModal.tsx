import { X } from "lucide-react";
import { Save } from "@/components/ui/glass-icons";
import { DateTimePicker } from "@/components/date-time";
interface DiscountCodeModalProps {
  editingCode: any;
  setEditingCode: (code: any) => void;
  onSave: () => void;
}
export function DiscountCodeModal({
  editingCode,
  setEditingCode,
  onSave,
}: DiscountCodeModalProps) {
  if (!editingCode) return null;
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      {" "}
      <div className="ap-card max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
        {" "}
        <div className="flex items-center justify-between mb-4">
          {" "}
          <h3 className="text-lg font-bold text-[var(--ap-text)]">
            {" "}
            {editingCode.code ? "Edit Discount Code" : "New Discount Code"}{" "}
          </h3>{" "}
          <button onClick={() => setEditingCode(null)}>
            {" "}
            <X
              size={20}
              className="text-[var(--ap-muted)] hover:text-[var(--ap-text)]"
            />{" "}
          </button>{" "}
        </div>{" "}
        <div className="space-y-3">
          {" "}
          <div>
            {" "}
            <label className="text-xs text-[var(--ap-muted)] block mb-1">
              Code
            </label>{" "}
            <input
              type="text"
              className="ap-input w-full uppercase"
              value={editingCode.code}
              onChange={(e) =>
                setEditingCode({
                  ...editingCode,
                  code: e.target.value.toUpperCase(),
                })
              }
              placeholder="SUMMER25"
              maxLength={32}
            />{" "}
          </div>{" "}
          <div className="grid grid-cols-2 gap-3">
            {" "}
            <div>
              {" "}
              <label className="text-xs text-[var(--ap-muted)] block mb-1">
                Type
              </label>{" "}
              <select
                className="ap-input w-full"
                value={editingCode.kind}
                onChange={(e) =>
                  setEditingCode({ ...editingCode, kind: e.target.value })
                }
              >
                {" "}
                <option value="percent">Percent</option>{" "}
                <option value="fixed">Fixed Amount</option>{" "}
              </select>{" "}
            </div>{" "}
            <div>
              {" "}
              <label className="text-xs text-[var(--ap-muted)] block mb-1">
                Value
              </label>{" "}
              <input
                type="number"
                className="ap-input w-full"
                value={editingCode.value}
                onChange={(e) =>
                  setEditingCode({
                    ...editingCode,
                    value: Number(e.target.value),
                  })
                }
              />{" "}
            </div>{" "}
          </div>{" "}
          <div>
            {" "}
            <label className="text-xs text-[var(--ap-muted)] block mb-1">
              Scope
            </label>{" "}
            <select
              className="ap-input w-full"
              value={editingCode.scope}
              onChange={(e) =>
                setEditingCode({ ...editingCode, scope: e.target.value })
              }
            >
              {" "}
              <option value="all">All (Subscription + Top-Up)</option>{" "}
              <option value="subscription">Subscription Only</option>{" "}
              <option value="topup">Top-Up Only</option>{" "}
            </select>{" "}
          </div>{" "}
          <div>
            {" "}
            <label className="text-xs text-[var(--ap-muted)] block mb-1">
              {" "}
              Max Uses (optional){" "}
            </label>{" "}
            <input
              type="number"
              className="ap-input w-full"
              value={editingCode.maxUses ?? ""}
              onChange={(e) =>
                setEditingCode({
                  ...editingCode,
                  maxUses: e.target.value ? Number(e.target.value) : null,
                })
              }
              placeholder="Unlimited"
            />{" "}
          </div>{" "}
          <div className="grid grid-cols-2 gap-3">
            {" "}
            <div>
              {" "}
              <label className="text-xs text-[var(--ap-muted)] block mb-1">
                Starts At
              </label>{" "}
              <DateTimePicker
                value={
                  editingCode.startsAt
                    ? new Date(editingCode.startsAt).toISOString().slice(0, 16)
                    : ""
                }
                onChange={(v) =>
                  setEditingCode({
                    ...editingCode,
                    startsAt: v ? new Date(v).toISOString() : null,
                  })
                }
                placeholder="Not set"
              />{" "}
            </div>{" "}
            <div>
              {" "}
              <label className="text-xs text-[var(--ap-muted)] block mb-1">
                Expires At
              </label>{" "}
              <DateTimePicker
                value={
                  editingCode.expiresAt
                    ? new Date(editingCode.expiresAt).toISOString().slice(0, 16)
                    : ""
                }
                onChange={(v) =>
                  setEditingCode({
                    ...editingCode,
                    expiresAt: v ? new Date(v).toISOString() : null,
                  })
                }
                placeholder="Never"
              />{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex gap-4">
            {" "}
            <label className="flex items-center gap-2 text-xs text-[var(--ap-text)] cursor-pointer">
              {" "}
              <input
                type="checkbox"
                checked={editingCode.oncePerUser}
                onChange={(e) =>
                  setEditingCode({
                    ...editingCode,
                    oncePerUser: e.target.checked,
                  })
                }
              />{" "}
              Once per user{" "}
            </label>{" "}
            <label className="flex items-center gap-2 text-xs text-[var(--ap-text)] cursor-pointer">
              {" "}
              <input
                type="checkbox"
                checked={editingCode.oncePerGuild}
                onChange={(e) =>
                  setEditingCode({
                    ...editingCode,
                    oncePerGuild: e.target.checked,
                  })
                }
              />{" "}
              Once per guild{" "}
            </label>{" "}
            <label className="flex items-center gap-2 text-xs text-[var(--ap-text)] cursor-pointer">
              {" "}
              <input
                type="checkbox"
                checked={editingCode.active}
                onChange={(e) =>
                  setEditingCode({ ...editingCode, active: e.target.checked })
                }
              />{" "}
              Active{" "}
            </label>{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex gap-2 mt-5">
          {" "}
          <button
            onClick={onSave}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-[10px] bg-[hsl(var(--foreground))] text-[hsl(var(--background))] text-sm font-semibold hover:opacity-90 transition-colors"
          >
            {" "}
            <Save size={14} /> Save{" "}
          </button>{" "}
          <button
            onClick={() => setEditingCode(null)}
            className="px-4 py-2 rounded-[10px] bg-white/5 text-[var(--ap-text)] text-sm hover:bg-white/10 transition-colors"
          >
            {" "}
            Cancel{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
