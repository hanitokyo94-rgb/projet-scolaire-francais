import { Trash2 } from "@/components/ui/glass-icons";
import { Music, RefreshCw, Wifi } from "@/components/ui/glass-icons";
interface PingResult {
  latency?: number;
  version?: string;
  error?: string;
  loading?: boolean;
}
interface LavalinkNode {
  id: string;
  name: string;
  host: string;
  port: number;
  secure: boolean;
}
interface LavalinkNodeCardProps {
  node: LavalinkNode;
  ping?: PingResult;
  onPing: (id: string) => void;
  onDelete: (id: string) => void;
  deletePending: boolean;
}
export function LavalinkNodeCard({
  node,
  ping,
  onPing,
  onDelete,
  deletePending,
}: LavalinkNodeCardProps) {
  return (
    <div className="ap-card p-5 flex flex-col md:flex-row justify-between md:items-center gap-4 rounded-xl">
      {" "}
      <div className="flex items-start gap-3">
        {" "}
        <div className="p-2.5 text-foreground mt-0.5">
          {" "}
          <Music size={18} />{" "}
        </div>{" "}
        <div>
          {" "}
          <h4 className="text-sm font-semibold text-[var(--ap-text)] flex items-center gap-2">
            {" "}
            {node.name}{" "}
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-[var(--ap-muted)] font-mono">
              {" "}
              {node.secure ? "Secure" : "Insecure"}{" "}
            </span>{" "}
          </h4>{" "}
          <p
            className="text-xs text-[var(--ap-muted)] font-mono mt-1 select-all text-left"
            dir="ltr"
          >
            {" "}
            {node.host}:{node.port}{" "}
          </p>{" "}
          {ping && (
            <div className="mt-2.5 flex items-center gap-3">
              {" "}
              {ping.loading && (
                <span className="text-xs text-[var(--ap-muted)] flex items-center gap-1.5">
                  {" "}
                  <RefreshCw size={11} className="animate-spin" />{" "}
                  Pinging...{" "}
                </span>
              )}{" "}
              {!ping.loading && ping.error && (
                <span className="text-xs text-rose-400">
                  Error: {ping.error}
                </span>
              )}{" "}
              {!ping.loading && ping.latency !== undefined && (
                <div className="flex items-center gap-2 text-xs">
                  {" "}
                  <span className="text-emerald-400 font-semibold font-mono">
                    🏓 {ping.latency}ms
                  </span>{" "}
                  {ping.version && (
                    <span className="text-[10px] text-[var(--ap-muted)] font-mono">
                      {" "}
                      (Lavalink v{ping.version.trim()}){" "}
                    </span>
                  )}{" "}
                </div>
              )}{" "}
            </div>
          )}{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex items-center gap-3 self-end md:self-auto">
        {" "}
        <button
          className="ap-btn-ghost text-xs hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground"
          onClick={() => onPing(node.id)}
          disabled={ping?.loading}
        >
          {" "}
          <Wifi size={13} /> Ping Node{" "}
        </button>{" "}
        <button
          className="ap-btn-ghost text-xs hover:border-rose-500/50 hover:text-rose-400"
          onClick={() => onDelete(node.id)}
          disabled={deletePending}
        >
          {" "}
          <Trash2 size={13} /> Delete{" "}
        </button>{" "}
      </div>{" "}
    </div>
  );
}
