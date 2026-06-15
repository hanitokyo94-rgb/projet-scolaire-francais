import React, { useState } from "react";
import { Plus, Trash2, Edit, Star } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import type { AIModel } from "../types";
import { ConfirmDialog } from "./shared/ConfirmDialog";

const AVAILABLE_CAPABILITIES = [
  { id: "vision", label: "Vision (Image Inputs)" },
  { id: "fc", label: "Function Calling (Tool Use)" },
  { id: "streaming", label: "Streaming (Token-by-Token)" },
  { id: "long_context", label: "Long Context" },
  { id: "code", label: "Code Execution" },
  { id: "reasoning", label: "Reasoning (Deep Thinking)" },
];

export function ModelRegistryTab() {
  const api = useAdminApi();
  const { data: models = [], isLoading: modelsLoading } = api.useAIModels();
  const { data: providers = [], isLoading: providersLoading } = api.useAIProviders();

  const [showForm, setShowForm] = useState(false);
  const [editingModel, setEditingModel] = useState<AIModel | null>(null);

  const [modelId, setModelId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [providerId, setProviderId] = useState("");
  const [apiKeyLabel, setApiKeyLabel] = useState("default");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [emoji, setEmoji] = useState("🤖");
  const [rpm, setRpm] = useState("1000");
  const [role, setRole] = useState<"primary" | "fallback" | "disabled">("fallback");
  const [priority, setPriority] = useState("99");
  const [accessLevel, setAccessLevel] = useState<"public" | "vip">("public");
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [isEnabled, setIsEnabled] = useState(true);

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const openAddForm = () => {
    setEditingModel(null);
    setModelId("");
    setDisplayName("");
    setProviderId(providers[0]?.id || "");
    setApiKeyLabel("default");
    setAvatarUrl("");
    setEmoji("🤖");
    setRpm("1000");
    setRole("fallback");
    setPriority("99");
    setAccessLevel("public");
    setCapabilities([]);
    setIsEnabled(true);
    setShowForm(true);
  };

  const openEditForm = (m: AIModel) => {
    setEditingModel(m);
    setModelId(m.modelId);
    setDisplayName(m.displayName);
    setProviderId(m.providerId || "");
    setApiKeyLabel(m.apiKeyLabel || "default");
    setAvatarUrl(m.avatarUrl || "");
    setEmoji(m.emoji || "🤖");
    setRpm(String(m.rpm || 1000));
    setRole(m.role || "fallback");
    setPriority(String(m.priority || 99));
    setAccessLevel(m.accessLevel || "public");
    setCapabilities(m.capabilities || []);
    setIsEnabled(m.isEnabled);
    setShowForm(true);
  };

  const handleCapabilityToggle = (capId: string) => {
    setCapabilities((prev) =>
      prev.includes(capId) ? prev.filter((id) => id !== capId) : [...prev, capId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelId || !displayName) return;

    const data: Partial<AIModel> = {
      modelId,
      displayName,
      providerId: providerId || null,
      apiKeyLabel,
      avatarUrl: avatarUrl || null,
      emoji,
      rpm: Number(rpm),
      role,
      priority: Number(priority),
      accessLevel,
      capabilities,
      isEnabled,
    };

    if (editingModel) {
      api.updateModel.mutate(
        { id: editingModel.id, ...data },
        {
          onSuccess: () => {
            setShowForm(false);
            setEditingModel(null);
          },
          onError: (err: any) => alert(`Update failed: ${err.message}`),
        }
      );
    } else {
      api.createModel.mutate(data, {
        onSuccess: () => {
          setShowForm(false);
        },
        onError: (err: any) => alert(`Save failed: ${err.message}`),
      });
    }
  };

  const confirmDelete = () => {
    if (deleteId) {
      api.deleteModel.mutate(deleteId, {
        onSuccess: () => setDeleteId(null),
        onError: (err: any) => {
          alert(`Error: ${err.message}`);
          setDeleteId(null);
        },
      });
    }
  };

  if (modelsLoading || providersLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <button
          className="ap-btn-ghost flex items-center gap-1.5 hover:border-[#E8380D]/50 hover:text-[#E8380D]"
          onClick={openAddForm}
        >
          <Plus size={14} /> Register New Model
        </button>

        <div className="text-xs text-[var(--ap-muted)] bg-white/5 px-3 py-1.5 rounded-lg flex gap-3">
          <span>
            Models: <strong>{models.length}</strong>
          </span>
          <span>
            Enabled: <strong>{models.filter((m) => m.isEnabled).length}</strong>
          </span>
          <span>
            VIP Only: <strong>{models.filter((m) => m.accessLevel === "vip").length}</strong>
          </span>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="ap-card p-5 space-y-4 animate-in slide-in-from-top-4 duration-200"
        >
          <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
            {editingModel
              ? `Edit Model: ${editingModel.displayName}`
              : "Register New AI Model"}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Model ID (Base ID)*
              </label>
              <input
                className="ap-input text-left font-mono"
                dir="ltr"
                required
                placeholder="google/gemini-2.5-pro"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Display Name*
              </label>
              <input
                className="ap-input"
                required
                placeholder="Gemini 2.5 Pro"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)] font-semibold text-[#E8380D]">
                AI Provider
              </label>
              <select
                className="ap-input bg-[#161822] text-[var(--ap-text)]"
                value={providerId}
                onChange={(e) => setProviderId(e.target.value)}
              >
                <option value="">-- No Direct Provider --</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                API Key Label
              </label>
              <input
                className="ap-input font-mono"
                placeholder="default"
                value={apiKeyLabel}
                onChange={(e) => setApiKeyLabel(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Emoji representation
              </label>
              <input
                className="ap-input"
                placeholder="🤖"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Avatar URL
              </label>
              <input
                className="ap-input text-left font-mono"
                dir="ltr"
                placeholder="https://example.com/avatar.png"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                System Role
              </label>
              <select
                className="ap-input bg-[#161822] text-[var(--ap-text)]"
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
              >
                <option value="primary">Primary</option>
                <option value="fallback">Fallback</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Fallback Priority (1 = Highest)
              </label>
              <input
                className="ap-input"
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Access Level
              </label>
              <select
                className="ap-input bg-[#161822] text-[var(--ap-text)]"
                value={accessLevel}
                onChange={(e) => setAccessLevel(e.target.value as any)}
              >
                <option value="public">Public (Everyone)</option>
                <option value="vip">VIP Only (Subscribers)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                RPM Limit
              </label>
              <input
                className="ap-input"
                type="number"
                value={rpm}
                onChange={(e) => setRpm(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-[var(--ap-muted)] font-semibold">
              Capabilities
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {AVAILABLE_CAPABILITIES.map((cap) => (
                <div
                  key={cap.id}
                  className="flex items-center gap-2 bg-white/[0.02] border border-white/5 p-2 rounded-lg"
                >
                  <input
                    type="checkbox"
                    id={`cap-${cap.id}`}
                    className="rounded border-white/10 bg-white/5 text-[#E8380D] focus:ring-[#E8380D]"
                    checked={capabilities.includes(cap.id)}
                    onChange={() => handleCapabilityToggle(cap.id)}
                  />
                  <label
                    htmlFor={`cap-${cap.id}`}
                    className="text-xs text-[var(--ap-text)] select-none cursor-pointer"
                  >
                    {cap.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="model-enabled"
              className="rounded border-white/10 bg-white/5 text-[#E8380D] focus:ring-[#E8380D]"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
            />
            <label
              htmlFor="model-enabled"
              className="text-xs text-[var(--ap-text)] select-none cursor-pointer"
            >
              Enable model immediately
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="ap-btn-ghost text-xs"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#E8380D] hover:bg-[#c62f0a] rounded-lg transition cursor-pointer"
              disabled={api.createModel.isPending || api.updateModel.isPending}
            >
              Save Model
            </button>
          </div>
        </form>
      )}

      {/* Models list */}
      <div className="space-y-3">
        {models.map((m) => {
          const prov = providers.find((p) => p.id === m.providerId);
          return (
            <div
              key={m.id}
              className="ap-card p-4 flex flex-col md:flex-row justify-between md:items-center gap-4 rounded-xl"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className="text-2xl shrink-0 mt-0.5"
                  role="img"
                  aria-label="emoji"
                >
                  {m.emoji}
                </span>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2 flex-wrap">
                    {m.displayName}
                    {m.role === "primary" && (
                      <span className="text-[10px] bg-amber-500/10 text-amber-500 border border-amber-500/20 px-2 py-0.5 rounded-full flex items-center gap-0.5 font-bold">
                        ★ Primary Model
                      </span>
                    )}
                    {m.accessLevel === "vip" && (
                      <span className="text-[10px] bg-[#E8380D]/10 text-[#E8380D] border border-[#E8380D]/20 px-2 py-0.5 rounded-full font-bold">
                        VIP
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] font-mono text-[var(--ap-muted)] truncate select-all text-left" dir="ltr">
                    {m.modelId}
                  </p>
                  <p className="text-[10px] text-[var(--ap-muted)] mt-1">
                    Provider:{" "}
                    <span className="text-white/80">
                      {prov ? prov.name : "Direct / Custom"}
                    </span>
                    {" • Key label: "}
                    <span className="font-mono text-[#E8380D]">
                      {m.apiKeyLabel}
                    </span>
                    {" • RPM limit: "}
                    <span className="font-semibold text-white/85">
                      {m.rpm}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-auto">
                <button
                  className="ap-btn-ghost text-xs hover:border-[#E8380D]/50 hover:text-[#E8380D]"
                  onClick={() => openEditForm(m)}
                >
                  Edit
                </button>
                <button
                  className="ap-btn-ghost text-xs hover:border-rose-500/50 hover:text-rose-400"
                  onClick={() => setDeleteId(m.id)}
                  disabled={m.role === "primary" || api.deleteModel.isPending}
                  title={
                    m.role === "primary" ? "Cannot delete primary model" : ""
                  }
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={deleteId !== null}
        title="Delete AI Model"
        message="Are you sure you want to permanently delete this model from the system registry?"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
