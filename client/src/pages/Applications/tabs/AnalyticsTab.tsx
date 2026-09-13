import { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Check } from "lucide-react";
import { Clock, Inbox, LayoutPanelLeft, Percent, TrendingUp } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { EmptyState, ErrorState, LoadingState, ProLockedArea } from "@/components/dashboard";
import { useDragScroll } from "@/hooks/use-drag-scroll";
import { useGate } from "@/hooks/use-premium-gates";
import { StatTile } from "../components/shared/StatTile";
import { DataTable, type Column } from "../components/shared/DataTable";
import { useApplicationsStats } from "../api";
import { BRAND, BRAND_HEX, STATUS_COLORS } from "../styles";
import type { ApplicationsStats, PanelStatBreakdown } from "../types";

/** Short axis label for an ISO `YYYY-MM-DD` bucket. */
function axisLabel(iso: string, locale: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
  });
}

function TrendChart({ stats }: { stats: ApplicationsStats }) {
  const { colors } = useAppTheme();
  const { t, lang } = useTranslation();

  const data = useMemo(
    () => (stats?.trend ?? []).map((d) => ({ ...d, label: axisLabel(d.date, lang) })),
    [stats?.trend, lang],
  );

  return (
    <div
      className="p-5 rounded-2xl space-y-4"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex items-center justify-center shrink-0"
          style={{ color: BRAND }}
        >
          <TrendingUp className="w-4 h-4" />
        </span>
        <div>
          <h3 className="font-semibold text-sm text-foreground">{t("app_trend_30d")}</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">{t("app_total_submissions")}</p>
        </div>
      </div>

      {/* The chart is always LTR: recharts doesn't mirror axes, and a reversed
          time axis would read as going backwards in Arabic too. */}
      <div dir="ltr">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={data} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
            <defs>
              <linearGradient id="appTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={BRAND_HEX} stopOpacity={0.28} />
                <stop offset="100%" stopColor={BRAND_HEX} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                background: colors.card,
                border: `1px solid ${colors.border}`,
                borderRadius: 12,
                color: colors.text,
                fontSize: 12,
              }}
              labelStyle={{ color: colors.text }}
            />
            <Area
              type="monotone"
              dataKey="total"
              name={t("app_total_submissions")}
              stroke={BRAND_HEX}
              strokeWidth={2}
              fill="url(#appTrendFill)"
            />
            <Area
              type="monotone"
              dataKey="accepted"
              name={t("app_status_accepted")}
              stroke={STATUS_COLORS.accepted}
              strokeWidth={1.5}
              fillOpacity={0}
            />
            <Area
              type="monotone"
              dataKey="rejected"
              name={t("app_status_rejected")}
              stroke={STATUS_COLORS.rejected}
              strokeWidth={1.5}
              fillOpacity={0}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function PerPanelTable({ rows }: { rows: PanelStatBreakdown[] }) {
  const { t } = useTranslation();

  const columns: Column<PanelStatBreakdown>[] = [
    {
      key: "panel",
      header: t("app_col_panel"),
      width: "40%",
      render: (r) => (
        <span className="font-semibold text-foreground truncate block">
          {r.panelName || t("app_untitled_panel")}
        </span>
      ),
    },
    {
      key: "total",
      header: t("app_col_submissions"),
      align: "end",
      render: (r) => <span className="tabular-nums text-muted-foreground">{r.total}</span>,
    },
    {
      key: "pending",
      header: t("app_status_pending"),
      align: "end",
      render: (r) => (
        <span className="tabular-nums font-semibold" style={{ color: STATUS_COLORS.pending }}>
          {r.pending}
        </span>
      ),
    },
    {
      key: "accepted",
      header: t("app_status_accepted"),
      align: "end",
      render: (r) => (
        <span className="tabular-nums font-semibold" style={{ color: STATUS_COLORS.accepted }}>
          {r.accepted}
        </span>
      ),
    },
    {
      key: "rejected",
      header: t("app_status_rejected"),
      align: "end",
      render: (r) => (
        <span className="tabular-nums font-semibold" style={{ color: STATUS_COLORS.rejected }}>
          {r.rejected}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <span
          className="flex items-center justify-center shrink-0"
          style={{ color: BRAND }}
        >
          <LayoutPanelLeft className="w-4 h-4" />
        </span>
        <div>
          <h3 className="font-semibold text-sm text-foreground">{t("app_per_panel")}</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">{t("app_analytics_desc")}</p>
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.panelId}
        empty={<EmptyState title={t("app_no_panels")} description={t("app_no_panels_desc")} />}
      />
    </div>
  );
}

export function AnalyticsTab({ guildId }: { guildId?: string }) {
  const { t } = useTranslation();
  const { ref: scrollerRef } = useDragScroll();
  // Advanced analytics are admin-gated (dormant in default mode — no fallback lock).
  const { locked: analyticsLocked } = useGate("applications", "applications.analytics");
  const { data: stats, isLoading, isError, refetch } = useApplicationsStats(guildId);

  if (isLoading) return <LoadingState />;
  if (isError || !stats) {
    return <ErrorState description={t("something_went_wrong")} onRetry={() => refetch()} />;
  }

  const hasData = stats.totals.total > 0;

  return (
    <ProLockedArea locked={analyticsLocked} plan="PRO" feature="التحليلات المتقدمة">
    <div className="space-y-4">
      <div ref={scrollerRef} className="overview-stats-scroller flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 -mx-1 md:gap-4 select-none cursor-grab active:cursor-grabbing">
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<Inbox className="w-4 h-4" />} label={t("app_total_submissions")} value={stats.totals.total} />
        </div>
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<Clock className="w-4 h-4" />} label={t("app_status_pending")} value={stats.totals.pending} color={STATUS_COLORS.pending} />
        </div>
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<Check className="w-4 h-4" />} label={t("app_status_accepted")} value={stats.totals.accepted} color={STATUS_COLORS.accepted} />
        </div>
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<Percent className="w-4 h-4" />} label={t("app_acceptance_rate")} value={`${Math.round(stats.acceptanceRate * 100)}%`} sub={`${t("app_plan_label")}: ${stats.plan}`} />
        </div>
      </div>

      {hasData ? (
        <TrendChart stats={stats} />
      ) : (
        <EmptyState title={t("app_no_analytics")} description={t("app_no_submissions_desc")} />
      )}

      <PerPanelTable rows={stats.perPanel} />
    </div>
    </ProLockedArea>
  );
}
