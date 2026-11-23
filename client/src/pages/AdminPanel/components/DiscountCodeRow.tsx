import { Trash2 } from "@/components/ui/glass-icons";
import { History, Percent } from "@/components/ui/glass-icons";
interface DiscountCodeRowProps {
  code: any;
  onViewRedemptions: (code: string) => void;
  onEdit: (code: any) => void;
  onDelete: (code: string) => void;
}
export function DiscountCodeRow({
  code,
  onViewRedemptions,
  onEdit,
  onDelete,
}: DiscountCodeRowProps) {
  return (
    <div className="ap-card p-4">
      {" "}
      <div className="flex items-start justify-between gap-4">
        {" "}
        <div className="flex items-start gap-3 flex-1">
          {" "}
          <div className="w-10 h-10 flex items-center justify-center shrink-0">
            {" "}
            <Percent size={18} className="text-emerald-400" />{" "}
          </div>{" "}
          <div className="flex-1 min-w-0">
            {" "}
            <div className="flex items-center gap-2 mb-2">
              {" "}
              <code className="text-sm font-mono font-bold text-[var(--ap-text)]">
                {" "}
                {code.code}{" "}
              </code>{" "}
              {!code.active && (
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                  {" "}
                  INACTIVE{" "}
                </span>
              )}{" "}
            </div>{" "}
            <div className="grid grid-cols-3 gap-3 text-xs">
              {" "}
              <div>
                {" "}
                <span className="text-[var(--ap-muted)]">Type</span>{" "}
                <p className="text-[var(--ap-text)] font-semibold">
                  {" "}
                  {code.kind === "percent"
                    ? `${code.value}% off`
                    : `$${code.value} off`}{" "}
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <span className="text-[var(--ap-muted)]">Scope</span>{" "}
                <p className="text-[var(--ap-text)] font-semibold capitalize">
                  {code.scope}
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <span className="text-[var(--ap-muted)]">Uses</span>{" "}
                <p className="text-[var(--ap-text)] font-semibold">
                  {" "}
                  {code.usedCount}{" "}
                  {code.maxUses ? ` / ${code.maxUses}` : " / ∞"}{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            <div className="flex gap-2 mt-2 text-[10px]">
              {" "}
              {code.oncePerUser && (
                <span className="px-1.5 py-0.5 rounded bg-gray-500/10 text-gray-400 border border-gray-500/20">
                  {" "}
                  once/user{" "}
                </span>
              )}{" "}
              {code.oncePerGuild && (
                <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  {" "}
                  once/guild{" "}
                </span>
              )}{" "}
              {code.expiresAt && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  {" "}
                  expires {new Date(code.expiresAt).toLocaleDateString()}{" "}
                </span>
              )}{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex items-center gap-2">
          {" "}
          <button
            onClick={() => onViewRedemptions(code.code)}
            className="p-1.5 text-[var(--ap-muted)] hover:text-[var(--ap-text)] hover:bg-white/5 rounded-[10px] transition-colors"
            title="View redemptions"
          >
            {" "}
            <History size={14} />{" "}
          </button>{" "}
          <button
            onClick={() => onEdit(code)}
            className="px-2 py-1 text-xs rounded-[10px] bg-white/5 text-[var(--ap-text)] hover:bg-white/10 transition-colors"
          >
            {" "}
            Edit{" "}
          </button>{" "}
          <button
            onClick={() => onDelete(code.code)}
            className="p-1 text-red-400 hover:bg-red-500/10 rounded-[10px] transition-colors"
          >
            {" "}
            <Trash2 size={14} />{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
