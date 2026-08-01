import { useState } from "react";
import { TrendingUp, Save, X, Edit2 } from "lucide-react";
export function ModelTiersSection({
  tiers,
  models,
  api,
}: {
  tiers: any[];
  models: any[];
  api: any;
}) {
  const [editingTier, setEditingTier] = useState<string | null>(null);
  return (
    <div className="ap-card p-5">
      {" "}
      <div className="flex items-center gap-3 mb-4">
        {" "}
        <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
          {" "}
          <TrendingUp size={18} className="text-purple-400" />{" "}
        </div>{" "}
        <div>
          {" "}
          <h3 className="text-base font-bold text-[var(--ap-text)]">
            Model Cost Tiers
          </h3>{" "}
          <p className="text-xs text-[var(--ap-muted)]">
            Multipliers applied to base cost based on model tier
          </p>{" "}
        </div>{" "}
      </div>{" "}
      <div className="grid gap-3">
        {" "}
        {tiers.map((tier: any) => (
          <div key={tier.tier} className="p-4 rounded-lg bg-white/3 space-y-3">
            {" "}
            <div className="flex items-center justify-between">
              {" "}
              <div className="flex-1">
                {" "}
                <code className="text-sm font-mono text-[var(--ap-text)]">
                  {tier.tier}
                </code>{" "}
                {tier.label && (
                  <span className="text-xs text-[var(--ap-muted)] ml-2">
                    — {tier.label}
                  </span>
                )}{" "}
              </div>{" "}
              {editingTier === tier.tier ? (
                <div className="flex items-center gap-2">
                  {" "}
                  <input
                    type="number"
                    step="0.1"
                    className="ap-input w-20 text-xs"
                    defaultValue={tier.multiplier}
                    id={`tier-${tier.tier}`}
                  />{" "}
                  <button
                    onClick={() => {
                      const input = document.getElementById(
                        `tier-${tier.tier}`,
                      ) as HTMLInputElement;
                      const primarySelect = document.getElementById(
                        `tier-primary-${tier.tier}`,
                      ) as HTMLSelectElement;
                      const fallbackSelect = document.getElementById(
                        `tier-fallback-${tier.tier}`,
                      ) as HTMLSelectElement;
                      api.updateModelTier.mutate(
                        {
                          tier: tier.tier,
                          updates: {
                            multiplier: Number(input.value),
                            primaryModelId: primarySelect.value || null,
                            fallbackModelId: fallbackSelect.value || null,
                          },
                        },
                        {
                          onSuccess: () => setEditingTier(null),
                          onError: (err: any) =>
                            alert(`Failed: ${err.message}`),
                        },
                      );
                    }}
                    className="p-1 text-purple-400 hover:bg-purple-500/10 rounded transition-colors"
                  >
                    {" "}
                    <Save size={14} />{" "}
                  </button>{" "}
                  <button
                    onClick={() => setEditingTier(null)}
                    className="p-1 text-[var(--ap-muted)] hover:bg-white/5 rounded transition-colors"
                  >
                    {" "}
                    <X size={14} />{" "}
                  </button>{" "}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {" "}
                  <span className="text-sm font-semibold text-purple-400">
                    ×{tier.multiplier}
                  </span>{" "}
                  <button
                    onClick={() => setEditingTier(tier.tier)}
                    className="p-1 text-[var(--ap-muted)] hover:text-[var(--ap-text)] hover:bg-white/5 rounded transition-colors"
                  >
                    {" "}
                    <Edit2 size={14} />{" "}
                  </button>{" "}
                </div>
              )}{" "}
            </div>{" "}
            {editingTier === tier.tier ? (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                {" "}
                <div>
                  {" "}
                  <label className="text-xs text-[var(--ap-muted)] block mb-1">
                    Primary Model
                  </label>{" "}
                  <select
                    id={`tier-primary-${tier.tier}`}
                    className="ap-input w-full text-xs"
                    defaultValue={tier.primaryModelId || ""}
                  >
                    {" "}
                    <option value="">None</option>{" "}
                    {models.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {" "}
                        {m.modelId}{" "}
                        {m.status !== "Online" && `(${m.status})`}{" "}
                      </option>
                    ))}{" "}
                  </select>{" "}
                </div>{" "}
                <div>
                  {" "}
                  <label className="text-xs text-[var(--ap-muted)] block mb-1">
                    Fallback Model
                  </label>{" "}
                  <select
                    id={`tier-fallback-${tier.tier}`}
                    className="ap-input w-full text-xs"
                    defaultValue={tier.fallbackModelId || ""}
                  >
                    {" "}
                    <option value="">None</option>{" "}
                    {models.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {" "}
                        {m.modelId}{" "}
                        {m.status !== "Online" && `(${m.status})`}{" "}
                      </option>
                    ))}{" "}
                  </select>{" "}
                </div>{" "}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs">
                {" "}
                <div>
                  {" "}
                  <span className="text-[var(--ap-muted)]">Primary:</span>{" "}
                  <p className="text-[var(--ap-text)] font-mono text-[10px] mt-0.5">
                    {" "}
                    {tier.primaryModelId
                      ? models.find((m: any) => m.id === tier.primaryModelId)
                          ?.modelId || tier.primaryModelId
                      : "—"}{" "}
                  </p>{" "}
                </div>{" "}
                <div>
                  {" "}
                  <span className="text-[var(--ap-muted)]">Fallback:</span>{" "}
                  <p className="text-[var(--ap-text)] font-mono text-[10px] mt-0.5">
                    {" "}
                    {tier.fallbackModelId
                      ? models.find((m: any) => m.id === tier.fallbackModelId)
                          ?.modelId || tier.fallbackModelId
                      : "—"}{" "}
                  </p>{" "}
                </div>{" "}
              </div>
            )}{" "}
          </div>
        ))}{" "}
      </div>{" "}
    </div>
  );
}
