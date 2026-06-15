import React, { useState } from "react";
import { Music, Plus, Trash2, Wifi, RefreshCw, Eye, EyeOff } from "lucide-react";
import { useAdminApi } from "../hooks/useAdminApi";
import { ConfirmDialog } from "./shared/ConfirmDialog";

export function LavalinkTab() {
  const api = useAdminApi();
  const { data: nodes = [], isLoading } = api.useLavalinkNodes();

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("2333");
  const [password, setPassword] = useState("");
  const [secure, setSecure] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const [pingResults, setPingResults] = useState<
    Record<
      string,
      { latency?: number; version?: string; error?: string; loading?: boolean }
    >
  >({});

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleCreateNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !host || !password) return;

    api.createLavalinkNode.mutate(
      {
        name,
        host,
        port: Number(port),
        password,
        secure,
        isEnabled: true,
      },
      {
        onSuccess: () => {
          setShowAddForm(false);
          setName("");
          setHost("");
          setPort("2333");
          setPassword("");
          setSecure(false);
        },
      }
    );
  };

  const handlePing = (id: string) => {
    setPingResults((prev) => ({ ...prev, [id]: { loading: true } }));
    api.pingLavalinkNode.mutate(id, {
      onSuccess: (res: any) => {
        setPingResults((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            latency: res.latency,
            version: res.version,
            error: res.error,
          },
        }));
      },
      onError: (err: any) => {
        setPingResults((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            error: err.message || "Ping failed",
          },
        }));
      },
    });
  };

  const handleDelete = (id: string) => {
    setDeleteId(id);
  };

  const confirmDelete = () => {
    if (deleteId) {
      api.deleteLavalinkNode.mutate(deleteId, {
        onSuccess: () => setDeleteId(null),
      });
    }
  };

  const handleReload = () => {
    api.reloadLavalink.mutate(undefined, {
      onSuccess: () => {
        alert("Lavalink reload signal sent to bot! 🎵");
      },
      onError: (err: any) => {
        alert(`Error: ${err.message}`);
      },
    });
  };

  if (isLoading) {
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
          onClick={() => setShowAddForm(!showAddForm)}
        >
          <Plus size={14} /> Add Node
        </button>

        <button
          className="px-4 py-2 text-xs font-semibold text-white bg-[#E8380D] hover:bg-[#c62f0a] rounded-lg transition flex items-center gap-2"
          onClick={handleReload}
          disabled={api.reloadLavalink.isPending}
        >
          <RefreshCw
            size={14}
            className={api.reloadLavalink.isPending ? "animate-spin" : ""}
          />
          Reload Nodes in Bot (IPC Reload)
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateNode}
          className="ap-card p-5 space-y-4 animate-in slide-in-from-top-4 duration-200"
        >
          <h3 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
            <Plus size={15} /> Add Lavalink Node
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Node Name (e.g. Primary Node)
              </label>
              <input
                className="ap-input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Host
              </label>
              <input
                className="ap-input"
                required
                placeholder="lavalink.example.com"
                value={host}
                onChange={(e) => setHost(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[var(--ap-muted)]">
                Port
              </label>
              <input
                className="ap-input"
                required
                type="number"
                value={port}
                onChange={(e) => setPort(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1 relative">
              <label className="text-xs text-[var(--ap-muted)]">
                Password
              </label>
              <div className="relative">
                <input
                  className="ap-input w-full pr-10 text-left font-mono"
                  required
                  dir="ltr"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="absolute right-3 top-2.5 text-[var(--ap-muted)] hover:text-white"
                  onClick={() => setShowPass(!showPass)}
                >
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="node-secure"
              className="rounded border-white/10 bg-white/5 text-[#E8380D] focus:ring-[#E8380D]"
              checked={secure}
              onChange={(e) => setSecure(e.target.checked)}
            />
            <label htmlFor="node-secure" className="text-xs text-[var(--ap-text)] cursor-pointer">
              Secure connection (SSL / HTTPS)
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="ap-btn-ghost text-xs"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#E8380D] hover:bg-[#c62f0a] rounded-lg transition"
              disabled={api.createLavalinkNode.isPending}
            >
              {api.createLavalinkNode.isPending ? "Saving..." : "Save Node"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {nodes.length === 0 && (
          <p className="text-center text-[var(--ap-muted)] py-16">
            No Lavalink nodes registered yet.
          </p>
        )}
        {nodes.map((node) => {
          const ping = pingResults[node.id];
          return (
            <div
              key={node.id}
              className="ap-card p-5 flex flex-col md:flex-row justify-between md:items-center gap-4 rounded-xl"
            >
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-orange-500/10 text-[#E8380D] rounded-xl mt-0.5">
                  <Music size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
                    {node.name}
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-[var(--ap-muted)] font-mono">
                      {node.secure ? "Secure" : "Insecure"}
                    </span>
                  </h4>
                  <p className="text-xs text-[var(--ap-muted)] font-mono mt-1 select-all text-left" dir="ltr">
                    {node.host}:{node.port}
                  </p>

                  {/* Ping output info */}
                  {ping && (
                    <div className="mt-2.5 flex items-center gap-3">
                      {ping.loading && (
                        <span className="text-xs text-[var(--ap-muted)] flex items-center gap-1.5">
                          <RefreshCw size={11} className="animate-spin" /> Pinging...
                        </span>
                      )}

                      {!ping.loading && ping.error && (
                        <span className="text-xs text-rose-400">
                          Error: {ping.error}
                        </span>
                      )}

                      {!ping.loading && ping.latency !== undefined && (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-emerald-400 font-semibold font-mono">
                            🏓 {ping.latency}ms
                          </span>
                          {ping.version && (
                            <span className="text-[10px] text-[var(--ap-muted)] font-mono">
                              (Lavalink v{ping.version.trim()})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 self-end md:self-auto">
                <button
                  className="ap-btn-ghost text-xs hover:border-[#E8380D]/50 hover:text-[#E8380D]"
                  onClick={() => handlePing(node.id)}
                  disabled={ping?.loading}
                >
                  <Wifi size={13} />
                  Ping Node
                </button>
                <button
                  className="ap-btn-ghost text-xs hover:border-rose-500/50 hover:text-rose-400"
                  onClick={() => handleDelete(node.id)}
                  disabled={api.deleteLavalinkNode.isPending}
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={deleteId !== null}
        title="Delete Lavalink Node"
        message="Are you sure you want to delete this Lavalink node? It will be removed from bot config."
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
