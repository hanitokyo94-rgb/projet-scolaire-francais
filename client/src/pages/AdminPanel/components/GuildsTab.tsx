import React, { useState } from "react";
import { Server, Edit2, Check, BarChart3, Loader2, ShieldAlert, Sparkles, Image, Compass } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import { apiFetch } from "../hooks/useAdminApi";

const PLAN_OPTIONS = [
  { code: "free", name: "Free" },
  { code: "monthly", name: "PRO" },
  { code: "max_monthly", name: "MAX" },
];

const DURATION_OPTIONS = [
  { days: 30, label: "1 Month" },
  { days: 90, label: "3 Months" },
  { days: 180, label: "6 Months" },
  { days: 365, label: "1 Year" },
];

export function GuildsTab() {
  const api = useAdminApi();
  const { data: guilds = [], isLoading } = api.useGuilds();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempNote, setTempNote] = useState("");
  const [grantDialogOpen, setGrantDialogOpen] = useState(false);
  const [grantGuildId, setGrantGuildId] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState("monthly");
  const [selectedDuration, setSelectedDuration] = useState(30);

  // Usage stats state
  const [expandedUsageId, setExpandedUsageId] = useState<string | null>(null);
  const [usageStats, setUsageStats] = useState<Record<string, any>>({});
  const [loadingUsageId, setLoadingUsageId] = useState<string | null>(null);

  const handleToggle = (guildId: string, botEnabled: boolean) => {
    api.updateGuildConfig.mutate({ guildId, botEnabled });
  };

  const handleSaveNote = (guildId: string) => {
    api.updateGuildConfig.mutate(
      { guildId, adminNote: tempNote },
      {
        onSuccess: () => {
          setEditingId(null);
          setTempNote("");
        },
      }
    );
  };

  const openGrantDialog = (guildId: string) => {
    setGrantGuildId(guildId);
    setSelectedPlan("monthly");
    setSelectedDuration(30);
    setGrantDialogOpen(true);
  };

  const handleGrantPlan = () => {
    if (!grantGuildId) return;
    api.updateGuildPlan.mutate(
      { guildId: grantGuildId, plan: selectedPlan, durationDays: selectedDuration },
      {
        onSuccess: () => {
          alert("Guild plan updated successfully!");
          setGrantDialogOpen(false);
          setGrantGuildId(null);
        },
        onError: (err: any) => alert(`Failed to update plan: ${err.message}`),
      }
    );
  };

  const toggleUsage = async (guildId: string) => {
    if (expandedUsageId === guildId) {
      setExpandedUsageId(null);
      return;
    }

    setExpandedUsageId(guildId);
    
    // Fetch if not already loaded or cached
    if (!usageStats[guildId]) {
      setLoadingUsageId(guildId);
      try {
        const data = await apiFetch(`/api/usage/${guildId}`);
        setUsageStats((prev) => ({ ...prev, [guildId]: data }));
      } catch (err: any) {
        console.error("Failed to fetch usage statistics:", err);
      } finally {
        setLoadingUsageId(null);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {guilds.length === 0 && (
        <p className="text-center text-[var(--ap-muted)] py-16">
          No guilds configured yet
        </p>
      )}
      
      {guilds.map((g: any) => {
        const isUsageExpanded = expandedUsageId === g.id;
        const isUsageLoading = loadingUsageId === g.id;
        const stats = usageStats[g.id];
        
        return (
          <div
            key={g.id}
            className="ap-card flex flex-col gap-4 p-5 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-xl"
          >
            {/* Top Row: Guild Info and Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                {/* Guild Icon */}
                <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[#E8380D]/10 flex items-center justify-center border border-[#E8380D]/20">
                  {g.icon ? (
                    <img src={g.icon} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Server size={20} className="text-[#E8380D]" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-[var(--ap-text)] truncate flex items-center gap-2">
                    {g.name}
                    <span className="text-[10px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-full text-[var(--ap-muted)]">
                      {g.memberCount} members
                    </span>
                  </h4>
                  <p className="text-[10px] font-mono text-[var(--ap-muted)] select-all text-left mt-0.5" dir="ltr">
                    {g.id}
                  </p>

                  {editingId === g.id ? (
                    <div className="flex items-center gap-2 mt-2">
                      <input
                        className="ap-input py-0.5 px-2 text-xs"
                        placeholder="Admin note..."
                        value={tempNote}
                        onChange={(e) => setTempNote(e.target.value)}
                      />
                      <button
                        className="p-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded cursor-pointer"
                        onClick={() => handleSaveNote(g.id)}
                      >
                        <Check size={12} />
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--ap-muted)] flex items-center gap-1 mt-1.5 group select-none">
                      <span className="italic">{g.adminNote || "No admin note"}</span>
                      <button
                        className="p-0.5 bg-transparent border-0 text-[var(--ap-muted)] hover:text-white transition cursor-pointer"
                        onClick={() => {
                          setEditingId(g.id);
                          setTempNote(g.adminNote || "");
                        }}
                      >
                        <Edit2 size={10} />
                      </button>
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons row */}
              <div className="flex items-center gap-2.5 self-end md:self-auto flex-wrap">
                {/* Subscription Grant Button */}
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] text-[var(--ap-muted)] font-semibold select-none">PLAN LEVEL</span>
                  <button
                    className="ap-input py-1 px-3 bg-[#161822] text-xs font-semibold rounded-lg text-white border border-white/10 cursor-pointer hover:border-[#E8380D]/50 hover:bg-[#E8380D]/10 transition-colors"
                    onClick={() => openGrantDialog(g.id)}
                    disabled={api.updateGuildPlan.isPending}
                  >
                    {g.plan || "free"} → Grant Plan
                  </button>
                </div>

                {/* View Usage Toggle */}
                <button
                  className={`ap-btn-ghost text-xs hover:border-[#E8380D]/50 hover:text-[#E8380D] flex items-center gap-1 cursor-pointer self-end ${
                    isUsageExpanded ? "border-[#E8380D]/50 text-[#E8380D]" : ""
                  }`}
                  onClick={() => toggleUsage(g.id)}
                >
                  <BarChart3 size={13} />
                  Usage
                </button>

                {/* Bot enabled status block toggle */}
                <button
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer self-end ${
                    g.botEnabled
                      ? "border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10"
                      : "border-rose-500/50 text-rose-400 hover:bg-rose-500/10"
                  }`}
                  onClick={() => handleToggle(g.id, !g.botEnabled)}
                  disabled={api.updateGuildConfig.isPending}
                >
                  {g.botEnabled ? "✓ Bot Enabled" : "✗ Bot Blocked"}
                </button>
              </div>
            </div>

            {/* Bottom Row: Collapsible Usage Details */}
            {isUsageExpanded && (
              <div className="border-t border-white/5 pt-4 animate-in slide-in-from-top-3 duration-200">
                {isUsageLoading ? (
                  <div className="flex items-center justify-center py-6 gap-2 text-xs text-[var(--ap-muted)]">
                    <Loader2 size={14} className="animate-spin text-[#E8380D]" />
                    Fetching metrics...
                  </div>
                ) : stats ? (
                  <div className="space-y-4">
                    {/* Metrics grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                        <span className="text-[10px] text-[var(--ap-muted)] block select-none">TODAY ACTIONS</span>
                        <strong className="text-sm text-white/95 mt-1 block">{stats.todayActions}</strong>
                      </div>
                      <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                        <span className="text-[10px] text-[var(--ap-muted)] block select-none">MONTHLY ACTIONS</span>
                        <strong className="text-sm text-white/95 mt-1 block">{stats.monthlyActions}</strong>
                      </div>
                      <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                        <span className="text-[10px] text-[var(--ap-muted)] block select-none">TOTAL ACTIONS</span>
                        <strong className="text-sm text-white/95 mt-1 block">{stats.totalActions}</strong>
                      </div>
                      <div className="bg-white/[0.01] border border-white/5 p-3 rounded-lg">
                        <span className="text-[10px] text-[var(--ap-muted)] block select-none">PLAN LEVEL</span>
                        <strong className="text-sm text-[#E8380D] uppercase mt-1 block">{stats.plan}</strong>
                      </div>
                    </div>

                    {/* Progress Bar for Limits */}
                    {stats.dailyLimit && (
                      <div className="bg-white/[0.01] border border-white/5 p-4 rounded-xl space-y-2">
                        <div className="flex justify-between items-center text-xs select-none">
                          <span className="font-semibold text-[var(--ap-text)]">Daily API Limit Progress</span>
                          <span className="font-mono text-[var(--ap-muted)]">
                            {stats.dailyLimit.used} / {stats.dailyLimit.limit} requests
                          </span>
                        </div>
                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#E8380D] transition-all"
                            style={{
                              width: `${Math.min(
                                100,
                                ((stats.dailyLimit.used || 0) / (stats.dailyLimit.limit || 100)) * 100
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-[var(--ap-muted)] select-none">
                          <span>{stats.dailyLimit.remaining} remaining today</span>
                          <span>Resets in: {stats.dailyLimit.resetTimeLabel || `${stats.dailyLimit.resetInHours}h`}</span>
                        </div>
                      </div>
                    )}

                    {/* Breakdown by Category */}
                    {stats.categoryCounts && (
                      <div className="space-y-2 select-none">
                        <h5 className="text-[10px] font-bold uppercase tracking-wider text-[var(--ap-muted)]">Action Category Count</h5>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <div className="flex items-center gap-2 p-2 bg-white/[0.01] border border-white/5 rounded-lg text-xs">
                            <Sparkles size={12} className="text-[#E8380D]" />
                            <span className="text-[var(--ap-muted)]">AI Chats:</span>
                            <strong className="text-white ml-auto">{stats.categoryCounts.aiChat || 0}</strong>
                          </div>
                          <div className="flex items-center gap-2 p-2 bg-white/[0.01] border border-white/5 rounded-lg text-xs">
                            <Image size={12} className="text-[#E8380D]" />
                            <span className="text-[var(--ap-muted)]">Image Gen:</span>
                            <strong className="text-white ml-auto">{stats.categoryCounts.imageGen || 0}</strong>
                          </div>
                          <div className="flex items-center gap-2 p-2 bg-white/[0.01] border border-white/5 rounded-lg text-xs">
                            <Compass size={12} className="text-[#E8380D]" />
                            <span className="text-[var(--ap-muted)]">Tool Actions:</span>
                            <strong className="text-white ml-auto">{stats.categoryCounts.actions || 0}</strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-rose-400 py-4 select-none">
                    <ShieldAlert size={13} />
                    Failed to retrieve stats. Make sure this guild has active metrics logged.
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Grant Plan Dialog */}
      {grantDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setGrantDialogOpen(false)}>
          <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-[var(--ap-text)] mb-4">Grant Subscription Plan</h3>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[var(--ap-muted)] block mb-2">Plan Tier</label>
                <div className="grid grid-cols-3 gap-2">
                  {PLAN_OPTIONS.map((p) => (
                    <button
                      key={p.code}
                      onClick={() => setSelectedPlan(p.code)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                        selectedPlan === p.code
                          ? "bg-[#E8380D] text-white border-2 border-[#E8380D]"
                          : "bg-[#161822] text-[var(--ap-muted)] border border-white/10 hover:border-[#E8380D]/30"
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--ap-muted)] block mb-2">Duration</label>
                <div className="grid grid-cols-2 gap-2">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d.days}
                      onClick={() => setSelectedDuration(d.days)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                        selectedDuration === d.days
                          ? "bg-[#E8380D] text-white border-2 border-[#E8380D]"
                          : "bg-[#161822] text-[var(--ap-muted)] border border-white/10 hover:border-[#E8380D]/30"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-4">
                <button
                  onClick={() => setGrantDialogOpen(false)}
                  className="flex-1 py-2 px-4 rounded-lg text-sm font-semibold bg-transparent border border-white/10 text-[var(--ap-muted)] hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleGrantPlan}
                  disabled={api.updateGuildPlan.isPending}
                  className="flex-1 py-2 px-4 rounded-lg text-sm font-semibold bg-[#E8380D] text-white hover:bg-[#E8380D]/90 transition-colors disabled:opacity-50"
                >
                  {api.updateGuildPlan.isPending ? "Granting..." : "Grant Plan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
