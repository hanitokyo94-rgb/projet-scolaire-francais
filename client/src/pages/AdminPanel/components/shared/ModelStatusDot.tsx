import React from "react";
interface Props {
  status?: "online" | "offline" | "degraded";
  isEnabled?: boolean;
}
export function ModelStatusDot({ status, isEnabled }: Props) {
  if (isEnabled === false) {
    return (
      <span className="relative flex h-2.5 w-2.5" title="معطّل">
        {" "}
        <span className="absolute inline-flex h-full w-full rounded-full bg-slate-600 opacity-75"></span>{" "}
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-slate-500"></span>{" "}
      </span>
    );
  }
  if (status === "online") {
    return (
      <span className="relative flex h-2.5 w-2.5" title="متصل">
        {" "}
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>{" "}
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>{" "}
      </span>
    );
  }
  if (status === "degraded") {
    return (
      <span className="relative flex h-2.5 w-2.5" title="استجابة متأخرة">
        {" "}
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>{" "}
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>{" "}
      </span>
    );
  }
  return (
    <span className="relative flex h-2.5 w-2.5" title="غير متصل">
      {" "}
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>{" "}
      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>{" "}
    </span>
  );
}
