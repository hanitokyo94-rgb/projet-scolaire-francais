import React from "react";
import { Ban, FileText, Server, Users } from "@/components/ui/glass-icons";
import type { AdminLog, UserBan, GuildConfig } from "../types";
interface Props {
  logs: AdminLog[];
  bans: UserBan[];
  guilds: GuildConfig[];
}
function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="ap-card flex items-center gap-4 p-5 bg-[var(--ap-surface)] border border-[var(--ap-border)] rounded-xl">
      {" "}
      <div className={`ap-icon-box ${color} shrink-0`}>
        {" "}
        <Icon size={20} />{" "}
      </div>{" "}
      <div>
        {" "}
        <p className="text-xs text-[var(--ap-muted)] mb-0.5">{label}</p>{" "}
        <p className="text-2xl font-bold text-[var(--ap-text)]">{value}</p>{" "}
      </div>{" "}
    </div>
  );
}
export function AdminStatsBar({ logs = [], bans = [], guilds = [] }: Props) {
  const todayActionsCount = logs.filter((l) => {
    if (!l.createdAt) return false;
    const d = new Date(l.createdAt);
    const now = new Date();
    return (
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  }).length;
  const activeBansCount = bans.filter((b) => b.active).length;
  const configuredGuildsCount = guilds.length;
  const totalLogsCount = logs.length;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
      {" "}
      <StatCard
        icon={FileText}
        label="Today's Actions"
        value={todayActionsCount}
        color="purple"
      />{" "}
      <StatCard
        icon={Ban}
        label="Active Bans"
        value={activeBansCount}
        color="red"
      />{" "}
      <StatCard
        icon={Server}
        label="Configured Guilds"
        value={configuredGuildsCount}
        color="gray"
      />{" "}
      <StatCard
        icon={Users}
        label="Total Log Entries"
        value={totalLogsCount}
        color="amber"
      />{" "}
    </div>
  );
}
