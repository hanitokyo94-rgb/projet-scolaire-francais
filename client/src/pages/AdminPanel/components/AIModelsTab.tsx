import React, { useState } from "react";
import { ToggleLeft, ToggleRight } from "lucide-react";
import { Award, RefreshCw } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
import { ModelStatusDot } from "./shared/ModelStatusDot";
import { UptimeBar } from "./shared/UptimeBar";

export function AIModelsTab() {
  const api = useAdminApi();
  const { data: models = [], isLoading } = api.useAIModels();

  const [testingIds, setTestingIds] = useState<Record<string, boolean>>({});

  const handleTest = (id: string) => {
    setTestingIds((prev) => ({ ...prev, [id]: true }));
    api.testModel.mutate(id, {
      onSettled: () => {
        setTestingIds((prev) => ({ ...prev, [id]: false }));
      },
      onSuccess: (res: any) => {
        if (res.success) {
          alert(`Model connected successfully! Response time: ${res.latency}ms`);
        } else {
          alert(`Connection test failed: ${res.error}`);
        }
      },
    });
  };

  const handleToggle = (id: string) => {
    api.toggleModel.mutate(id);
  };

  const handleSetPrimary = (id: string) => {
    if (confirm("Are you sure you want to set this model as the primary system model?")) {
      api.setModelPrimary.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  // Sort: Primary at top, then enabled fallback (sorted by priority), then disabled
  const sortedModels = [...models].sort((a, b) => {
    if (a.role === "primary") return -1;
    if (b.role === "primary") return 1;

    if (a.isEnabled && !b.isEnabled) return -1;
    if (!a.isEnabled && b.isEnabled) return 1;

    return (a.priority || 99) - (b.priority || 99);
  });

  let fallbackCount = 0;

  return (
    <div className="space-y-4">
      {sortedModels.length === 0 && (
        <p className="text-center text-[var(--ap-muted)] py-16">
          No models registered in the system. Go to the "Model Registry" tab to register one.
        </p>
      )}

      {sortedModels.map((m) => {
        const isPrimary = m.role === "primary";
        const isFallback = m.role === "fallback" && m.isEnabled;

        let fallbackIndex = 0;
        if (isFallback) {
          fallbackCount += 1;
          fallbackIndex = fallbackCount;
        }

        const isTesting = testingIds[m.id] || false;

        return (
          <div
            key={m.id}
            className={`ap-card p-5 relative overflow-hidden transition-all rounded-xl ${
              !m.isEnabled ? "opacity-50" : ""
            } ${
              isPrimary
                ? "border-[hsl(var(--foreground)/0.3)] bg-[hsl(var(--foreground))]/[0.02] shadow-[0_0_15px_rgba(232,56,13,0.05)]"
                : ""
            }`}
          >
            {isPrimary && (
              <div className="absolute top-0 right-0 left-0 h-[3px] bg-[hsl(var(--foreground))]" />
            )}

            <div className="flex flex-col md:flex-row justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-1.5 shrink-0">
                  <ModelStatusDot status={m.status} isEnabled={m.isEnabled} />
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-base font-bold text-[var(--ap-text)] flex items-center gap-2 flex-wrap">
                    <span className="text-xl">{m.emoji}</span>
                    {m.displayName}

                    {isPrimary && (
                      <span className="text-[10px] font-bold bg-[hsl(var(--foreground)/0.08)] text-foreground border border-[hsl(var(--foreground)/0.18)] px-2 py-0.5 rounded-full flex items-center gap-0.5">
                        <Award size={10} className="fill-[hsl(var(--foreground))]" />
                        Primary
                      </span>
                    )}

                    {isFallback && (
                      <span className="text-[10px] font-bold bg-gray-500/10 text-gray-400 border border-gray-500/20 px-2 py-0.5 rounded-full">
                        Fallback #{fallbackIndex} (Priority {m.priority})
                      </span>
                    )}

                    {!m.isEnabled && (
                      <span className="text-[10px] font-bold bg-slate-500/10 text-slate-400 border border-slate-500/20 px-2 py-0.5 rounded-full">
                        Disabled
                      </span>
                    )}
                  </h4>

                  <p className="text-[11px] font-mono text-[var(--ap-muted)] select-all text-left" dir="ltr">
                    {m.modelId}
                  </p>

                  <div className="flex items-center gap-4 text-xs text-[var(--ap-muted)] flex-wrap">
                    <span>
                      Response:{" "}
                      <strong className="text-white/80">
                        {m.avgResponseMs ? `${m.avgResponseMs}ms` : "—"}
                      </strong>
                    </span>
                    <span>
                      RPM: <strong className="text-white/80">{m.rpm}</strong>
                    </span>
                    {m.lastChecked && (
                      <span>
                        Last Check:{" "}
                        <span className="text-white/70">
                          {new Date(m.lastChecked).toLocaleTimeString()}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {m.isEnabled && (
                <div className="flex flex-col gap-1 items-end self-start md:self-center shrink-0">
                  <UptimeBar
                    uptimePercent={m.uptimePercent}
                    history={m.history}
                  />
                </div>
              )}

              <div className="flex items-center gap-2.5 self-end md:self-center">
                {m.isEnabled && !isPrimary && (
                  <button
                    className="px-3 py-1.5 text-xs font-bold text-[hsl(var(--background))] bg-[hsl(var(--foreground))] hover:opacity-90 rounded-[10px] transition cursor-pointer"
                    onClick={() => handleSetPrimary(m.id)}
                    disabled={api.setModelPrimary.isPending}
                  >
                    Set Primary
                  </button>
                )}

                {m.isEnabled && (
                  <button
                    className="ap-btn-ghost text-xs hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground"
                    onClick={() => handleTest(m.id)}
                    disabled={isTesting}
                  >
                    <RefreshCw
                      size={12}
                      className={isTesting ? "animate-spin" : ""}
                    />
                    Test
                  </button>
                )}

                <button
                  className="p-1 hover:bg-white/5 rounded-[10px] border-0 bg-transparent text-[var(--ap-muted)] hover:text-white transition cursor-pointer"
                  onClick={() => handleToggle(m.id)}
                  disabled={isPrimary || api.toggleModel.isPending}
                  title={
                    isPrimary ? "Cannot disable primary model" : "Toggle Enable/Disable"
                  }
                >
                  {m.isEnabled ? (
                    <ToggleRight size={26} className="text-foreground" />
                  ) : (
                    <ToggleLeft size={26} className="text-slate-500" />
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
