import { Crown, InfinityIcon, Sparkles } from "@/components/ui/glass-icons";
import { Plan } from "./types";
interface PlanCardProps {
  plan: Plan;
  onEdit: (plan: Plan) => void;
}
export function PlanCard({ plan, onEdit }: PlanCardProps) {
  const getPlanIcon = (code: string) => {
    const c = code.toLowerCase();
    if (c.includes("trial")) return <Sparkles className="w-5 h-5" />;
    if (c.includes("max")) return <InfinityIcon className="w-5 h-5" />;
    return <Crown className="w-5 h-5" />;
  };
  const getPlanColor = (code: string) => {
    const c = code.toLowerCase();
    if (c.includes("max")) return "#7c3aed";
    if (c.includes("pro") || c.includes("monthly")) return "#F97316";
    if (c.includes("trial")) return "#9ca3af";
    return "#6b7280";
  };
  return (
    <div
      className="ap-card p-5"
      style={{ borderLeft: `3px solid ${getPlanColor(plan.code)}` }}
    >
      {" "}
      <div className="flex items-start justify-between gap-4">
        {" "}
        <div className="flex items-start gap-4 flex-1">
          {" "}
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: `${getPlanColor(plan.code)}15`,
              color: getPlanColor(plan.code),
            }}
          >
            {" "}
            {getPlanIcon(plan.code)}{" "}
          </div>{" "}
          <div className="flex-1 min-w-0">
            {" "}
            <div className="flex items-center gap-3 mb-3">
              {" "}
              <h4 className="text-base font-bold text-[var(--ap-text)]">
                {plan.name}
              </h4>{" "}
              <code className="text-xs px-2 py-0.5 rounded bg-white/5 text-[var(--ap-muted)] font-mono">
                {" "}
                {plan.code}{" "}
              </code>{" "}
              {!plan.active && (
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                  {" "}
                  INACTIVE{" "}
                </span>
              )}{" "}
            </div>{" "}
            <div className="grid grid-cols-2 gap-4 text-sm">
              {" "}
              <div>
                {" "}
                <span className="text-[var(--ap-muted)] text-xs">
                  Monthly Price
                </span>{" "}
                <p className="text-[var(--ap-text)] font-semibold">
                  ${plan.monthlyPrice}
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <span className="text-[var(--ap-muted)] text-xs">
                  Yearly Price
                </span>{" "}
                <p className="text-[var(--ap-text)] font-semibold">
                  ${plan.yearlyPrice}
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <span className="text-[var(--ap-muted)] text-xs">
                  Credit Grant
                </span>{" "}
                <p className="text-[var(--ap-text)] font-semibold">
                  ${plan.creditGrant}
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <span className="text-[var(--ap-muted)] text-xs">
                  Renewal
                </span>{" "}
                <p className="text-[var(--ap-text)] font-semibold">
                  {" "}
                  {plan.features.creditRenewal || "—"}{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            <div className="mt-4 pt-4 border-t border-white/5">
              {" "}
              <details className="group">
                {" "}
                <summary className="text-xs text-[var(--ap-muted)] cursor-pointer hover:text-[var(--ap-text)] transition-colors">
                  {" "}
                  View Limits & Features{" "}
                </summary>{" "}
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  {" "}
                  <div>
                    {" "}
                    <span className="text-[var(--ap-muted)]">Limits:</span>{" "}
                    <pre className="mt-1 p-2 rounded bg-black/20 text-[10px] overflow-auto">
                      {" "}
                      {JSON.stringify(plan.features.limits || {}, null, 2)}{" "}
                    </pre>{" "}
                  </div>{" "}
                  <div>
                    {" "}
                    <span className="text-[var(--ap-muted)]">
                      Features:
                    </span>{" "}
                    <pre className="mt-1 p-2 rounded bg-black/20 text-[10px] overflow-auto">
                      {" "}
                      {JSON.stringify(
                        plan.features.features || {},
                        null,
                        2,
                      )}{" "}
                    </pre>{" "}
                  </div>{" "}
                  <div className="col-span-2">
                    {" "}
                    <span className="text-[var(--ap-muted)]">
                      Allowed Tiers:
                    </span>{" "}
                    <p className="mt-1 text-[var(--ap-text)]">
                      {" "}
                      {plan.features.allowedModelTiers?.join(", ") || "—"}{" "}
                    </p>{" "}
                  </div>{" "}
                </div>{" "}
              </details>{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        <button
          onClick={() => onEdit(plan)}
          className="px-3 py-1.5 text-xs rounded-[10px] bg-[hsl(var(--foreground)/0.08)] text-foreground border border-[hsl(var(--foreground)/0.25)] hover:bg-[hsl(var(--foreground)/0.14)] transition-colors"
        >
          {" "}
          Edit{" "}
        </button>{" "}
      </div>{" "}
    </div>
  );
}
