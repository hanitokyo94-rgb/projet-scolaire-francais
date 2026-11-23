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
export function GrantPlanDialog({
  grantDialogOpen,
  setGrantDialogOpen,
  selectedPlan,
  setSelectedPlan,
  selectedDuration,
  setSelectedDuration,
  handleGrantPlan,
  api,
}: any) {
  if (!grantDialogOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={() => setGrantDialogOpen(false)}
    >
      {" "}
      <div
        className="bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {" "}
        <h3 className="text-lg font-bold text-[var(--ap-text)] mb-4">
          Grant Subscription Plan
        </h3>{" "}
        <div className="space-y-4">
          {" "}
          <div>
            {" "}
            <label className="text-xs font-semibold text-[var(--ap-muted)] block mb-2">
              Plan Tier
            </label>{" "}
            <div className="grid grid-cols-3 gap-2">
              {" "}
              {PLAN_OPTIONS.map((p) => (
                <button
                  key={p.code}
                  onClick={() => setSelectedPlan(p.code)}
                  className={`py-2 px-3 rounded-[10px] text-xs font-semibold transition-all ${selectedPlan === p.code ? "bg-[hsl(var(--foreground))] text-[hsl(var(--background))] border-2 border-[hsl(var(--foreground)/0.35)]" : "bg-[#161822] text-[var(--ap-muted)] border border-white/10 hover:border-[hsl(var(--foreground)/0.25)]"}`}
                >
                  {" "}
                  {p.name}{" "}
                </button>
              ))}{" "}
            </div>{" "}
          </div>{" "}
          <div>
            {" "}
            <label className="text-xs font-semibold text-[var(--ap-muted)] block mb-2">
              Duration
            </label>{" "}
            <div className="grid grid-cols-2 gap-2">
              {" "}
              {DURATION_OPTIONS.map((d) => (
                <button
                  key={d.days}
                  onClick={() => setSelectedDuration(d.days)}
                  className={`py-2 px-3 rounded-[10px] text-xs font-semibold transition-all ${selectedDuration === d.days ? "bg-[hsl(var(--foreground))] text-[hsl(var(--background))] border-2 border-[hsl(var(--foreground)/0.35)]" : "bg-[#161822] text-[var(--ap-muted)] border border-white/10 hover:border-[hsl(var(--foreground)/0.25)]"}`}
                >
                  {" "}
                  {d.label}{" "}
                </button>
              ))}{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex items-center gap-2 pt-4">
            {" "}
            <button
              onClick={() => setGrantDialogOpen(false)}
              className="flex-1 py-2 px-4 rounded-[10px] text-sm font-semibold bg-transparent border border-white/10 text-[var(--ap-muted)] hover:bg-white/5 transition-colors"
            >
              {" "}
              Cancel{" "}
            </button>{" "}
            <button
              onClick={handleGrantPlan}
              disabled={api.updateGuildPlan.isPending}
              className="flex-1 py-2 px-4 rounded-[10px] text-sm font-semibold bg-[hsl(var(--foreground))] text-[hsl(var(--background))] hover:opacity-90 transition-colors disabled:opacity-50"
            >
              {" "}
              {api.updateGuildPlan.isPending
                ? "Granting..."
                : "Grant Plan"}{" "}
            </button>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
