import React, { useState } from "react";
import { Plus, Trash2, Key, Globe, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import { ConfirmDialog } from "./shared/ConfirmDialog";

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
      }
    );
  };

  const handleTestProvider = (id: string) => {
    setTestResults((prev) => ({ ...prev, [id]: { loading: true } }));
    api.testProvider.mutate(id, {
      onSuccess: (res: any) => {
        setTestResults((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            latency: res.latency,
            error: res.error,
          },
        }));
      },
      onError: (err: any) => {
        setTestResults((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            error: err.message || "Test failed",
          },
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
      }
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
        <div className="ap-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encryption Banner */}
      <div className="ap-card p-4 border-emerald-500/20 bg-emerald-500/5 flex items-start gap-3 rounded-xl">
        <ShieldCheck size={18} className="text-emerald-400 mt-0.5 shrink-0" />
        <div>
          <h4 className="text-xs font-semibold text-emerald-400">
            Advanced Encryption Active (AES-256-GCM)
          </h4>
          <p className="text-[11px] text-[var(--ap-muted)] mt-0.5 leading-relaxed">
            All API keys and base URLs are securely encrypted at rest in the database
            and hidden from plain requests.
          </p>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <button
          className="ap-btn-ghost flex items-center gap-1.5 hover:border-[#E8380D]/50 hover:text-[#E8380D]"
          onClick={() => setShowAddForm(!showAddForm)}
        >
          <Plus size={14} /> Add Provider
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateProvider}
          className="ap-card p-5 space-y-4 animate-in slide-in-from-top-4 duration-200"
        >
          <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
            <Plus size={15} /> Add AI Provider
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Provider Name (e.g. OpenAI API)
              </label>
              <input
                className="ap-input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Base URL
              </label>
              <input
                className="ap-input text-left"
                dir="ltr"
                required
                placeholder="https://api.openai.com/v1"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="ap-btn-ghost text-xs"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#E8380D] hover:bg-[#c62f0a] rounded-lg transition"
              disabled={api.createProvider.isPending}
            >
              Save Provider
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {providers.length === 0 && (
          <p className="text-center text-[var(--ap-muted)] py-16">
            No providers registered yet.
          </p>
        )}
        {providers.map((prov) => {
          const test = testResults[prov.id];
          return (
            <div key={prov.id} className="ap-card p-5 space-y-4 rounded-xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-orange-500/10 text-[#E8380D] rounded-xl mt-0.5">
                    <Globe size={18} />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
                      {prov.name}
                      <span
                        className={`h-2 w-2 rounded-full ${
                          prov.isActive ? "bg-emerald-500" : "bg-slate-500"
                        }`}
                      />
                    </h4>
                    <p className="text-xs text-[var(--ap-muted)] font-mono mt-1 select-all text-left" dir="ltr">
                      {prov.baseUrl}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-auto">
                  <button
                    className="ap-btn-ghost text-xs hover:border-[#E8380D]/50 hover:text-[#E8380D]"
                    onClick={() => handleTestProvider(prov.id)}
                    disabled={test?.loading}
                  >
                    <Globe size={13} />
                    Test Connection
                  </button>
                  <button
                    className="ap-btn-ghost text-xs hover:border-rose-500/50 hover:text-rose-400"
                    onClick={() => handleDeleteProvider(prov.id)}
                    disabled={api.deleteProvider.isPending}
                  >
                    <Trash2 size={13} />
                    Delete Provider
                  </button>
                </div>
              </div>

              {test && (
                <div className="text-xs p-2.5 bg-black/20 rounded-lg flex items-center gap-2">
                  {test.loading && (
                    <span className="text-[var(--ap-muted)]">
                      Testing connection...
                    </span>
                  )}
                  {!test.loading && test.error && (
                    <span className="text-rose-400">Error: {test.error}</span>
                  )}
                  {!test.loading && !test.error && (
                    <span className="text-emerald-400 font-semibold">
                      ✓ Connected successfully ({test.latency}ms)
                    </span>
                  )}
                </div>
              )}

              {/* API Keys Sub-Section */}
              <div className="space-y-3">
                <h5 className="text-xs font-semibold text-[var(--ap-text)] flex items-center gap-1.5">
                  <Key size={13} /> Configured API Keys
                </h5>

                {/* API Keys list */}
                <div className="space-y-1.5 pl-3">
                  {prov.apiKeys.length === 0 && (
                    <p className="text-xs text-[var(--ap-muted)] italic">
                      No keys added for this provider yet.
                    </p>
                  )}
                  {prov.apiKeys.map((k) => (
                    <div
                      key={k.label}
                      className="flex items-center justify-between gap-3 bg-white/[0.02] border border-white/5 px-3 py-2 rounded-lg"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-[#E8380D] font-mono bg-orange-500/10 px-1.5 py-0.5 rounded shrink-0">
                          {k.label}
                        </span>
                        <span className="text-xs text-[var(--ap-muted)] font-mono select-all truncate text-left" dir="ltr">
                          {k.key}
                        </span>
                      </div>
                      <button
                        className="p-1 hover:bg-rose-500/10 hover:text-rose-400 border-0 bg-transparent text-[var(--ap-muted)] rounded transition cursor-pointer"
                        onClick={() => handleDeleteKey(prov.id, k.label)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add API key form inside provider card */}
                <div className="flex items-center gap-3 bg-white/[0.01] border border-dashed border-white/5 p-3 rounded-lg flex-wrap">
                  <input
                    className="ap-input text-xs flex-1 min-w-[120px]"
                    placeholder="Key label (e.g. default)"
                    value={newKeyLabels[prov.id] || ""}
                    onChange={(e) =>
                      setNewKeyLabels((prev) => ({
                        ...prev,
                        [prov.id]: e.target.value,
                      }))
                    }
                  />
                  <div className="relative flex-1 min-w-[200px]">
                    <input
                      className="ap-input text-xs w-full pr-10 text-left"
                      dir="ltr"
                      type={showKeyVals[prov.id] ? "text" : "password"}
                      placeholder="sk-..."
                      value={newKeyVals[prov.id] || ""}
                      onChange={(e) =>
                        setNewKeyVals((prev) => ({
                          ...prev,
                          [prov.id]: e.target.value,
                        }))
                      }
                    />
                    <button
                      className="absolute right-2 top-2 text-[var(--ap-muted)] hover:text-white"
                      type="button"
                      onClick={() =>
                        setShowKeyVals((prev) => ({
                          ...prev,
                          [prov.id]: !prev[prov.id],
                        }))
                      }
                    >
                      {showKeyVals[prov.id] ? (
                        <EyeOff size={13} />
                      ) : (
                        <Eye size={13} />
                      )}
                    </button>
                  </div>
                  <button
                    className="px-3 py-1.5 bg-[#E8380D] hover:bg-[#c62f0a] text-white rounded text-xs transition cursor-pointer"
                    onClick={() => handleAddKey(prov.id)}
                    disabled={
                      !newKeyLabels[prov.id] ||
                      !newKeyVals[prov.id] ||
                      api.addProviderKey.isPending
                    }
                  >
                    Save Key
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={deleteId !== null}
        title="Delete AI Provider"
        message="Are you sure you want to delete this provider? Associated models will fail to query."
        onConfirm={confirmDeleteProvider}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
