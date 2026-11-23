import React, { useState } from "react";
import { Plus } from "lucide-react";
import { ShieldCheck } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
import { ConfirmDialog } from "./shared/ConfirmDialog";
import { ProviderCard } from "./ProviderCard";
import { ProviderForm } from "./ProviderForm";
export function ProvidersTab() {
  const api = useAdminApi();
  const { data: providers = [], isLoading } = api.useAIProviders();
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [newKeyLabels, setNewKeyLabels] = useState<Record<string, string>>({});
  const [newKeyVals, setNewKeyVals] = useState<Record<string, string>>({});
  const [showKeyVals, setShowKeyVals] = useState<Record<string, boolean>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { latency?: number; error?: string; loading?: boolean }>
  >({});
  const handleCreateProvider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !baseUrl) return;
    api.createProvider.mutate(
      { name, baseUrl, isActive: true },
      {
        onSuccess: () => {
          setShowAddForm(false);
          setName("");
          setBaseUrl("");
        },
      },
    );
  };
  const handleTestProvider = (id: string) => {
    setTestResults((prev) => ({ ...prev, [id]: { loading: true } }));
    api.testProvider.mutate(id, {
      onSuccess: (res: any) => {
        setTestResults((prev) => ({
          ...prev,
          [id]: { loading: false, latency: res.latency, error: res.error },
        }));
      },
      onError: (err: any) => {
        setTestResults((prev) => ({
          ...prev,
          [id]: { loading: false, error: err.message || "Test failed" },
        }));
      },
    });
  };
  const handleAddKey = (id: string) => {
    const label = newKeyLabels[id];
    const key = newKeyVals[id];
    if (!label || !key) return;
    api.addProviderKey.mutate(
      { id, label, key },
      {
        onSuccess: () => {
          setNewKeyLabels((prev) => ({ ...prev, [id]: "" }));
          setNewKeyVals((prev) => ({ ...prev, [id]: "" }));
        },
        onError: (err: any) => {
          alert(`Error: ${err.message}`);
        },
      },
    );
  };
  const handleDeleteKey = (id: string, label: string) => {
    if (confirm(`Are you sure you want to delete the key "${label}"?`)) {
      api.deleteProviderKey.mutate({ id, label });
    }
  };
  const handleDeleteProvider = (id: string) => {
    setDeleteId(id);
  };
  const confirmDeleteProvider = () => {
    if (deleteId) {
      api.deleteProvider.mutate(deleteId, {
        onSuccess: () => setDeleteId(null),
        onError: (err: any) => {
          alert(`Delete failed: ${err.message}`);
          setDeleteId(null);
        },
      });
    }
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
    <div className="space-y-6">
      {" "}
      <div className="ap-card p-4 border-emerald-500/20 bg-emerald-500/5 flex items-start gap-3 rounded-xl">
        {" "}
        <ShieldCheck
          size={18}
          className="text-emerald-400 mt-0.5 shrink-0"
        />{" "}
        <div>
          {" "}
          <h4 className="text-xs font-semibold text-emerald-400">
            {" "}
            Advanced Encryption Active (AES-256-GCM){" "}
          </h4>{" "}
          <p className="text-[11px] text-[var(--ap-muted)] mt-0.5 leading-relaxed">
            {" "}
            All API keys and base URLs are securely encrypted at rest in the
            database and hidden from plain requests.{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex justify-between items-center">
        {" "}
        <button
          className="ap-btn-ghost flex items-center gap-1.5 hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground"
          onClick={() => setShowAddForm(!showAddForm)}
        >
          {" "}
          <Plus size={14} /> Add Provider{" "}
        </button>{" "}
      </div>{" "}
      {showAddForm && (
        <ProviderForm
          handleCreateProvider={handleCreateProvider}
          name={name}
          setName={setName}
          baseUrl={baseUrl}
          setBaseUrl={setBaseUrl}
          setShowAddForm={setShowAddForm}
          api={api}
        />
      )}{" "}
      <div className="space-y-4">
        {" "}
        {providers.length === 0 && (
          <p className="text-center text-[var(--ap-muted)] py-16">
            {" "}
            No providers registered yet.{" "}
          </p>
        )}{" "}
        {providers.map((prov: any) => (
          <ProviderCard
            key={prov.id}
            prov={prov}
            testResult={testResults[prov.id]}
            handleTestProvider={handleTestProvider}
            handleDeleteProvider={handleDeleteProvider}
            api={api}
            newKeyLabel={newKeyLabels[prov.id]}
            setNewKeyLabel={(val: string) =>
              setNewKeyLabels((prev) => ({ ...prev, [prov.id]: val }))
            }
            newKeyVal={newKeyVals[prov.id]}
            setNewKeyVal={(val: string) =>
              setNewKeyVals((prev) => ({ ...prev, [prov.id]: val }))
            }
            showKeyVal={showKeyVals[prov.id]}
            setShowKeyVal={(val: boolean) =>
              setShowKeyVals((prev) => ({ ...prev, [prov.id]: val }))
            }
            handleAddKey={handleAddKey}
            handleDeleteKey={handleDeleteKey}
          />
        ))}{" "}
      </div>{" "}
      <ConfirmDialog
        isOpen={deleteId !== null}
        title="Delete AI Provider"
        message="Are you sure you want to delete this provider? Associated models will fail to query."
        onConfirm={confirmDeleteProvider}
        onCancel={() => setDeleteId(null)}
      />{" "}
    </div>
  );
}
