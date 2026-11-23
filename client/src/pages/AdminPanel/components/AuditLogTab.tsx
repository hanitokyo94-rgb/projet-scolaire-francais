import React from "react";
import { Activity, Ban, Clock, RefreshCw, Settings, ShieldAlert } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return "now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return `${Math.floor(diff / 86_400_000)}d`;
}
export function AuditLogTab() {
  const api = useAdminApi();
  const { data: logs = [], isLoading } = api.useLogs(100);
  const actionIcon: Record<string, React.ElementType> = {
    ban_user: Ban,
    unban_user: ShieldAlert,
    update_guild_config: Settings,
    bot_restart: RefreshCw,
  };
  const actionColor: Record<string, string> = {
    ban_user: "text-red-400 bg-red-400/10",
    unban_user: "text-emerald-400 bg-emerald-400/10",
    update_guild_config: "text-gray-400 bg-gray-400/10",
    bot_restart: "text-amber-400 bg-amber-400/10",
  };
  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="ap-spinner" />{" "}
      </div>
    );
  }
  return (
    <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
      {" "}
      {logs.length === 0 && (
        <p className="text-center text-[var(--ap-muted)] py-16">
          No audit logs found
        </p>
      )}{" "}
      {logs.map((log) => {
        const Icon = actionIcon[log.action] ?? Activity;
        const colorStyle =
          actionColor[log.action] ?? "text-foreground bg-[hsl(var(--foreground)/0.08)]";
        const [textCol, bgCol] = colorStyle.split(" ");
        return (
          <div
            key={log.id}
            className="ap-card flex items-start gap-4 p-4 hover:bg-white/[0.01] transition bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-xl"
          >
            {" "}
            <div className={`p-2 rounded-lg shrink-0 ${bgCol} ${textCol}`}>
              {" "}
              <Icon size={16} />{" "}
            </div>{" "}
            <div className="flex-1 min-w-0">
              {" "}
              <p className="text-sm font-semibold text-[var(--ap-text)]">
                {" "}
                {log.action.replace(/_/g, " ").toUpperCase()}{" "}
              </p>{" "}
              <p className="text-xs text-[var(--ap-muted)] mt-0.5">
                {" "}
                By:{" "}
                <span className="font-semibold text-white/80 select-all">
                  {" "}
                  {log.adminUsername ?? log.adminDiscordId}{" "}
                </span>{" "}
                {log.targetId && (
                  <>
                    {" "}
                    {" • Target: "}{" "}
                    <span className="font-mono bg-white/5 px-1.5 py-0.5 rounded text-[11px] text-emerald-400 select-all">
                      {" "}
                      {log.targetId}{" "}
                    </span>{" "}
                  </>
                )}{" "}
              </p>{" "}
              {log.detail && Object.keys(log.detail).length > 0 && (
                <pre
                  className="text-[10px] font-mono text-[var(--ap-muted)] bg-black/30 p-2 rounded-lg mt-2 overflow-x-auto text-left"
                  dir="ltr"
                >
                  {" "}
                  {JSON.stringify(log.detail, null, 2)}{" "}
                </pre>
              )}{" "}
            </div>{" "}
            <span className="text-xs text-[var(--ap-muted)] shrink-0 flex items-center gap-1 select-none">
              {" "}
              <Clock size={11} />{" "}
              {log.createdAt ? timeAgo(log.createdAt) : "—"}{" "}
            </span>{" "}
          </div>
        );
      })}{" "}
    </div>
  );
}
