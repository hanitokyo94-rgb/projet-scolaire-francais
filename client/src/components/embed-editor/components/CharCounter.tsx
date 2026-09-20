import React from "react";
export function CharCounter({ value, max }: { value: string; max: number }) {
  const over = value.length > max;
  return (
    <span
      className={`text-[10px] tabular-nums font-bold select-none px-1 rounded bg-muted/70 ${over ? "text-red-400" : "text-muted-foreground"}`}
    >
      {" "}
      {value.length}/{max}{" "}
    </span>
  );
}
