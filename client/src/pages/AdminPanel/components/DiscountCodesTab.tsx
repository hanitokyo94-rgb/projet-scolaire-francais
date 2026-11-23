import { useState } from "react";
import { Plus } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import { DiscountCodeRow } from "./DiscountCodeRow";
import { DiscountCodeModal } from "./DiscountCodeModal";
import { DiscountRedemptionsModal } from "./DiscountRedemptionsModal";
export function DiscountCodesTab() {
  const api = useAdminApi();
  const { data: codesData, isLoading } = api.useDiscountCodes();
  const codes = codesData?.codes ?? [];
  const [editingCode, setEditingCode] = useState<any>(null);
  const [viewingRedemptions, setViewingRedemptions] = useState<string | null>(
    null,
  );
  const handleSave = () => {
    api.upsertDiscountCode.mutate(editingCode, {
      onSuccess: () => {
        setEditingCode(null);
        alert("Discount code saved!");
      },
      onError: (err: any) => alert(`Failed: ${err.message}`),
    });
  };
  const handleDelete = (code: string) => {
    if (!confirm(`Delete discount code "${code}"?`)) return;
    api.deleteDiscountCode.mutate(code, {
      onError: (err: any) => alert(`Failed: ${err.message}`),
    });
  };
  const handleViewRedemptions = (code: string) => {
    setViewingRedemptions(code);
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
        <div>
          {" "}
          <h3 className="text-lg font-bold text-[var(--ap-text)]">
            Discount Codes
          </h3>{" "}
          <p className="text-xs text-[var(--ap-muted)] mt-1">
            {" "}
            Percentage or fixed discount codes for checkout
            (subscription/top-up){" "}
          </p>{" "}
        </div>{" "}
        <button
          onClick={() =>
            setEditingCode({
              code: "",
              kind: "percent",
              value: 10,
              scope: "all",
              maxUses: null,
              oncePerUser: false,
              oncePerGuild: false,
              active: true,
            })
          }
          className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-[10px] bg-[hsl(var(--foreground)/0.08)] text-foreground border border-[hsl(var(--foreground)/0.25)] hover:bg-[hsl(var(--foreground)/0.14)] transition-colors"
        >
          {" "}
          <Plus size={14} /> Create Code{" "}
        </button>{" "}
      </div>{" "}
      {codes.length === 0 && (
        <p className="text-center text-[var(--ap-muted)] py-16">
          No discount codes created yet
        </p>
      )}{" "}
      <div className="grid gap-3">
        {" "}
        {codes.map((code: any) => (
          <DiscountCodeRow
            key={code.code}
            code={code}
            onViewRedemptions={handleViewRedemptions}
            onEdit={setEditingCode}
            onDelete={handleDelete}
          />
        ))}{" "}
      </div>{" "}
      <DiscountCodeModal
        editingCode={editingCode}
        setEditingCode={setEditingCode}
        onSave={handleSave}
      />{" "}
      {viewingRedemptions && (
        <DiscountRedemptionsModal
          code={viewingRedemptions}
          onClose={() => setViewingRedemptions(null)}
        />
      )}{" "}
    </div>
  );
}
