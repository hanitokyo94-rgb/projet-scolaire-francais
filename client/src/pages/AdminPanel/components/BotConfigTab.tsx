import React, { useState, useEffect } from "react";
import { AlertCircle, Save, Settings } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
export function BotConfigTab() {
  const api = useAdminApi();
  const { data: config = {}, isLoading: configLoading } = api.useBotConfig();
  const { data: models = [], isLoading: modelsLoading } = api.useAIModels();
  const [primaryModel, setPrimaryModel] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(4096);
  const [rpmLimit, setRpmLimit] = useState(100);
  const [fallbackEnabled, setFallbackEnabled] = useState(true);
  const [codeRunnerEnabled, setCodeRunnerEnabled] = useState(false);
  const [aiLoggingEnabled, setAiLoggingEnabled] = useState(true);
  useEffect(() => {
    if (config && Object.keys(config).length > 0) {
      if (config.primaryModel) setPrimaryModel(config.primaryModel);
      if (config.temperature) setTemperature(Number(config.temperature));
      if (config.maxTokens) setMaxTokens(Number(config.maxTokens));
      if (config.rpmLimit) setRpmLimit(Number(config.rpmLimit));
      if (config.fallbackEnabled)
        setFallbackEnabled(config.fallbackEnabled === "true");
      if (config.codeRunnerEnabled)
        setCodeRunnerEnabled(config.codeRunnerEnabled === "true");
      if (config.aiLoggingEnabled)
        setAiLoggingEnabled(config.aiLoggingEnabled === "true");
    }
  }, [config]);
  useEffect(() => {
    if (!primaryModel && models.length > 0) {
      const pm = models.find((m) => m.role === "primary" && m.isEnabled);
      if (pm) setPrimaryModel(pm.modelId);
    }
  }, [models, primaryModel]);
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const settingsStr: Record<string, string> = {
      primaryModel,
      temperature: String(temperature),
      maxTokens: String(maxTokens),
      rpmLimit: String(rpmLimit),
      fallbackEnabled: String(fallbackEnabled),
      codeRunnerEnabled: String(codeRunnerEnabled),
      aiLoggingEnabled: String(aiLoggingEnabled),
    };
    api.updateBotConfig.mutate(settingsStr, {
      onSuccess: () => {
        alert("Bot configuration saved successfully! 💾");
      },
      onError: (err: any) => {
        alert(`Failed to save settings: ${err.message}`);
      },
    });
  };
  if (configLoading || modelsLoading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="ap-spinner" />{" "}
      </div>
    );
  }
  const enabledModels = models.filter((m) => m.isEnabled);
  return (
    <form onSubmit={handleSave} className="space-y-6">
      {" "}
      <div className="ap-card p-6 space-y-6 rounded-xl bg-[var(--ap-surface)] border border-[var(--ap-border)]">
        {" "}
        <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2 border-b border-white/5 pb-3">
          {" "}
          <Settings size={16} className="text-foreground" /> Global Bot & AI
          Settings{" "}
        </h3>{" "}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {" "}
          {/* Primary Model */}{" "}
          <div className="flex flex-col gap-1.5">
            {" "}
            <label className="text-xs font-semibold text-[var(--ap-text)]">
              {" "}
              Primary Response Model{" "}
            </label>{" "}
            <select
              className="ap-input bg-[#161822] text-xs font-mono"
              value={primaryModel}
              onChange={(e) => setPrimaryModel(e.target.value)}
            >
              {" "}
              <option value="">-- Choose Model --</option>{" "}
              {enabledModels.map((m) => (
                <option key={m.id} value={m.modelId}>
                  {" "}
                  {m.emoji} {m.displayName} ({m.modelId}){" "}
                </option>
              ))}{" "}
            </select>{" "}
            <p className="text-[10px] text-[var(--ap-muted)]">
              {" "}
              The primary model the bot uses as the default provider for chat
              interactions.{" "}
            </p>{" "}
          </div>{" "}
          {/* RPM Limit */}{" "}
          <div className="flex flex-col gap-1.5">
            {" "}
            <label className="text-xs font-semibold text-[var(--ap-text)]">
              {" "}
              Global Requests Per Minute (RPM) Limit{" "}
            </label>{" "}
            <input
              className="ap-input text-xs"
              type="number"
              value={rpmLimit}
              onChange={(e) => setRpmLimit(Number(e.target.value))}
            />{" "}
            <p className="text-[10px] text-[var(--ap-muted)]">
              {" "}
              Maximum request count that all users combined can submit in one
              minute.{" "}
            </p>{" "}
          </div>{" "}
          {/* Temperature */}{" "}
          <div className="flex flex-col gap-2">
            {" "}
            <div className="flex justify-between items-center text-xs">
              {" "}
              <span className="font-semibold text-[var(--ap-text)]">
                {" "}
                Creativity (Temperature):{" "}
              </span>{" "}
              <span className="font-mono text-foreground">
                {temperature}
              </span>{" "}
            </div>{" "}
            <input
              type="range"
              min="0.0"
              max="1.5"
              step="0.1"
              className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#F97316]"
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
            />{" "}
            <div className="flex justify-between text-[10px] text-[var(--ap-muted)]">
              {" "}
              <span>More Precise (0.0)</span>{" "}
              <span>More Creative (1.5)</span>{" "}
            </div>{" "}
          </div>{" "}
          {/* Max Tokens */}{" "}
          <div className="flex flex-col gap-1.5">
            {" "}
            <label className="text-xs font-semibold text-[var(--ap-text)]">
              {" "}
              Max Response Tokens{" "}
            </label>{" "}
            <input
              className="ap-input text-xs"
              type="number"
              value={maxTokens}
              onChange={(e) => setMaxTokens(Number(e.target.value))}
            />{" "}
            <p className="text-[10px] text-[var(--ap-muted)]">
              {" "}
              Sets the upper limit of response size from models to optimize API
              expenses.{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="border-t border-white/5 pt-4 space-y-4">
          {" "}
          <h4 className="text-xs font-semibold text-[var(--ap-text)]">
            {" "}
            Advanced Runtime Options{" "}
          </h4>{" "}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {" "}
            {/* Fallback switch */}{" "}
            <div className="flex items-start gap-2.5 bg-white/[0.01] border border-white/5 p-3 rounded-lg">
              {" "}
              <input
                type="checkbox"
                id="fallback-toggle"
                className="rounded border-white/10 bg-white/5 text-foreground focus:ring-[hsl(var(--foreground)/0.3)] mt-0.5"
                checked={fallbackEnabled}
                onChange={(e) => setFallbackEnabled(e.target.checked)}
              />{" "}
              <div>
                {" "}
                <label
                  htmlFor="fallback-toggle"
                  className="text-xs font-semibold text-[var(--ap-text)] cursor-pointer select-none"
                >
                  {" "}
                  Automatic Fallback{" "}
                </label>{" "}
                <p className="text-[10px] text-[var(--ap-muted)] mt-0.5">
                  {" "}
                  Route questions to fallback models instantly if primary model
                  request fails.{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            {/* Code sandbox runner */}{" "}
            <div className="flex items-start gap-2.5 bg-white/[0.01] border border-white/5 p-3 rounded-lg">
              {" "}
              <input
                type="checkbox"
                id="coderunner-toggle"
                className="rounded border-white/10 bg-white/5 text-foreground focus:ring-[hsl(var(--foreground)/0.3)] mt-0.5"
                checked={codeRunnerEnabled}
                onChange={(e) => setCodeRunnerEnabled(e.target.checked)}
              />{" "}
              <div>
                {" "}
                <label
                  htmlFor="coderunner-toggle"
                  className="text-xs font-semibold text-[var(--ap-text)] cursor-pointer select-none"
                >
                  {" "}
                  Code Runner Sandbox{" "}
                </label>{" "}
                <p className="text-[10px] text-[var(--ap-muted)] mt-0.5">
                  {" "}
                  Allows models to run experimental Python code inside secure
                  isolated environments.{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            {/* Logging conversations */}{" "}
            <div className="flex items-start gap-2.5 bg-white/[0.01] border border-white/5 p-3 rounded-lg">
              {" "}
              <input
                type="checkbox"
                id="logging-toggle"
                className="rounded border-white/10 bg-white/5 text-foreground focus:ring-[hsl(var(--foreground)/0.3)] mt-0.5"
                checked={aiLoggingEnabled}
                onChange={(e) => setAiLoggingEnabled(e.target.checked)}
              />{" "}
              <div>
                {" "}
                <label
                  htmlFor="logging-toggle"
                  className="text-xs font-semibold text-[var(--ap-text)] cursor-pointer select-none"
                >
                  {" "}
                  Log AI Conversations{" "}
                </label>{" "}
                <p className="text-[10px] text-[var(--ap-muted)] mt-0.5">
                  {" "}
                  Save question and response logs in the database for auditing
                  and stats.{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        {enabledModels.length === 0 && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg flex items-center gap-2">
            {" "}
            <AlertCircle size={14} /> Warning: No AI models are currently
            enabled! This will disable AI chat functions completely.{" "}
          </div>
        )}{" "}
        <div className="flex justify-end pt-2 border-t border-white/5">
          {" "}
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-bold text-[hsl(var(--background))] bg-[hsl(var(--foreground))] hover:opacity-90 rounded-[10px] transition flex items-center gap-1.5 cursor-pointer"
            disabled={api.updateBotConfig.isPending}
          >
            {" "}
            <Save size={14} />{" "}
            {api.updateBotConfig.isPending ? "Saving..." : "Save Settings"}{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </form>
  );
}
