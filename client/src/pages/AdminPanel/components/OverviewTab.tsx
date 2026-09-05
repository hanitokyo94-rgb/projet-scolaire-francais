import React from "react";
import {
  Server,
  Users,
  Ban,
  Activity,
  ShieldAlert,
  Cpu,
  Sparkles,
  FileText,
  CheckCircle,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import type { AdminLog, UserBan, RichGuild, AIModel, BotUser } from "../types";

interface Props {
  logs: AdminLog[];
  bans: UserBan[];
  guilds: RichGuild[];
  users: BotUser[];
  models: AIModel[];
}

export function OverviewTab({
  logs = [],
  bans = [],
  guilds = [],
  users = [],
  models = [],
}: Props) {
  // 1. Calculations
  const totalGuilds = guilds.length;
  const totalUsers = users.length;
  const activeBans = bans.filter((b) => b.active).length;
  const totalMembers = guilds.reduce(
    (sum, g) => sum + (g.memberCount || 0),
    0
  );
  const activeModels = models.filter((m) => m.isEnabled).length;

  // Plan counts
  const planCounts = guilds.reduce((acc, g) => {
    const p = (g.plan || "free").toLowerCase();
    acc[p] = (acc[p] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const freeCount = planCounts["free"] || 0;
  const trialCount = planCounts["free_trial"] || 0;
  const proCount = (planCounts["pro"] || 0) + (planCounts["monthly"] || 0);
  const maxCount =
    (planCounts["max"] || 0) + (planCounts["max_monthly"] || 0);

  // Model health counts
  const modelStatus = models.reduce(
    (acc, m) => {
      if (!m.isEnabled) return acc;
      const st = m.status || "online";
      acc[st] = (acc[st] || 0) + 1;
      return acc;
    },
    { online: 0, offline: 0, degraded: 0 } as Record<string, number>
  );

  // Render recent logs (max 5)
  const recentLogs = logs.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Welcome & Highlights banner */}
      <div className="p-6 rounded-2xl border bg-gradient-to-r from-[var(--ap-text)]/10 via-[var(--ap-text)]/5 to-transparent border-[var(--ap-text)]/20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--ap-text)]/20 flex items-center justify-center text-[var(--ap-text)]">
            <Sparkles size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--ap-text)]">
              نظرة عامة على النظام (System Status Overview)
            </h2>
            <p className="text-xs text-[var(--ap-muted)]">
              مراقبة حية وشاملة لأداء البوت ونسب الاستهلاك ونشاط خوادم
              الديسكورد.
            </p>
          </div>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Servers */}
        <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[var(--ap-surface-hover)] text-[var(--ap-muted)] flex items-center justify-center shrink-0">
            <Server size={22} />
          </div>
          <div>
            <p className="text-[11px] text-[var(--ap-muted)] font-semibold uppercase tracking-wider">
              السيرفرات
            </p>
            <p className="text-2xl font-bold text-[var(--ap-text)]">
              {totalGuilds}
            </p>
          </div>
        </div>

        {/* Total Members */}
        <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[var(--ap-surface-hover)] text-[var(--ap-muted)] flex items-center justify-center shrink-0">
            <Users size={22} />
          </div>
          <div>
            <p className="text-[11px] text-[var(--ap-muted)] font-semibold uppercase tracking-wider">
              الأعضاء
            </p>
            <p className="text-2xl font-bold text-[var(--ap-text)]">
              {totalMembers.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Total Users */}
        <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[var(--ap-surface-hover)] text-[var(--ap-muted)] flex items-center justify-center shrink-0">
            <Cpu size={22} />
          </div>
          <div>
            <p className="text-[11px] text-[var(--ap-muted)] font-semibold uppercase tracking-wider">
              المستخدمين
            </p>
            <p className="text-2xl font-bold text-[var(--ap-text)]">
              {totalUsers}
            </p>
          </div>
        </div>

        {/* Active Models */}
        <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[var(--ap-surface-hover)] text-[var(--ap-muted)] flex items-center justify-center shrink-0">
            <Activity size={22} />
          </div>
          <div>
            <p className="text-[11px] text-[var(--ap-muted)] font-semibold uppercase tracking-wider">
              النماذج النشطة
            </p>
            <p className="text-2xl font-bold text-[var(--ap-text)]">
              {activeModels}
            </p>
          </div>
        </div>

        {/* Active Bans */}
        <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[var(--ap-surface-hover)] text-[var(--ap-muted)] flex items-center justify-center shrink-0">
            <Ban size={22} />
          </div>
          <div>
            <p className="text-[11px] text-[var(--ap-muted)] font-semibold uppercase tracking-wider">
              المحظورين
            </p>
            <p className="text-2xl font-bold text-[var(--ap-text)]">
              {activeBans}
            </p>
          </div>
        </div>
      </div>

      {/* Plans + Model Health row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Plan distribution */}
        <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl">
          <h3 className="text-sm font-bold text-[var(--ap-text)] mb-3 flex items-center gap-2">
            <FileText size={15} />
            توزيع الخطط
          </h3>
          <div className="space-y-2">
            {[
              { label: "Free", count: freeCount },
              { label: "Trial", count: trialCount },
              { label: "Pro", count: proCount },
              { label: "Max", count: maxCount },
            ].map((p) => (
              <div
                key={p.label}
                className="flex items-center justify-between text-xs"
              >
                <span className="text-[var(--ap-muted)]">{p.label}</span>
                <strong className="text-[var(--ap-text)]">{p.count}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Model Health */}
        <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl">
          <h3 className="text-sm font-bold text-[var(--ap-text)] mb-3 flex items-center gap-2">
            <Activity size={15} />
            حالة النماذج
          </h3>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--ap-muted)] flex items-center gap-1.5">
                <CheckCircle size={12} /> Online
              </span>
              <strong className="text-[var(--ap-text)]">
                {modelStatus.online}
              </strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--ap-muted)] flex items-center gap-1.5">
                <AlertTriangle size={12} /> Degraded
              </span>
              <strong className="text-[var(--ap-text)]">
                {modelStatus.degraded}
              </strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--ap-muted)] flex items-center gap-1.5">
                <XCircle size={12} /> Offline
              </span>
              <strong className="text-[var(--ap-text)]">
                {modelStatus.offline}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Recent activity */}
      <div className="bg-[var(--ap-surface)] border border-[var(--ap-border)] p-5 rounded-2xl">
        <h3 className="text-sm font-bold text-[var(--ap-text)] mb-3 flex items-center gap-2">
          <ShieldAlert size={15} />
          آخر النشاطات
        </h3>
        {recentLogs.length === 0 ? (
          <p className="text-center text-[var(--ap-muted)] py-6 text-xs">
            No recent activity
          </p>
        ) : (
          <div className="space-y-2">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 p-2 rounded-lg hover:bg-[var(--ap-surface-hover)] transition"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--ap-muted)] mt-1.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-[var(--ap-text)] font-medium">
                    {log.action.replace(/_/g, " ").toUpperCase()}
                  </p>
                  <p className="text-[10px] text-[var(--ap-muted)] truncate">
                    by {log.adminUsername ?? log.adminDiscordId}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
