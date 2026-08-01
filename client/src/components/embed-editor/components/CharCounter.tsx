import React from "react";
export function CharCounter({ value, max }: { value: string; max: number }) {
  const over = value.length > max;
  return (
    <span
      className={`text-[10px] tabular-nums font-bold select-none px-1 rounded bg-[#111214]/60 ${over ? "text-red-400" : "text-zinc-400"}`}
    >
      {" "}
      {value.length}/{max}{" "}
    </span>
  );
}
