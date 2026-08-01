import { useState } from "react";
import { Zap, Plus, Save, Trash2 } from "lucide-react";
export function TopUpPackagesSection({
  packages,
  api,
}: {
  packages: any[];
  api: any;
}) {
  const [editingPackage, setEditingPackage] = useState<any>(null);
  const [newPackage, setNewPackage] = useState({
    amountUsd: 10,
    bonusUsd: 0,
    label: "",
    sortOrder: 0,
  });
  const handleSavePackage = () => {
    api.upsertTopupPackage.mutate(
      editingPackage || { ...newPackage, active: true },
      {
        onSuccess: () => {
          setEditingPackage(null);
          setNewPackage({
            amountUsd: 10,
            bonusUsd: 0,
            label: "",
            sortOrder: 0,
          });
        },
        onError: (err: any) => alert(`Failed: ${err.message}`),
      },
    );
  };
  const handleDeletePackage = (id: string) => {
    if (!confirm("Delete this package?")) return;
    api.deleteTopupPackage.mutate(id, {
      onError: (err: any) => alert(`Failed: ${err.message}`),
    });
  };
  return (
    <>
      {" "}
      <div className="ap-card p-5">
        {" "}
        <div className="flex items-center justify-between mb-4">
          {" "}
          <div className="flex items-center gap-3">
            {" "}
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              {" "}
              <Zap size={18} className="text-blue-400" />{" "}
            </div>{" "}
            <div>
              {" "}
              <h3 className="text-base font-bold text-[var(--ap-text)]">
                Top-Up Packages
              </h3>{" "}
              <p className="text-xs text-[var(--ap-muted)]">
                Credit bundles users can purchase
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <button
            onClick={() => setEditingPackage({ ...newPackage, id: undefined })}
            className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg bg-[#E8380D]/10 text-[#E8380D] border border-[#E8380D]/30 hover:bg-[#E8380D]/20 transition-colors"
          >
            {" "}
            <Plus size={14} /> Add Package{" "}
          </button>{" "}
        </div>{" "}
        <div className="grid gap-2">
          {" "}
          {packages.map((pkg: any) => (
            <div
              key={pkg.id}
              className="flex items-center justify-between p-3 rounded-lg bg-white/3"
            >
              {" "}
              <div className="flex items-center gap-3 flex-1">
                {" "}
                <div className="text-sm">
                  {" "}
                  <div className="flex items-center gap-2">
                    {" "}
                    <span className="font-bold text-[var(--ap-text)]">
                      ${pkg.amountUsd}
                    </span>{" "}
                    {pkg.bonusUsd > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        {" "}
                        +${pkg.bonusUsd} bonus{" "}
                      </span>
                    )}{" "}
                  </div>{" "}
                  {pkg.label && (
                    <p className="text-xs text-[var(--ap-muted)] mt-0.5">
                      {pkg.label}
                    </p>
                  )}{" "}
                </div>{" "}
              </div>{" "}
              <div className="flex items-center gap-2">
                {" "}
                <button
                  onClick={() => setEditingPackage(pkg)}
                  className="px-2 py-1 text-xs rounded bg-white/5 text-[var(--ap-text)] hover:bg-white/10 transition-colors"
                >
                  {" "}
                  Edit{" "}
                </button>{" "}
                <button
                  onClick={() => handleDeletePackage(pkg.id)}
                  className="p-1 text-red-400 hover:bg-red-500/10 rounded transition-colors"
                >
                  {" "}
                  <Trash2 size={14} />{" "}
                </button>{" "}
              </div>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      {editingPackage && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          {" "}
          <div className="ap-card max-w-md w-full p-6">
            {" "}
            <h3 className="text-lg font-bold text-[var(--ap-text)] mb-4">
              {" "}
              {editingPackage.id ? "Edit Package" : "New Package"}{" "}
            </h3>{" "}
            <div className="space-y-3">
              {" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Amount (USD)
                </label>{" "}
                <input
                  type="number"
                  className="ap-input w-full"
                  value={editingPackage.amountUsd}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      amountUsd: Number(e.target.value),
                    })
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Bonus (USD)
                </label>{" "}
                <input
                  type="number"
                  className="ap-input w-full"
                  value={editingPackage.bonusUsd}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      bonusUsd: Number(e.target.value),
                    })
                  }
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="text-xs text-[var(--ap-muted)] block mb-1">
                  Label (optional)
                </label>{" "}
                <input
                  type="text"
                  className="ap-input w-full"
                  value={editingPackage.label || ""}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      label: e.target.value,
                    })
                  }
                  placeholder="e.g. Popular"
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
                  value={editingPackage.sortOrder}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      sortOrder: Number(e.target.value),
                    })
                  }
                />{" "}
              </div>{" "}
            </div>{" "}
            <div className="flex gap-2 mt-5">
              {" "}
              <button
                onClick={handleSavePackage}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#E8380D] text-white text-sm font-semibold hover:bg-[#E8380D]/90 transition-colors"
              >
                {" "}
                <Save size={14} /> Save{" "}
              </button>{" "}
              <button
                onClick={() => setEditingPackage(null)}
                className="px-4 py-2 rounded-lg bg-white/5 text-[var(--ap-text)] text-sm hover:bg-white/10 transition-colors"
              >
                {" "}
                Cancel{" "}
              </button>{" "}
            </div>{" "}
          </div>{" "}
        </div>
      )}{" "}
    </>
  );
}
