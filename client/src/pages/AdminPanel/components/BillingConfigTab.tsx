import { Settings, DollarSign, Clock, Globe } from "lucide-react";
export function BillingConfigTab() {
  return (
    <div className="space-y-4">
      {" "}
      <div>
        {" "}
        <h3 className="text-lg font-bold text-[var(--ap-text)]">
          Billing Configuration
        </h3>{" "}
        <p className="text-xs text-[var(--ap-muted)] mt-1">
          {" "}
          Global billing settings (tax, currency, trial, thresholds){" "}
        </p>{" "}
      </div>{" "}
      <div className="ap-card p-5">
        {" "}
        <div className="flex items-center gap-3 mb-4">
          {" "}
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
            {" "}
            <Settings size={18} className="text-amber-400" />{" "}
          </div>{" "}
          <div>
            {" "}
            <h4 className="text-base font-bold text-[var(--ap-text)]">
              Configuration Keys
            </h4>{" "}
            <p className="text-xs text-[var(--ap-muted)]">
              {" "}
              Stored in{" "}
              <code className="text-[10px] bg-black/30 px-1 rounded">
                botGlobalConfig
              </code>{" "}
              table{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-4">
          {" "}
          {/* Tax */}{" "}
          <div className="border-b border-white/5 pb-4">
            {" "}
            <div className="flex items-center gap-2 mb-2">
              {" "}
              <DollarSign size={16} className="text-emerald-400" />{" "}
              <h5 className="text-sm font-semibold text-[var(--ap-text)]">
                Tax Settings
              </h5>{" "}
            </div>{" "}
            <div className="space-y-2 text-xs">
              {" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">tax.percent</code>{" "}
                <span className="text-[var(--ap-text)]">
                  Tax percentage (e.g., 15 for 15%)
                </span>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          {/* Currency */}{" "}
          <div className="border-b border-white/5 pb-4">
            {" "}
            <div className="flex items-center gap-2 mb-2">
              {" "}
              <Globe size={16} className="text-blue-400" />{" "}
              <h5 className="text-sm font-semibold text-[var(--ap-text)]">
                Currency Settings
              </h5>{" "}
            </div>{" "}
            <div className="space-y-2 text-xs">
              {" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">
                  currency.default
                </code>{" "}
                <span className="text-[var(--ap-text)]">
                  Default currency (USD)
                </span>{" "}
              </div>{" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">
                  currency.enabled
                </code>{" "}
                <span className="text-[var(--ap-text)]">
                  Comma-separated list (future)
                </span>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          {/* Trial */}{" "}
          <div className="border-b border-white/5 pb-4">
            {" "}
            <div className="flex items-center gap-2 mb-2">
              {" "}
              <Clock size={16} className="text-purple-400" />{" "}
              <h5 className="text-sm font-semibold text-[var(--ap-text)]">
                Free Trial Settings
              </h5>{" "}
            </div>{" "}
            <div className="space-y-2 text-xs">
              {" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">trial.days</code>{" "}
                <span className="text-[var(--ap-text)]">
                  Trial duration (e.g., 3)
                </span>{" "}
              </div>{" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">
                  trial.credit
                </code>{" "}
                <span className="text-[var(--ap-text)]">
                  Trial credit amount (USD)
                </span>{" "}
              </div>{" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">
                  trial.allowReactivation
                </code>{" "}
                <span className="text-[var(--ap-text)]">
                  Allow reactivation (true/false)
                </span>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          {/* Thresholds */}{" "}
          <div>
            {" "}
            <div className="flex items-center gap-2 mb-2">
              {" "}
              <Settings size={16} className="text-amber-400" />{" "}
              <h5 className="text-sm font-semibold text-[var(--ap-text)]">
                Other Settings
              </h5>{" "}
            </div>{" "}
            <div className="space-y-2 text-xs">
              {" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">
                  balance.lowThreshold
                </code>{" "}
                <span className="text-[var(--ap-text)]">
                  Low balance warning (USD)
                </span>{" "}
              </div>{" "}
              <div className="flex justify-between p-2 rounded bg-white/3">
                {" "}
                <code className="text-[var(--ap-muted)]">
                  transfer.cooldownDays
                </code>{" "}
                <span className="text-[var(--ap-text)]">
                  Data transfer cooldown (e.g., 14)
                </span>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        <div className="mt-5 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
          {" "}
          <p className="text-xs text-blue-300">
            {" "}
            <strong>Edit via database:</strong>{" "}
            <code className="text-[10px] bg-black/30 px-1 rounded">
              INSERT INTO bot_global_config (key, value) VALUES ('tax.percent',
              '15') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
            </code>{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
