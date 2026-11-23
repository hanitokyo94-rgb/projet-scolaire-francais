import { useState } from "react";
import { X } from "lucide-react";
import { Save } from "@/components/ui/glass-icons";
import { useAdminApi } from "../../hooks/useAdminApi";
import { Plan } from "./types";
interface PlanEditorModalProps {
  plan: Plan;
  onClose: () => void;
}
export function PlanEditorModal({ plan, onClose }: PlanEditorModalProps) {
  const api = useAdminApi();
  const [formData, setFormData] = useState<Plan>(
    JSON.parse(JSON.stringify(plan)),
  );
  const [saving, setSaving] = useState(false);
  const handleSave = async () => {
    try {
      setSaving(true);
      await api.updatePlan.mutateAsync({
        code: formData.code,
        updates: formData,
      });
      alert("Plan updated successfully!");
      onClose();
    } catch (err: any) {
      alert(`Failed to save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };
  const updateFeature = (key: string, value: any) => {
    setFormData({
      ...formData,
      features: { ...formData.features, [key]: value },
    });
  };
  const updateLimit = (key: string, value: number) => {
    setFormData({
      ...formData,
      features: {
        ...formData.features,
        limits: { ...(formData.features.limits || {}), [key]: value },
      },
    });
  };
  const updateFeatureFlag = (key: string, value: boolean) => {
    setFormData({
      ...formData,
      features: {
        ...formData.features,
        features: { ...(formData.features.features || {}), [key]: value },
      },
    });
  };
  const toggleTier = (tier: string) => {
    const current = formData.features.allowedModelTiers || [];
    const updated = current.includes(tier)
      ? current.filter((item) => item !== tier)
      : [...current, tier];
    updateFeature("allowedModelTiers", updated);
  };
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 overflow-y-auto">
      {" "}
      <div className="ap-card max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 my-8">
        {" "}
        <div className="flex items-center justify-between mb-6">
          {" "}
          <div>
            {" "}
            <h3 className="text-xl font-bold text-[var(--ap-text)]">
              Edit Plan: {plan.name}
            </h3>{" "}
            <code className="text-xs text-[var(--ap-muted)] mt-1 block">
              {plan.code}
            </code>{" "}
          </div>{" "}
          <button onClick={onClose} disabled={saving}>
            {" "}
            <X
              size={24}
              className="text-[var(--ap-muted)] hover:text-[var(--ap-text)]"
            />{" "}
          </button>{" "}
        </div>{" "}
        <div className="space-y-6">
          {" "}
          {/* Basic Info */}{" "}
          <section>
            {" "}
            <h4 className="text-sm font-semibold text-[var(--ap-text)] mb-3">
              Basic Information
            </h4>{" "}
            <div className="grid grid-cols-2 gap-4">
              {" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Plan Name
                </label>{" "}
                <input
                  type="text"
                  className="ap-input w-full"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Sort Order
                </label>{" "}
                <input
                  type="number"
                  className="ap-input w-full"
                  value={formData.sortOrder}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      sortOrder: Number(e.target.value),
                    })
                  }
                />{" "}
              </div>{" "}
            </div>{" "}
          </section>{" "}
          {/* Pricing */}{" "}
          <section>
            {" "}
            <h4 className="text-sm font-semibold text-[var(--ap-text)] mb-3">
              Pricing & Credits
            </h4>{" "}
            <div className="grid grid-cols-3 gap-4">
              {" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Monthly Price ($)
                </label>{" "}
                <input
                  type="number"
                  step="0.01"
                  className="ap-input w-full"
                  value={formData.monthlyPrice}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      monthlyPrice: Number(e.target.value),
                    })
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Yearly Price ($)
                </label>{" "}
                <input
                  type="number"
                  step="0.01"
                  className="ap-input w-full"
                  value={formData.yearlyPrice}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      yearlyPrice: Number(e.target.value),
                    })
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Credit Grant ($)
                </label>{" "}
                <input
                  type="number"
                  step="0.01"
                  className="ap-input w-full"
                  value={formData.creditGrant}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      creditGrant: Number(e.target.value),
                    })
                  }
                />{" "}
              </div>{" "}
            </div>{" "}
            <div className="mt-3">
              {" "}
              <label className="text-xs text-[var(--ap-muted)] block mb-1">
                Credit Renewal
              </label>{" "}
              <select
                className="ap-input w-full"
                value={formData.features.creditRenewal || ""}
                onChange={(e) => updateFeature("creditRenewal", e.target.value)}
              >
                {" "}
                <option value="">None</option>{" "}
                <option value="monthly">Monthly</option>{" "}
                <option value="yearly">Yearly</option>{" "}
                <option value="one-time">One-time</option>{" "}
              </select>{" "}
            </div>{" "}
          </section>{" "}
          {/* Panel Limits */}{" "}
          <section>
            {" "}
            <h4 className="text-sm font-semibold text-[var(--ap-text)] mb-3">
              Panel Limits
            </h4>{" "}
            <div className="grid grid-cols-4 gap-4">
              {" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Ticket Panels
                </label>{" "}
                <input
                  type="number"
                  className="ap-input w-full"
                  value={formData.features.limits?.ticketPanel ?? 0}
                  onChange={(e) =>
                    updateLimit("ticketPanel", Number(e.target.value))
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Application Panels
                </label>{" "}
                <input
                  type="number"
                  className="ap-input w-full"
                  value={formData.features.limits?.applicationPanel ?? 0}
                  onChange={(e) =>
                    updateLimit("applicationPanel", Number(e.target.value))
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Suggestion Panels
                </label>{" "}
                <input
                  type="number"
                  className="ap-input w-full"
                  value={formData.features.limits?.suggestionPanel ?? 0}
                  onChange={(e) =>
                    updateLimit("suggestionPanel", Number(e.target.value))
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Feedback Panels
                </label>{" "}
                <input
                  type="number"
                  className="ap-input w-full"
                  value={formData.features.limits?.feedbackPanel ?? 0}
                  onChange={(e) =>
                    updateLimit("feedbackPanel", Number(e.target.value))
                  }
                />{" "}
              </div>{" "}
            </div>{" "}
          </section>{" "}
          {/* Features */}{" "}
          <section>
            {" "}
            <h4 className="text-sm font-semibold text-[var(--ap-text)] mb-3">
              Features
            </h4>{" "}
            <div className="grid grid-cols-2 gap-3">
              {" "}
              <label className="flex items-center gap-2 text-sm text-[var(--ap-text)] cursor-pointer">
                {" "}
                <input
                  type="checkbox"
                  checked={formData.features.features?.aiCharacters ?? false}
                  onChange={(e) =>
                    updateFeatureFlag("aiCharacters", e.target.checked)
                  }
                />{" "}
                AI Characters{" "}
              </label>{" "}
              <label className="flex items-center gap-2 text-sm text-[var(--ap-text)] cursor-pointer">
                {" "}
                <input
                  type="checkbox"
                  checked={
                    formData.features.features?.botCustomization ?? false
                  }
                  onChange={(e) =>
                    updateFeatureFlag("botCustomization", e.target.checked)
                  }
                />{" "}
                Bot Customization{" "}
              </label>{" "}
              <label className="flex items-center gap-2 text-sm text-[var(--ap-text)] cursor-pointer">
                {" "}
                <input
                  type="checkbox"
                  checked={
                    formData.features.features?.advancedProtection ?? false
                  }
                  onChange={(e) =>
                    updateFeatureFlag("advancedProtection", e.target.checked)
                  }
                />{" "}
                Advanced Protection{" "}
              </label>{" "}
              <label className="flex items-center gap-2 text-sm text-[var(--ap-text)] cursor-pointer">
                {" "}
                <input
                  type="checkbox"
                  checked={formData.features.features?.dataTransfer ?? false}
                  onChange={(e) =>
                    updateFeatureFlag("dataTransfer", e.target.checked)
                  }
                />{" "}
                Data Transfer{" "}
              </label>{" "}
            </div>{" "}
          </section>{" "}
          {/* Allowed Model Tiers */}{" "}
          <section>
            {" "}
            <h4 className="text-sm font-semibold text-[var(--ap-text)] mb-3">
              Allowed Model Tiers
            </h4>{" "}
            <div className="flex gap-3">
              {" "}
              {["lite", "standard", "pro", "ultra"].map((tier) => (
                <label
                  key={tier}
                  className="flex items-center gap-2 text-sm text-[var(--ap-text)] cursor-pointer"
                >
                  {" "}
                  <input
                    type="checkbox"
                    checked={
                      formData.features.allowedModelTiers?.includes(tier) ??
                      false
                    }
                    onChange={() => toggleTier(tier)}
                  />{" "}
                  {tier.charAt(0).toUpperCase() + tier.slice(1)}{" "}
                </label>
              ))}{" "}
            </div>{" "}
          </section>{" "}
          {/* Active Status */}{" "}
          <section>
            {" "}
            <label className="flex items-center gap-2 text-sm text-[var(--ap-text)] cursor-pointer">
              {" "}
              <input
                type="checkbox"
                checked={formData.active}
                onChange={(e) =>
                  setFormData({ ...formData, active: e.target.checked })
                }
              />{" "}
              <span className="font-semibold">Plan Active</span>{" "}
            </label>{" "}
          </section>{" "}
        </div>{" "}
        {/* Actions */}{" "}
        <div className="flex gap-3 mt-8 pt-6 border-t border-white/10">
          {" "}
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-[hsl(var(--foreground))] text-[hsl(var(--background))] text-sm font-semibold hover:opacity-90 transition-colors disabled:opacity-50"
          >
            {" "}
            <Save size={16} /> {saving ? "Saving..." : "Save Changes"}{" "}
          </button>{" "}
          <button
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2.5 rounded-[10px] bg-white/5 text-[var(--ap-text)] text-sm hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            {" "}
            Cancel{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
