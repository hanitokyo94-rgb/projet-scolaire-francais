import { useState } from "react";
import { Plus } from "lucide-react";
import { RefreshCw } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
import { ConfirmDialog } from "./shared/ConfirmDialog";
import { LavalinkNodeCard } from "./LavalinkNodeCard";
import { LavalinkAddForm } from "./LavalinkAddForm";
export function LavalinkTab() {
  const api = useAdminApi();
  const { data: nodes = [], isLoading } = api.useLavalinkNodes();
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pingResults, setPingResults] = useState<
    Record<
      string,
      { latency?: number; version?: string; error?: string; loading?: boolean }
    >
  >({});
  const handleCreate = (data: {
    name: string;
    host: string;
    port: number;
    password: string;
    secure: boolean;
  }) => {
    api.createLavalinkNode.mutate(
      { ...data, isEnabled: true },
      { onSuccess: () => setShowAddForm(false) },
    );
  };
  const handlePing = (id: string) => {
    setPingResults((prev) => ({ ...prev, [id]: { loading: true } }));
    api.pingLavalinkNode.mutate(id, {
      onSuccess: (res: any) =>
        setPingResults((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            latency: res.latency,
            version: res.version,
            error: res.error,
          },
        })),
      onError: (err: any) =>
        setPingResults((prev) => ({
          ...prev,
          [id]: { loading: false, error: err.message || "Ping failed" },
        })),
    });
  };
  const confirmDelete = () => {
    if (deleteId)
      api.deleteLavalinkNode.mutate(deleteId, {
        onSuccess: () => setDeleteId(null),
      });
  };
  const handleReload = () => {
    api.reloadLavalink.mutate(undefined, {
      onSuccess: () => alert("Lavalink reload signal sent to bot! 🎵"),
      onError: (err: any) => alert(`Error: ${err.message}`),
    });
  };
  if (isLoading)
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  return (
    <div className="space-y-6">
      {" "}
      <div className="flex justify-between items-center flex-wrap gap-3">
        {" "}
        <button
          className="ap-btn-ghost flex items-center gap-1.5 hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground"
          onClick={() => setShowAddForm(!showAddForm)}
        >
          {" "}
          <Plus size={14} /> Add Node{" "}
        </button>{" "}
        <button
          className="px-4 py-2 text-xs font-semibold text-[hsl(var(--background))] bg-[hsl(var(--foreground))] hover:opacity-90 rounded-[10px] transition flex items-center gap-2"
          onClick={handleReload}
          disabled={api.reloadLavalink.isPending}
        >
          {" "}
          <RefreshCw
            size={14}
            className={api.reloadLavalink.isPending ? "animate-spin" : ""}
          />{" "}
          Reload Nodes in Bot (IPC Reload){" "}
        </button>{" "}
      </div>{" "}
      {showAddForm && (
        <LavalinkAddForm
          onSubmit={handleCreate}
          onCancel={() => setShowAddForm(false)}
          isPending={api.createLavalinkNode.isPending}
        />
      )}{" "}
      <div className="space-y-3">
        {" "}
        {nodes.length === 0 && (
          <p className="text-center text-[var(--ap-muted)] py-16">
            No Lavalink nodes registered yet.
          </p>
        )}{" "}
        {nodes.map((node) => (
          <LavalinkNodeCard
            key={node.id}
            node={node}
            ping={pingResults[node.id]}
            onPing={handlePing}
            onDelete={setDeleteId}
            deletePending={api.deleteLavalinkNode.isPending}
          />
        ))}{" "}
      </div>{" "}
      <ConfirmDialog
        isOpen={deleteId !== null}
        title="Delete Lavalink Node"
        message="Are you sure you want to delete this Lavalink node? It will be removed from bot config."
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />{" "}
    </div>
  );
}
