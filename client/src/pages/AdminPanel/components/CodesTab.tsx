import React, { useState } from "react";
import { Check, Plus } from "lucide-react";
import { Copy, Ticket } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
const PLAN_OPTIONS = [
  { code: "monthly", name: "PRO" },
  { code: "max_monthly", name: "MAX" },
];
const DURATION_OPTIONS = [
  { days: 30, label: "1 Month" },
  { days: 90, label: "3 Months" },
  { days: 180, label: "6 Months" },
  { days: 365, label: "1 Year" },
];
export function CodesTab() {
  const api = useAdminApi();
  const { data: codes = [], isLoading } = api.useCodes();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("monthly");
  const [selectedDuration, setSelectedDuration] = useState(30);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const handleCreateCode = () => {
    api.createCode.mutate(
      { plan: selectedPlan, durationDays: selectedDuration },
      {
        onSuccess: () => {
          alert("Code created successfully!");
          setCreateDialogOpen(false);
        },
        onError: (err: any) => alert(`Failed to create code: ${err.message}`),
      },
    );
  };
  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };
  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="ap-spinner" />{" "}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {" "}
      <div className="flex items-center justify-between">
        {" "}
        <h3 className="text-lg font-bold text-[var(--ap-text)]">
          Subscription Codes
        </h3>{" "}
        <button
          onClick={() => setCreateDialogOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[hsl(var(--foreground))] text-[hsl(var(--background))] text-sm font-semibold hover:opacity-90 transition-colors"
        >
          {" "}
          <Plus size={16} /> Create Code{" "}
        </button>{" "}
      </div>{" "}
      {codes.length === 0 && (
        <p className="text-center text-[var(--ap-muted)] py-16">
          No codes created yet
        </p>
      )}{" "}
      <div className="grid gap-3">
        {" "}
        {codes.map((c: any) => (
          <div
            key={c.code}
            className="ap-card flex items-center justify-between gap-4 p-4 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-xl"
          >
            {" "}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {" "}
              <div className="w-10 h-10 rounded-lg bg-[hsl(var(--foreground)/0.08)] flex items-center justify-center shrink-0">
                {" "}
                <Ticket size={18} className="text-foreground" />{" "}
              </div>{" "}
              <div className="min-w-0 flex-1">
                {" "}
                <div className="flex items-center gap-2">
                  {" "}
                  <p className="text-sm font-mono font-bold text-[var(--ap-text)]">
                    {c.code}
                  </p>{" "}
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-semibold ${c.plan === "max_monthly" ? "bg-purple-500/20 text-purple-400 border border-purple-500/30" : "bg-gray-500/20 text-gray-400 border border-gray-500/30"}`}
                  >
                    {" "}
                    {c.plan === "max_monthly" ? "MAX" : "PRO"}{" "}
                  </span>{" "}
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/5 text-[var(--ap-muted)] border border-white/10">
                    {" "}
                    {c.durationDays} days{" "}
                  </span>{" "}
                  {c.used && (
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      {" "}
                      USED{" "}
                    </span>
                  )}{" "}
                </div>{" "}
                <p className="text-xs text-[var(--ap-muted)] mt-1">
                  {" "}
                  {c.price} • Created{" "}
                  {new Date(c.createdAt).toLocaleDateString()}{" "}
                  {c.used &&
                    ` • Used ${new Date(c.usedAt).toLocaleDateString()}`}{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            <button
              onClick={() => copyCode(c.code)}
              className="p-2 rounded-[10px] bg-white/5 border border-white/10 hover:bg-white/10 transition-colors shrink-0"
              title="Copy code"
            >
              {" "}
              {copiedCode === c.code ? (
                <Check size={14} className="text-emerald-400" />
              ) : (
                <Copy size={14} className="text-[var(--ap-muted)]" />
              )}{" "}
            </button>{" "}
          </div>
        ))}{" "}
      </div>{" "}
      {/* Create Code Dialog */}{" "}
      {createDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setCreateDialogOpen(false)}
        >
          {" "}
          <div
            className="bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {" "}
            <h3 className="text-lg font-bold text-[var(--ap-text)] mb-4">
              Create Subscription Code
            </h3>{" "}
            <div className="space-y-4">
              {" "}
              <div>
                {" "}
                <label className="text-xs font-semibold text-[var(--ap-muted)] block mb-2">
                  Plan Tier
                </label>{" "}
                <div className="grid grid-cols-2 gap-2">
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
                  onClick={() => setCreateDialogOpen(false)}
                  className="flex-1 py-2 px-4 rounded-[10px] text-sm font-semibold bg-transparent border border-white/10 text-[var(--ap-muted)] hover:bg-white/5 transition-colors"
                >
                  {" "}
                  Cancel{" "}
                </button>{" "}
                <button
                  onClick={handleCreateCode}
                  disabled={api.createCode.isPending}
                  className="flex-1 py-2 px-4 rounded-[10px] text-sm font-semibold bg-[hsl(var(--foreground))] text-[hsl(var(--background))] hover:opacity-90 transition-colors disabled:opacity-50"
                >
                  {" "}
                  {api.createCode.isPending
                    ? "Creating..."
                    : "Create Code"}{" "}
                </button>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
        </div>
      )}{" "}
    </div>
  );
}
