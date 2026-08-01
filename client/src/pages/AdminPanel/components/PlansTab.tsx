import { useState } from "react";
import { useAdminApi } from "../hooks/useAdminApi";
import { Plan } from "./plans/types";
import { PlanCard } from "./plans/PlanCard";
import { PlanEditorModal } from "./plans/PlanEditorModal";
export function PlansTab() {
  const api = useAdminApi();
  const { data: plansData, isLoading } = api.usePlans();
  const plans: Plan[] = plansData?.plans ?? [];
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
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
        <div>
          {" "}
          <h3 className="text-lg font-bold text-[var(--ap-text)]">
            Plans Management
          </h3>{" "}
          <p className="text-xs text-[var(--ap-muted)] mt-1">
            {" "}
            Edit subscription plans, pricing, credit grants, limits, and
            features{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
      <div className="grid gap-4">
        {" "}
        {plans.map((plan) => (
          <PlanCard key={plan.code} plan={plan} onEdit={setEditingPlan} />
        ))}{" "}
      </div>{" "}
      {editingPlan && (
        <PlanEditorModal
          plan={editingPlan}
          onClose={() => setEditingPlan(null)}
        />
      )}{" "}
    </div>
  );
}
