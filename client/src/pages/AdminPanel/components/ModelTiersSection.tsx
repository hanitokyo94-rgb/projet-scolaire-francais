import { useState } from "react";
import { X, Plus, ArrowUp, ArrowDown, Check } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Activity, AlertCircle, CheckCircle2, Cpu, Edit2, Save, TrendingUp, XCircle } from "@/components/ui/glass-icons";
import { useToast } from "@/hooks/use-toast";

export function ModelTiersSection({
  tiers,
  models,
  api,
}: {
  tiers: any[];
  models: any[];
  api: any;
}) {
  const { toast } = useToast();
  const [editingTier, setEditingTier] = useState<string | null>(null);
  const [editMultiplier, setEditMultiplier] = useState<number>(1);
  const [editLabel, setEditLabel] = useState<string>("");
  const [editModelIds, setEditModelIds] = useState<string[]>([]);

  const startEdit = (tier: any) => {
    setEditingTier(tier.tier);
    setEditMultiplier(Number(tier.multiplier) || 1);
    setEditLabel(tier.label || "");
    const initialModels = Array.isArray(tier.modelIds) && tier.modelIds.length > 0
      ? [...tier.modelIds]
      : [tier.primaryModelId, tier.fallbackModelId].filter(Boolean);
    setEditModelIds(initialModels);
  };

  const cancelEdit = () => {
    setEditingTier(null);
  };

  const handleToggleModel = (modelId: string) => {
    setEditModelIds((prev) =>
      prev.includes(modelId) ? prev.filter((id) => id !== modelId) : [...prev, modelId]
    );
  };

  const handleMoveModel = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= editModelIds.length) return;
    const newOrder = [...editModelIds];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);
    setEditModelIds(newOrder);
  };

  const handleSave = (tierKey: string) => {
    api.updateModelTier.mutate(
      {
        tier: tierKey,
        updates: {
          multiplier: editMultiplier,
          label: editLabel,
          modelIds: editModelIds,
          primaryModelId: editModelIds[0] || null,
          fallbackModelId: editModelIds[1] || null,
        },
      },
      {
        onSuccess: () => {
          toast({
            title: "Tier Updated",
            description: `Model Tier [${tierKey}] updated with ${editModelIds.length} model(s).`,
          });
          setEditingTier(null);
        },
        onError: (err: any) => {
          toast({
            variant: "destructive",
            title: "Update Failed",
            description: err.message || "Failed to update tier",
          });
        },
      }
    );
  };

  return (
    <div className="ap-card p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 flex items-center justify-center">
          <TrendingUp size={18} className="text-purple-400" />
        </div>
        <div>
          <h3 className="text-base font-bold text-[var(--ap-text)]">
            Model Cost Tiers & Smart Routing
          </h3>
          <p className="text-xs text-[var(--ap-muted)]">
            Assign multiple models to each tier. The bot automatically routes to the healthiest & fastest model among them.
          </p>
        </div>
      </div>

      <div className="grid gap-4">
        {tiers.map((tier: any) => {
          const isEditing = editingTier === tier.tier;
          const assignedIds: string[] = Array.isArray(tier.modelIds) && tier.modelIds.length > 0
            ? tier.modelIds
            : [tier.primaryModelId, tier.fallbackModelId].filter(Boolean);

          return (
            <div
              key={tier.tier}
              className={`p-4 rounded-xl transition-all border ${
                isEditing
                  ? "bg-purple-500/[0.03] border-purple-500/30"
                  : "bg-white/[0.02] border-white/5"
              }`}
            >
              {/* Header row */}
              <div className="flex items-center justify-between pb-3 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md font-mono text-xs font-bold uppercase bg-purple-500/10 text-purple-400 border border-purple-500/20">
                    {tier.tier}
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      placeholder="Display label"
                      className="ap-input text-xs w-44 py-1"
                    />
                  ) : (
                    <span className="text-sm font-semibold text-[var(--ap-text)]">
                      {tier.label || tier.tier}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-[var(--ap-muted)]">Mult:</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          max="20"
                          value={editMultiplier}
                          onChange={(e) => setEditMultiplier(Number(e.target.value))}
                          className="ap-input w-20 text-xs py-1 text-center font-mono font-bold text-purple-400"
                        />
                      </div>
                      <button
                        onClick={() => handleSave(tier.tier)}
                        disabled={api.updateModelTier.isPending}
                        className="px-2.5 py-1.5 bg-[hsl(var(--foreground))] hover:opacity-90 text-[hsl(var(--background))] rounded-[10px] text-xs font-semibold flex items-center gap-1 transition-all"
                      >
                        <Save size={13} />
                        Save
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="p-1.5 text-[var(--ap-muted)] hover:bg-white/5 rounded-[10px] transition-colors"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">
                        ×{tier.multiplier}
                      </span>
                      <button
                        onClick={() => startEdit(tier)}
                        className="p-1.5 text-[var(--ap-muted)] hover:text-[var(--ap-text)] hover:bg-white/5 rounded-[10px] transition-colors"
                        title="Edit tier models & multiplier"
                      >
                        <Edit2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Body: Model list & configuration */}
              {isEditing ? (
                <div className="pt-3 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[var(--ap-muted)]">
                    <span>
                      Selected Models for <strong>{tier.tier}</strong> ({editModelIds.length}):
                    </span>
                    <span className="text-[11px] text-purple-400">
                      Top model is priority #1; bot falls back to next if offline
                    </span>
                  </div>

                  {/* Priority ordered list */}
                  {editModelIds.length > 0 ? (
                    <div className="space-y-1.5">
                      {editModelIds.map((mId, idx) => {
                        const mInfo = models.find((m: any) => m.id === mId || m.modelId === mId);
                        const isOnline = mInfo?.status === "Online" || !mInfo?.status;
                        const isDegraded = mInfo?.status === "Degraded";

                        return (
                          <div
                            key={mId}
                            className="flex items-center justify-between p-2 rounded-lg bg-black/30 border border-white/10 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full text-purple-300 font-mono text-[10px] font-bold flex items-center justify-center">
                                #{idx + 1}
                              </span>
                              <Cpu size={14} className="text-[var(--ap-muted)]" />
                              <span className="font-mono text-white font-medium">
                                {mInfo?.modelId || mId}
                              </span>
                              {mInfo?.provider && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-[var(--ap-muted)]">
                                  {mInfo.provider}
                                </span>
                              )}
                              <span
                                className={`text-[10px] flex items-center gap-1 font-semibold ${
                                  isOnline
                                    ? "text-emerald-400"
                                    : isDegraded
                                    ? "text-amber-400"
                                    : "text-rose-400"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isOnline
                                      ? "bg-emerald-400"
                                      : isDegraded
                                      ? "bg-amber-400"
                                      : "bg-rose-400"
                                  }`}
                                />
                                {mInfo?.status || "Online"}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveModel(idx, "up")}
                                className="p-1 text-[var(--ap-muted)] hover:text-white disabled:opacity-20 transition-colors"
                                title="Increase priority"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === editModelIds.length - 1}
                                onClick={() => handleMoveModel(idx, "down")}
                                className="p-1 text-[var(--ap-muted)] hover:text-white disabled:opacity-20 transition-colors"
                                title="Decrease priority"
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleModel(mId)}
                                className="p-1 text-rose-400 hover:bg-rose-500/10 rounded-[10px] transition-colors ml-1"
                                title="Remove from tier"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg border border-dashed border-white/10 text-center text-xs text-[var(--ap-muted)]">
                      No models selected for this tier. Select from below:
                    </div>
                  )}

                  {/* Available models picker */}
                  <div className="pt-2">
                    <span className="text-[11px] font-semibold text-[var(--ap-text)] block mb-1.5">
                      Available Models in Registry:
                    </span>
                    <div className="max-h-40 overflow-y-auto space-y-1 p-2 rounded-lg bg-black/20 border border-white/5">
                      {models.map((m: any) => {
                        const isSelected = editModelIds.includes(m.id) || editModelIds.includes(m.modelId);
                        const mKey = m.id || m.modelId;
                        return (
                          <button
                            key={mKey}
                            type="button"
                            onClick={() => handleToggleModel(mKey)}
                            className={`w-full flex items-center justify-between p-1.5 px-2 rounded-[10px] text-xs transition-colors ${
                              isSelected
                                ? "bg-purple-500/20 text-purple-200"
                                : "hover:bg-white/5 text-[var(--ap-muted)]"
                            }`}
                          >
                            <span className="font-mono text-[11px]">{m.modelId}</span>
                            <span className="flex items-center gap-2">
                              {m.provider && (
                                <span className="text-[10px] text-[var(--ap-muted)]">{m.provider}</span>
                              )}
                              {isSelected ? (
                                <span className="w-4 h-4 rounded bg-purple-500 text-white flex items-center justify-center">
                                  <Check size={11} />
                                </span>
                              ) : (
                                <span className="w-4 h-4 rounded border border-white/20" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                /* Readonly view */
                <div className="pt-3">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--ap-muted)] mb-2">
                    <Activity size={13} className="text-purple-400" />
                    <span>Configured Models ({assignedIds.length}):</span>
                  </div>

                  {assignedIds.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {assignedIds.map((mId: string, idx: number) => {
                        const mInfo = models.find((m: any) => m.id === mId || m.modelId === mId);
                        const isOnline = mInfo?.status === "Online" || !mInfo?.status;
                        const isDegraded = mInfo?.status === "Degraded";

                        return (
                          <div
                            key={mId}
                            className="p-2 rounded-lg bg-black/20 border border-white/5 text-xs flex items-center justify-between"
                          >
                            <div className="truncate mr-2">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-mono text-purple-400 font-bold">
                                  #{idx + 1}
                                </span>
                                <span className="font-mono text-[11px] text-white truncate">
                                  {mInfo?.modelId || mId}
                                </span>
                              </div>
                              {mInfo?.provider && (
                                <span className="text-[9px] text-[var(--ap-muted)] block mt-0.5">
                                  {mInfo.provider}
                                </span>
                              )}
                            </div>

                            <div className="shrink-0 flex items-center gap-1 text-[10px]">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isOnline
                                    ? "bg-emerald-400"
                                    : isDegraded
                                    ? "bg-amber-400"
                                    : "bg-rose-400"
                                }`}
                              />
                              <span
                                className={
                                  isOnline
                                    ? "text-emerald-400"
                                    : isDegraded
                                    ? "text-amber-400"
                                    : "text-rose-400"
                                }
                              >
                                {mInfo?.status || "Online"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--ap-muted)] italic">
                      No models configured. Edit to assign models to this tier.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
