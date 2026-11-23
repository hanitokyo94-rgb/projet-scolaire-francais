import React, { useState, useEffect } from "react";
import type { AIModel, AIProvider } from "../../types";
const AVAILABLE_CAPABILITIES = [
  { id: "vision", label: "Vision (Image Inputs)" },
  { id: "fc", label: "Function Calling (Tool Use)" },
  { id: "streaming", label: "Streaming (Token-by-Token)" },
  { id: "long_context", label: "Long Context" },
  { id: "code", label: "Code Execution" },
  { id: "reasoning", label: "Reasoning (Deep Thinking)" },
];
export interface ModelFormProps {
  editingModel: AIModel | null;
  providers: AIProvider[];
  onSubmit: (data: Partial<AIModel>) => void;
  onCancel: () => void;
  isPending: boolean;
}
export function ModelForm({
  editingModel,
  providers,
  onSubmit,
  onCancel,
  isPending,
}: ModelFormProps) {
  const [modelId, setModelId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [providerId, setProviderId] = useState("");
  const [apiKeyLabel, setApiKeyLabel] = useState("default");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [emoji, setEmoji] = useState("🤖");
  const [rpm, setRpm] = useState("1000");
  const [role, setRole] = useState<"primary" | "fallback" | "disabled">(
    "fallback",
  );
  const [priority, setPriority] = useState("99");
  const [accessLevel, setAccessLevel] = useState<"public" | "vip">("public");
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [isEnabled, setIsEnabled] = useState(true);
  useEffect(() => {
    if (editingModel) {
      setModelId(editingModel.modelId);
      setDisplayName(editingModel.displayName);
      setProviderId(editingModel.providerId || "");
      setApiKeyLabel(editingModel.apiKeyLabel || "default");
      setAvatarUrl(editingModel.avatarUrl || "");
      setEmoji(editingModel.emoji || "🤖");
      setRpm(String(editingModel.rpm || 1000));
      setRole(editingModel.role || "fallback");
      setPriority(String(editingModel.priority || 99));
      setAccessLevel(editingModel.accessLevel || "public");
      setCapabilities(editingModel.capabilities || []);
      setIsEnabled(editingModel.isEnabled);
    } else {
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
    }
  }, [editingModel, providers]);
  const handleCapabilityToggle = (capId: string) => {
    setCapabilities((prev) =>
      prev.includes(capId)
        ? prev.filter((id) => id !== capId)
        : [...prev, capId],
    );
  };
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelId || !displayName) return;
    onSubmit({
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
    });
  };
  return (
    <form
      onSubmit={handleSubmit}
      className="ap-card p-5 space-y-4 animate-in slide-in-from-top-4 duration-200"
    >
      {" "}
      <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
        {" "}
        {editingModel
          ? `Edit Model: ${editingModel.displayName}`
          : "Register New AI Model"}{" "}
      </h3>{" "}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Model ID (Base ID)*{" "}
          </label>{" "}
          <input
            className="ap-input text-left font-mono"
            dir="ltr"
            required
            placeholder="google/gemini-2.5-pro"
            value={modelId}
            onChange={(e) => setModelId(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Display Name*{" "}
          </label>{" "}
          <input
            className="ap-input"
            required
            placeholder="Gemini 2.5 Pro"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)] font-semibold text-foreground">
            {" "}
            AI Provider{" "}
          </label>{" "}
          <select
            className="ap-input bg-[#161822] text-[var(--ap-text)]"
            value={providerId}
            onChange={(e) => setProviderId(e.target.value)}
          >
            {" "}
            <option value="">-- No Direct Provider --</option>{" "}
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {" "}
                {p.name}{" "}
              </option>
            ))}{" "}
          </select>{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            API Key Label{" "}
          </label>{" "}
          <input
            className="ap-input font-mono"
            placeholder="default"
            value={apiKeyLabel}
            onChange={(e) => setApiKeyLabel(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Emoji representation{" "}
          </label>{" "}
          <input
            className="ap-input"
            placeholder="🤖"
            value={emoji}
            onChange={(e) => setEmoji(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Avatar URL{" "}
          </label>{" "}
          <input
            className="ap-input text-left font-mono"
            dir="ltr"
            placeholder="https://example.com/avatar.png"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            System Role{" "}
          </label>{" "}
          <select
            className="ap-input bg-[#161822] text-[var(--ap-text)]"
            value={role}
            onChange={(e) => setRole(e.target.value as any)}
          >
            {" "}
            <option value="primary">Primary</option>{" "}
            <option value="fallback">Fallback</option>{" "}
            <option value="disabled">Disabled</option>{" "}
          </select>{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Fallback Priority (1 = Highest){" "}
          </label>{" "}
          <input
            className="ap-input"
            type="number"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Access Level{" "}
          </label>{" "}
          <select
            className="ap-input bg-[#161822] text-[var(--ap-text)]"
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value as any)}
          >
            {" "}
            <option value="public">Public (Everyone)</option>{" "}
            <option value="vip">VIP Only (Subscribers)</option>{" "}
          </select>{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            RPM Limit{" "}
          </label>{" "}
          <input
            className="ap-input"
            type="number"
            value={rpm}
            onChange={(e) => setRpm(e.target.value)}
          />{" "}
        </div>{" "}
      </div>{" "}
      <div className="space-y-2">
        {" "}
        <label className="text-xs text-[var(--ap-muted)] font-semibold">
          {" "}
          Capabilities{" "}
        </label>{" "}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {" "}
          {AVAILABLE_CAPABILITIES.map((cap) => (
            <div
              key={cap.id}
              className="flex items-center gap-2 bg-white/[0.02] border border-white/5 p-2 rounded-lg"
            >
              {" "}
              <input
                type="checkbox"
                id={`cap-${cap.id}`}
                className="rounded border-white/10 bg-white/5 text-foreground focus:ring-[hsl(var(--foreground)/0.3)]"
                checked={capabilities.includes(cap.id)}
                onChange={() => handleCapabilityToggle(cap.id)}
              />{" "}
              <label
                htmlFor={`cap-${cap.id}`}
                className="text-xs text-[var(--ap-text)] select-none cursor-pointer"
              >
                {" "}
                {cap.label}{" "}
              </label>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex items-center gap-2">
        {" "}
        <input
          type="checkbox"
          id="model-enabled"
          className="rounded border-white/10 bg-white/5 text-foreground focus:ring-[hsl(var(--foreground)/0.3)]"
          checked={isEnabled}
          onChange={(e) => setIsEnabled(e.target.checked)}
        />{" "}
        <label
          htmlFor="model-enabled"
          className="text-xs text-[var(--ap-text)] select-none cursor-pointer"
        >
          {" "}
          Enable model immediately{" "}
        </label>{" "}
      </div>{" "}
      <div className="flex justify-end gap-2 pt-2">
        {" "}
        <button
          type="button"
          className="ap-btn-ghost text-xs"
          onClick={onCancel}
        >
          {" "}
          Cancel{" "}
        </button>{" "}
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold text-[hsl(var(--background))] bg-[hsl(var(--foreground))] hover:opacity-90 rounded-[10px] transition cursor-pointer"
          disabled={isPending}
        >
          {" "}
          Save Model{" "}
        </button>{" "}
      </div>{" "}
    </form>
  );
}
