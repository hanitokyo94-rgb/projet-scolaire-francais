import React from "react";
import { Plus } from "lucide-react";
export function ProviderForm({
  handleCreateProvider,
  name,
  setName,
  baseUrl,
  setBaseUrl,
  setShowAddForm,
  api,
}: any) {
  return (
    <form
      onSubmit={handleCreateProvider}
      className="ap-card p-5 space-y-4 animate-in slide-in-from-top-4 duration-200"
    >
      {" "}
      <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
        {" "}
        <Plus size={15} /> Add AI Provider{" "}
      </h3>{" "}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Provider Name (e.g. OpenAI API){" "}
          </label>{" "}
          <input
            className="ap-input"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            {" "}
            Base URL{" "}
          </label>{" "}
          <input
            className="ap-input text-left"
            dir="ltr"
            required
            placeholder="https://api.openai.com/v1"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
          />{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex justify-end gap-2">
        {" "}
        <button
          type="button"
          className="ap-btn-ghost text-xs"
          onClick={() => setShowAddForm(false)}
        >
          {" "}
          Cancel{" "}
        </button>{" "}
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold text-[hsl(var(--background))] bg-[hsl(var(--foreground))] hover:opacity-90 rounded-[10px] transition"
          disabled={api.createProvider.isPending}
        >
          {" "}
          Save Provider{" "}
        </button>{" "}
      </div>{" "}
    </form>
  );
}
