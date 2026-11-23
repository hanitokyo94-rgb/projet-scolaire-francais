import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Eye, EyeOff } from "@/components/ui/glass-icons";
interface LavalinkAddFormProps {
  onSubmit: (data: {
    name: string;
    host: string;
    port: number;
    password: string;
    secure: boolean;
  }) => void;
  onCancel: () => void;
  isPending: boolean;
}
export function LavalinkAddForm({
  onSubmit,
  onCancel,
  isPending,
}: LavalinkAddFormProps) {
  const [name, setName] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("2333");
  const [password, setPassword] = useState("");
  const [secure, setSecure] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !host || !password) return;
    onSubmit({ name, host, port: Number(port), password, secure });
  };
  return (
    <form
      onSubmit={handleSubmit}
      className="ap-card p-5 space-y-4 animate-in slide-in-from-top-4 duration-200"
    >
      {" "}
      <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
        {" "}
        <Plus size={15} /> Add Lavalink Node{" "}
      </h3>{" "}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            Node Name (e.g. Primary Node)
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
          <label className="text-xs text-[var(--ap-muted)]">Host</label>{" "}
          <input
            className="ap-input"
            required
            placeholder="lavalink.example.com"
            value={host}
            onChange={(e) => setHost(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">Port</label>{" "}
          <input
            className="ap-input"
            required
            type="number"
            value={port}
            onChange={(e) => setPort(e.target.value)}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-1 relative">
          {" "}
          <label className="text-xs text-[var(--ap-muted)]">
            Password
          </label>{" "}
          <div className="relative">
            {" "}
            <input
              className="ap-input w-full pr-10 text-left font-mono"
              required
              dir="ltr"
              type={showPass ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />{" "}
            <button
              type="button"
              className="absolute right-3 top-2.5 text-[var(--ap-muted)] hover:text-white"
              onClick={() => setShowPass(!showPass)}
            >
              {" "}
              {showPass ? <EyeOff size={14} /> : <Eye size={14} />}{" "}
            </button>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex items-center gap-2">
        {" "}
        <input
          type="checkbox"
          id="node-secure"
          className="rounded border-white/10 bg-white/5 text-foreground focus:ring-[hsl(var(--foreground)/0.3)]"
          checked={secure}
          onChange={(e) => setSecure(e.target.checked)}
        />{" "}
        <label
          htmlFor="node-secure"
          className="text-xs text-[var(--ap-text)] cursor-pointer"
        >
          Secure connection (SSL / HTTPS)
        </label>{" "}
      </div>{" "}
      <div className="flex justify-end gap-2">
        {" "}
        <button
          type="button"
          className="ap-btn-ghost text-xs"
          onClick={onCancel}
        >
          Cancel
        </button>{" "}
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold text-[hsl(var(--background))] bg-[hsl(var(--foreground))] hover:opacity-90 rounded-[10px] transition"
          disabled={isPending}
        >
          {" "}
          {isPending ? "Saving..." : "Save Node"}{" "}
        </button>{" "}
      </div>{" "}
    </form>
  );
}
