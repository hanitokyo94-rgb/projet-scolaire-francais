import React from "react";
import type { AIModel, AIProvider } from "../../types";
export interface ModelListItemProps {
  model: AIModel;
  providers: AIProvider[];
  onEdit: (model: AIModel) => void;
  onDelete: (id: string) => void;
  isDeletePending: boolean;
}
export function ModelListItem({
  model: m,
  providers,
  onEdit,
  onDelete,
  isDeletePending,
}: ModelListItemProps) {
  const prov = providers.find((p) => p.id === m.providerId);
  return (
    <div className="ap-card p-4 flex flex-col md:flex-row justify-between md:items-center gap-4 rounded-xl">
      {" "}
      <div className="flex items-start gap-3 min-w-0">
        {" "}
        <span
          className="text-2xl shrink-0 mt-0.5"
          role="img"
          aria-label="emoji"
        >
          {" "}
          {m.emoji}{" "}
        </span>{" "}
        <div className="min-w-0">
          {" "}
          <h4 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2 flex-wrap">
            {" "}
            {m.displayName}{" "}
            {m.role === "primary" && (
              <span className="text-[10px] bg-amber-500/10 text-amber-500 border border-amber-500/20 px-2 py-0.5 rounded-full flex items-center gap-0.5 font-bold">
                {" "}
                ★ Primary Model{" "}
              </span>
            )}{" "}
            {m.accessLevel === "vip" && (
              <span className="text-[10px] bg-[hsl(var(--foreground)/0.08)] text-foreground border border-[hsl(var(--foreground)/0.18)] px-2 py-0.5 rounded-full font-bold">
                {" "}
                VIP{" "}
              </span>
            )}{" "}
          </h4>{" "}
          <p
            className="text-[11px] font-mono text-[var(--ap-muted)] truncate select-all text-left"
            dir="ltr"
          >
            {" "}
            {m.modelId}{" "}
          </p>{" "}
          <p className="text-[10px] text-[var(--ap-muted)] mt-1">
            {" "}
            Provider:{" "}
            <span className="text-white/80">
              {" "}
              {prov ? prov.name : "Direct / Custom"}{" "}
            </span>{" "}
            {" • Key label: "}{" "}
            <span className="font-mono text-foreground"> {m.apiKeyLabel} </span>{" "}
            {" • RPM limit: "}{" "}
            <span className="font-semibold text-white/85"> {m.rpm} </span>{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex items-center gap-2 self-end md:self-auto">
        {" "}
        <button
          className="ap-btn-ghost text-xs hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground"
          onClick={() => onEdit(m)}
        >
          {" "}
          Edit{" "}
        </button>{" "}
        <button
          className="ap-btn-ghost text-xs hover:border-rose-500/50 hover:text-rose-400"
          onClick={() => onDelete(m.id)}
          disabled={m.role === "primary" || isDeletePending}
          title={m.role === "primary" ? "Cannot delete primary model" : ""}
        >
          {" "}
          Delete{" "}
        </button>{" "}
      </div>{" "}
    </div>
  );
}
