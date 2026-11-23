import React from "react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Eye, EyeOff, Globe, Key } from "@/components/ui/glass-icons";
export function ProviderCard({
  prov,
  testResult,
  handleTestProvider,
  handleDeleteProvider,
  api,
  newKeyLabel,
  setNewKeyLabel,
  newKeyVal,
  setNewKeyVal,
  showKeyVal,
  setShowKeyVal,
  handleAddKey,
  handleDeleteKey,
}: any) {
  return (
    <div className="ap-card p-5 space-y-4 rounded-xl">
      {" "}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
        {" "}
        <div className="flex items-start gap-3">
          {" "}
          <div className="p-2.5 text-foreground mt-0.5">
            {" "}
            <Globe size={18} />{" "}
          </div>{" "}
          <div>
            {" "}
            <h4 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
              {" "}
              {prov.name}{" "}
              <span
                className={`h-2 w-2 rounded-full ${prov.isActive ? "bg-emerald-500" : "bg-slate-500"}`}
              />{" "}
            </h4>{" "}
            <p
              className="text-xs text-[var(--ap-muted)] font-mono mt-1 select-all text-left"
              dir="ltr"
            >
              {" "}
              {prov.baseUrl}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex items-center gap-2 self-end md:self-auto">
          {" "}
          <button
            className="ap-btn-ghost text-xs hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground"
            onClick={() => handleTestProvider(prov.id)}
            disabled={testResult?.loading}
          >
            {" "}
            <Globe size={13} /> Test Connection{" "}
          </button>{" "}
          <button
            className="ap-btn-ghost text-xs hover:border-rose-500/50 hover:text-rose-400"
            onClick={() => handleDeleteProvider(prov.id)}
            disabled={api.deleteProvider.isPending}
          >
            {" "}
            <Trash2 size={13} /> Delete Provider{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
      {testResult && (
        <div className="text-xs p-2.5 bg-black/20 rounded-lg flex items-center gap-2">
          {" "}
          {testResult.loading && (
            <span className="text-[var(--ap-muted)]">
              {" "}
              Testing connection...{" "}
            </span>
          )}{" "}
          {!testResult.loading && testResult.error && (
            <span className="text-rose-400">Error: {testResult.error}</span>
          )}{" "}
          {!testResult.loading && !testResult.error && (
            <span className="text-emerald-400 font-semibold">
              {" "}
              ✓ Connected successfully ({testResult.latency}ms){" "}
            </span>
          )}{" "}
        </div>
      )}{" "}
      <div className="space-y-3">
        {" "}
        <h5 className="text-xs font-semibold text-[var(--ap-text)] flex items-center gap-1.5">
          {" "}
          <Key size={13} /> Configured API Keys{" "}
        </h5>{" "}
        <div className="space-y-1.5 pl-3">
          {" "}
          {prov.apiKeys.length === 0 && (
            <p className="text-xs text-[var(--ap-muted)] italic">
              {" "}
              No keys added for this provider yet.{" "}
            </p>
          )}{" "}
          {prov.apiKeys.map((k: any) => (
            <div
              key={k.label}
              className="flex items-center justify-between gap-3 bg-white/[0.02] border border-white/5 px-3 py-2 rounded-lg"
            >
              {" "}
              <div className="flex items-center gap-2 min-w-0">
                {" "}
                <span className="text-xs font-semibold text-foreground font-mono bg-orange-500/10 px-1.5 py-0.5 rounded shrink-0">
                  {" "}
                  {k.label}{" "}
                </span>{" "}
                <span
                  className="text-xs text-[var(--ap-muted)] font-mono select-all truncate text-left"
                  dir="ltr"
                >
                  {" "}
                  {k.key}{" "}
                </span>{" "}
              </div>{" "}
              <button
                className="p-1 hover:bg-rose-500/10 hover:text-rose-400 border-0 bg-transparent text-[var(--ap-muted)] rounded-[10px] transition cursor-pointer"
                onClick={() => handleDeleteKey(prov.id, k.label)}
              >
                {" "}
                <Trash2 size={12} />{" "}
              </button>{" "}
            </div>
          ))}{" "}
        </div>{" "}
        <div className="flex items-center gap-3 bg-white/[0.01] border border-dashed border-white/5 p-3 rounded-lg flex-wrap">
          {" "}
          <input
            className="ap-input text-xs flex-1 min-w-[120px]"
            placeholder="Key label (e.g. default)"
            value={newKeyLabel || ""}
            onChange={(e) => setNewKeyLabel(e.target.value)}
          />{" "}
          <div className="relative flex-1 min-w-[200px]">
            {" "}
            <input
              className="ap-input text-xs w-full pr-10 text-left"
              dir="ltr"
              type={showKeyVal ? "text" : "password"}
              placeholder="sk-..."
              value={newKeyVal || ""}
              onChange={(e) => setNewKeyVal(e.target.value)}
            />{" "}
            <button
              className="absolute right-2 top-2 text-[var(--ap-muted)] hover:text-white"
              type="button"
              onClick={() => setShowKeyVal(!showKeyVal)}
            >
              {" "}
              {showKeyVal ? <EyeOff size={13} /> : <Eye size={13} />}{" "}
            </button>{" "}
          </div>{" "}
          <button
            className="px-3 py-1.5 bg-[hsl(var(--foreground))] hover:opacity-90 text-[hsl(var(--background))] rounded-[10px] text-xs transition cursor-pointer"
            onClick={() => handleAddKey(prov.id)}
            disabled={
              !newKeyLabel || !newKeyVal || api.addProviderKey.isPending
            }
          >
            {" "}
            Save Key{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
