import { useState, useEffect } from "react";
import {
  Settings,
  DollarSign,
  Clock,
  Globe,
  ShieldAlert,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import { useToast } from "@/hooks/use-toast";

export function BillingConfigTab() {
  const api = useAdminApi();
  const { toast } = useToast();
  const { data, isLoading, refetch } = api.useBillingConfig();

  const [form, setForm] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data?.config) {
      setForm(data.config);
      setDirty(false);
    }
  }, [data]);

  const handleChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async () => {
    try {
      await api.updateBillingConfig.mutateAsync(form);
      toast({
        title: "Configuration Saved",
        description: "Billing global configuration updated successfully.",
      });
      setDirty(false);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Save Failed",
        description: err.message || "Failed to update configuration",
      });
    }
  };

  const handleReset = () => {
    if (data?.config) {
      setForm(data.config);
      setDirty(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  const isEnforced = form["billing.enforce"] === "true";

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--ap-text)]">
            Billing & Credit Configuration
          </h3>
          <p className="text-xs text-[var(--ap-muted)] mt-1">
            Global system parameters, credit limits, enforcement switches, and trial settings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <button
              onClick={handleReset}
              disabled={api.updateBillingConfig.isPending}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ap-muted)] flex items-center gap-1.5 transition-all"
            >
              <RotateCcw size={14} />
              Reset
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={!dirty || api.updateBillingConfig.isPending}
            className={`px-4 py-2 text-xs font-semibold rounded-lg text-white flex items-center gap-2 transition-all ${
              dirty
                ? "bg-amber-600 hover:bg-amber-500 shadow-lg shadow-amber-600/20"
                : "bg-white/10 opacity-50 cursor-not-allowed"
            }`}
          >
            {api.updateBillingConfig.isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Save size={14} />
            )}
            Save Changes
          </button>
        </div>
      </div>

      {/* ── 1. Enforcement Switch (Crucial Gate) ── */}
      <div
        className={`ap-card p-5 border-2 transition-all ${
          isEnforced ? "border-emerald-500/30 bg-emerald-500/[0.02]" : "border-amber-500/30 bg-amber-500/[0.02]"
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isEnforced ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"
              }`}
            >
              <ShieldAlert size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-base font-bold text-[var(--ap-text)]">
                  Credit Enforcement Engine (`billing.enforce`)
                </h4>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    isEnforced
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  }`}
                >
                  {isEnforced ? "Enforced (Blocking ON)" : "Soft-Mode (Logging Only)"}
                </span>
              </div>
              <p className="text-xs text-[var(--ap-muted)] mt-1 max-w-2xl leading-relaxed">
                {isEnforced
                  ? "Active enforcement is ENABLED. Servers with insufficient AI credits will be blocked from running AI models until they top up or renew."
                  : "Enforcement is currently OFF. AI usage is tracked and recorded in logs, but servers are NOT blocked even if their balance is zero."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={isEnforced}
                onChange={(e) => handleChange("billing.enforce", e.target.checked ? "true" : "false")}
              />
              <div className="w-14 h-7 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[4px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
            <span className="text-xs font-semibold text-[var(--ap-text)] min-w-[50px]">
              {isEnforced ? "Active" : "Disabled"}
            </span>
          </div>
        </div>
      </div>

      {/* ── 2. Settings Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Tax & Financials */}
        <div className="ap-card p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <DollarSign size={18} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[var(--ap-text)]">Tax & Currency</h4>
              <p className="text-[11px] text-[var(--ap-muted)]">Global sales tax & settlement currency</p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-[var(--ap-text)] mb-1">
                Tax Percentage (`tax.percent`)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={form["tax.percent"] ?? "0"}
                  onChange={(e) => handleChange("tax.percent", e.target.value)}
                  className="ap-input w-full text-xs pr-8"
                  placeholder="0"
                />
                <span className="absolute right-3 top-2.5 text-xs text-[var(--ap-muted)]">%</span>
              </div>
              <p className="text-[10px] text-[var(--ap-muted)] mt-1">
                Applied to all checkouts and invoices.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ap-text)] mb-1">
                Default Currency (`currency.default`)
              </label>
              <input
                type="text"
                value={form["currency.default"] ?? "USD"}
                onChange={(e) => handleChange("currency.default", e.target.value.toUpperCase())}
                className="ap-input w-full text-xs uppercase"
                placeholder="USD"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ap-text)] mb-1">
                Enabled Currencies (`currency.enabled`)
              </label>
              <input
                type="text"
                value={form["currency.enabled"] ?? "USD"}
                onChange={(e) => handleChange("currency.enabled", e.target.value.toUpperCase())}
                className="ap-input w-full text-xs uppercase"
                placeholder="USD,EUR,GBP"
              />
              <p className="text-[10px] text-[var(--ap-muted)] mt-1">
                Comma-separated ISO currency codes.
              </p>
            </div>
          </div>
        </div>

        {/* Free Trial Settings */}
        <div className="ap-card p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400">
              <Clock size={18} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[var(--ap-text)]">Free Trial Configuration</h4>
              <p className="text-[11px] text-[var(--ap-muted)]">Rules for new server trial activation</p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-[var(--ap-text)] mb-1">
                Trial Duration in Days (`trial.days`)
              </label>
              <input
                type="number"
                min="1"
                max="90"
                value={form["trial.days"] ?? "3"}
                onChange={(e) => handleChange("trial.days", e.target.value)}
                className="ap-input w-full text-xs"
                placeholder="3"
              />
              <p className="text-[10px] text-[var(--ap-muted)] mt-1">
                How many days a free trial lasts after activation.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ap-text)] mb-1">
                Trial AI Credit Amount (`trial.credit`)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={form["trial.credit"] ?? "5"}
                  onChange={(e) => handleChange("trial.credit", e.target.value)}
                  className="ap-input w-full text-xs pr-8"
                  placeholder="5"
                />
                <span className="absolute right-3 top-2.5 text-xs text-[var(--ap-muted)]">$</span>
              </div>
              <p className="text-[10px] text-[var(--ap-muted)] mt-1">
                USD credit granted to test all AI models during trial.
              </p>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-white/3">
              <div>
                <label className="text-xs font-medium text-[var(--ap-text)]">
                  Allow Trial Reactivation (`trial.allowReactivation`)
                </label>
                <p className="text-[10px] text-[var(--ap-muted)]">
                  Permit servers to re-activate a trial after it expires.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form["trial.allowReactivation"] === "true"}
                onChange={(e) =>
                  handleChange("trial.allowReactivation", e.target.checked ? "true" : "false")
                }
                className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 bg-black/40 border-white/20"
              />
            </div>
          </div>
        </div>

        {/* Thresholds & Operational Limits */}
        <div className="ap-card p-5 space-y-4 md:col-span-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Settings size={18} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[var(--ap-text)]">Thresholds & Operational Limits</h4>
              <p className="text-[11px] text-[var(--ap-muted)]">
                Warning triggers and server data transfer cooldowns
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-[var(--ap-text)] mb-1">
                Low Balance Warning Threshold (`balance.lowThreshold`)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form["balance.lowThreshold"] ?? "1"}
                  onChange={(e) => handleChange("balance.lowThreshold", e.target.value)}
                  className="ap-input w-full text-xs pr-8"
                  placeholder="1.00"
                />
                <span className="absolute right-3 top-2.5 text-xs text-[var(--ap-muted)]">$</span>
              </div>
              <p className="text-[10px] text-[var(--ap-muted)] mt-1">
                Triggers dashboard low-credit alert when server balance drops below this amount.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ap-text)] mb-1">
                Data Transfer Cooldown (`transfer.cooldownDays`)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={form["transfer.cooldownDays"] ?? "14"}
                  onChange={(e) => handleChange("transfer.cooldownDays", e.target.value)}
                  className="ap-input w-full text-xs pr-12"
                  placeholder="14"
                />
                <span className="absolute right-3 top-2.5 text-xs text-[var(--ap-muted)]">days</span>
              </div>
              <p className="text-[10px] text-[var(--ap-muted)] mt-1">
                Mandatory waiting period between server-to-server data moves.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
