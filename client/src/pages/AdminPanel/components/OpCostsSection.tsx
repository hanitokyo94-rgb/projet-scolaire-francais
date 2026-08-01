import { useState } from "react";
import { DollarSign, Save, X, Edit2 } from "lucide-react";
export function OpCostsSection({ costs, api }: { costs: any[]; api: any }) {
  const [editingCost, setEditingCost] = useState<string | null>(null);
  return (
    <div className="ap-card p-5">
      {" "}
      <div className="flex items-center gap-3 mb-4">
        {" "}
        <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
          {" "}
          <DollarSign size={18} className="text-emerald-400" />{" "}
        </div>{" "}
        <div>
          {" "}
          <h3 className="text-base font-bold text-[var(--ap-text)]">
            Operation Base Costs
          </h3>{" "}
          <p className="text-xs text-[var(--ap-muted)]">
            Base USD cost per operation type (before tier multiplier)
          </p>{" "}
        </div>{" "}
      </div>{" "}
      <div className="grid gap-2">
        {" "}
        {costs.map((cost: any) => (
          <div
            key={cost.key}
            className="flex items-center justify-between p-3 rounded-lg bg-white/3"
          >
            {" "}
            <div className="flex-1">
              {" "}
              <code className="text-sm font-mono text-[var(--ap-text)]">
                {cost.key}
              </code>{" "}
              {cost.label && (
                <span className="text-xs text-[var(--ap-muted)] ml-2">
                  — {cost.label}
                </span>
              )}{" "}
            </div>{" "}
            {editingCost === cost.key ? (
              <div className="flex items-center gap-2">
                {" "}
                <input
                  type="number"
                  step="0.000001"
                  className="ap-input w-28 text-xs"
                  defaultValue={cost.costUsd}
                  id={`cost-${cost.key}`}
                  autoFocus
                />{" "}
                <button
                  onClick={() => {
                    const input = document.getElementById(
                      `cost-${cost.key}`,
                    ) as HTMLInputElement;
                    api.updateOpCost.mutate(
                      {
                        key: cost.key,
                        updates: { costUsd: Number(input.value) },
                      },
                      {
                        onSuccess: () => setEditingCost(null),
                        onError: (err: any) => alert(`Failed: ${err.message}`),
                      },
                    );
                  }}
                  className="p-1 text-emerald-400 hover:bg-emerald-500/10 rounded transition-colors"
                >
                  {" "}
                  <Save size={14} />{" "}
                </button>{" "}
                <button
                  onClick={() => setEditingCost(null)}
                  className="p-1 text-[var(--ap-muted)] hover:bg-white/5 rounded transition-colors"
                >
                  {" "}
                  <X size={14} />{" "}
                </button>{" "}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {" "}
                <span className="text-sm font-semibold text-emerald-400">
                  ${cost.costUsd.toFixed(6)}
                </span>{" "}
                <button
                  onClick={() => setEditingCost(cost.key)}
                  className="p-1 text-[var(--ap-muted)] hover:text-[var(--ap-text)] hover:bg-white/5 rounded transition-colors"
                >
                  {" "}
                  <Edit2 size={14} />{" "}
                </button>{" "}
              </div>
            )}{" "}
          </div>
        ))}{" "}
      </div>{" "}
    </div>
  );
}
