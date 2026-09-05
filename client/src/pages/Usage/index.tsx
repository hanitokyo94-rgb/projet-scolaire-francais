import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useState, useEffect, useMemo, useRef } from "react";
import { api } from "@/lib/api";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, LoadingState } from "@/components/dashboard";
import { BRAND_ORANGE } from "@/lib/brand";
import {
  BarChart3,
  Calendar,
  Download,
  ChevronDown,
  Coins,
  Zap,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PERIOD_OPTS, GROUP_OPTS, classifyActivity } from "./constants";
import { CapabilitiesTab } from "./components/CapabilitiesTab";
import { LogsTab } from "./components/LogsTab";

export default function UsagePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams();
  const [usageData, setUsageData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState("1m");
  const [groupBy, setGroupBy] = useState("يوم");
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [showPeriodMenu, setShowPeriodMenu] = useState(false);
  const [activeTab, setActiveTab] = useState<"capabilities" | "categories">("capabilities");
  const [activityFilter, setActivityFilter] = useState("all");
  const [isExporting, setIsExporting] = useState(false);
  const { isAr, _ } = useTranslation();
  const groupMenuRef = useRef<HTMLDivElement>(null);
  const periodMenuRef = useRef<HTMLDivElement>(null);

  const [dateRange, setDateRange] = useState(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    return { from: from.toISOString().split("T")[0], to: to.toISOString().split("T")[0] };
  });

  useEffect(() => {
    const fetchUsage = async () => {
      if (!guildId) return;
      setIsLoading(true);
      try {
        const response = await api.get(`/usage/${guildId}`);
        setUsageData(response.data);
      } catch (err) {
        console.error("Failed to fetch usage:", err);
      } finally {
        setTimeout(() => setIsLoading(false), 300);
      }
    };
    fetchUsage();
  }, [guildId]);

  useEffect(() => {
    const onClickAway = (e: MouseEvent) => {
      if (groupMenuRef.current && !groupMenuRef.current.contains(e.target as Node)) {
        setShowGroupMenu(false);
      }
      if (periodMenuRef.current && !periodMenuRef.current.contains(e.target as Node)) {
        setShowPeriodMenu(false);
      }
    };
    document.addEventListener("mousedown", onClickAway);
    return () => document.removeEventListener("mousedown", onClickAway);
  }, []);

  const rawChart: any[] = usageData?.dailyChart ?? [];
  const totalActions = usageData?.totalActions ?? 0;
  const todayActions = usageData?.todayActions ?? 0;
  const monthlyActions = usageData?.monthlyActions ?? 0;
  const serverStats = usageData?.serverStats ?? { joins: 0, leaves: 0, agent_uses: 0 };
  const categoryCounts = usageData?.categoryCounts ?? {
    aiChat: 0, imageGen: 0, actions: 0, joins: 0, leaves: 0,
  };
  const allActivity: any[] = usageData?.recentActivity ?? [];
  const plan: string = usageData?.plan ?? "free";
  const isMax = plan === "MAX";
  const isPro = plan === "PRO" || isMax;
  const dailyLimit = usageData?.dailyLimit ?? { limit: 100, used: 0, remaining: 100, isReached: false, resetTimeLabel: "—" };
  const limitPct = dailyLimit.limit > 0 ? Math.min(100, (dailyLimit.used / dailyLimit.limit) * 100) : 0;

  const chartData = useMemo(() => {
    let data = rawChart;
    if (period === "1d") {
      const t = new Date().toISOString().split("T")[0];
      data = rawChart.filter((x) => x.date === t);
    } else if (period === "7d") {
      const from = new Date();
      from.setDate(from.getDate() - 7);
      data = rawChart.filter((x) => new Date(x.date) >= from);
    } else if (period === "1m") {
      const from = new Date();
      from.setDate(from.getDate() - 30);
      data = rawChart.filter((x) => new Date(x.date) >= from);
    }
    return data.map((x: any) => ({
      name: x.date.slice(5),
      actions: x.agent_uses || 0,
      joins: x.joins || 0,
      leaves: x.leaves || 0,
    }));
  }, [rawChart, period]);

  const currentTotal = period === "1d" ? todayActions : period === "1m" ? monthlyActions : totalActions;

  const filteredActivity = useMemo(() => {
    if (activityFilter === "all") return allActivity;
    return allActivity.filter((item: any) => classifyActivity(item) === activityFilter);
  }, [allActivity, activityFilter]);

  const handleExport = async () => {
    if (!guildId || isExporting) return;
    setIsExporting(true);
    try {
      const res = await api.get(`/billing/${guildId}/export/usage`, { responseType: "blob" });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `usage-${guildId}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed:", err);
      alert(_("فشل التصدير", "Export failed"));
    } finally {
      setIsExporting(false);
    }
  };

  const panelBg = colors.card;
  const border = colors.border;
  const subText = colors.sub;
  const textPrimary = colors.text;
  const chartFill = BRAND_ORANGE;

  if (isLoading) return <PageShell maxWidth="4xl" loading />;

  return (
    <PageShell maxWidth="4xl">
      <div className="space-y-5">
        {/* Balance hero */}
        <div
          className="rounded-2xl p-5 sm:p-6"
          style={{
            background: panelBg,
            border: `1px solid ${border}`,
          }}
          data-testid="balance-hero"
        >
          <div className={`flex items-start gap-4 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                background: isMax
                  ? "linear-gradient(135deg, rgba(124,58,237,0.20), rgba(79,70,229,0.20))"
                  : isPro
                  ? "rgba(249,115,22,0.12)"
                  : isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.05)",
                color: isMax ? "#a78bfa" : isPro ? BRAND_ORANGE : subText,
              }}
            >
              {isMax ? <Zap className="w-6 h-6" /> : <Wallet className="w-6 h-6" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
                <p className="text-xs uppercase tracking-wider font-semibold" style={{ color: subText }}>
                  {_("رصيدك المتبقي اليوم", "Daily credits remaining")}
                </p>
                {isMax && (
                  <span
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                    style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }}
                  >
                    ∞ MAX
                  </span>
                )}
                {isPro && !isMax && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-orange-500">
                    PRO
                  </span>
                )}
              </div>
              <div className={`flex items-baseline gap-2 mt-1 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
                <p
                  className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums"
                  style={
                    isMax
                      ? {
                          background: "linear-gradient(135deg, #a78bfa, #818cf8)",
                          WebkitBackgroundClip: "text",
                          WebkitTextFillColor: "transparent",
                        } as any
                      : {}
                  }
                  data-testid="balance-remaining"
                >
                  {isMax ? "∞" : (dailyLimit.remaining ?? 0).toLocaleString()}
                </p>
                {!isMax && (
                  <p className="text-sm" style={{ color: subText }}>
                    / {dailyLimit.limit} {_("إجراء", "actions")}
                  </p>
                )}
              </div>
              {!isMax && (
                <div className="mt-3 space-y-1.5">
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${limitPct}%`,
                        background: dailyLimit.isReached
                          ? "#ef4444"
                          : limitPct > 80
                          ? "#f59e0b"
                          : BRAND_ORANGE,
                      }}
                    />
                  </div>
                  <p className="text-[11px]" style={{ color: subText }}>
                    {dailyLimit.used} {_("مستخدم", "used")} ·{" "}
                    {_("يتجدد خلال", "resets in")} {dailyLimit.resetTimeLabel}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick stats row */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-2xl overflow-hidden"
          style={{ background: border, border: `1px solid ${border}` }}
        >
          <StatCell
            icon={<TrendingUp className="w-3.5 h-3.5" />}
            label={_("اليوم", "Today")}
            value={todayActions}
            sub={_("إجراء", "actions")}
            colors={colors}
          />
          <StatCell
            icon={<Calendar className="w-3.5 h-3.5" />}
            label={_("هذا الشهر", "This month")}
            value={monthlyActions}
            sub={_("إجراء", "actions")}
            colors={colors}
          />
          <StatCell
            icon={<Coins className="w-3.5 h-3.5" />}
            label={_("الإجمالي", "All time")}
            value={totalActions}
            sub={_("إجراء", "actions")}
            colors={colors}
          />
          <StatCell
            icon={<BarChart3 className="w-3.5 h-3.5" />}
            label={_("الأعضاء", "Members")}
            value={(serverStats.joins || 0) - (serverStats.leaves || 0)}
            sub={`${_("دخول", "in")} ${serverStats.joins || 0} · ${_("خروج", "out")} ${serverStats.leaves || 0}`}
            colors={colors}
            isLast
          />
        </div>

        {/* Chart card with controls */}
        <div
          className="rounded-2xl p-5"
          style={{ background: panelBg, border: `1px solid ${border}` }}
        >
          <div className={`flex items-start justify-between gap-3 mb-4 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: subText }}>
                {_("إجمالي الإجراءات", "Total actions")}
              </p>
              <p className="text-3xl font-bold tracking-tight tabular-nums mt-0.5">
                {currentTotal.toLocaleString()}
              </p>
            </div>
            <div className={`flex items-center gap-2 shrink-0 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
              {/* Group by */}
              <div className="relative" ref={groupMenuRef}>
                <button
                  type="button"
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ borderColor: border, color: subText }}
                  onClick={() => setShowGroupMenu((v) => !v)}
                  data-testid="button-group-by"
                >
                  {_("تجميع", "Group")}: {groupBy}
                  <ChevronDown className="w-3 h-3" />
                </button>
                {showGroupMenu && (
                  <div
                    className="absolute top-full mt-1 rounded-xl border shadow-xl z-30 overflow-hidden min-w-[110px]"
                    style={{
                      background: panelBg,
                      borderColor: border,
                      [isAr ? "left" : "right"]: 0,
                    } as any}
                  >
                    {GROUP_OPTS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`block w-full text-${isAr ? "left" : "right"} px-4 py-2 text-xs transition-colors hover:bg-black/5 dark:hover:bg-white/5`}
                        style={{
                          color: groupBy === g ? textPrimary : subText,
                          background: groupBy === g
                            ? isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)"
                            : "transparent",
                        }}
                        onClick={() => {
                          setGroupBy(g);
                          setShowGroupMenu(false);
                        }}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {/* Period segmented */}
              <div
                className="flex items-center rounded-lg border overflow-hidden"
                style={{ borderColor: border }}
              >
                {PERIOD_OPTS.map((p, i) => (
                  <button
                    key={p.key}
                    type="button"
                    className="px-3 py-1.5 text-xs transition-colors"
                    style={{
                      background: period === p.key
                        ? isDark ? "rgba(255,255,255,0.08)" : "#EBEBEB"
                        : "transparent",
                      color: period === p.key ? textPrimary : subText,
                      [isAr ? "borderLeft" : "borderRight"]:
                        i < PERIOD_OPTS.length - 1 ? `1px solid ${border}` : "none",
                    }}
                    onClick={() => setPeriod(p.key)}
                    data-testid={`button-period-${p.key}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ height: 200 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData.length > 0 ? chartData : [{ name: "—", actions: 0 }]}
                barSize={14}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={border} vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke={subText}
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  dy={6}
                />
                <YAxis
                  stroke={subText}
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  width={28}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: panelBg,
                    border: `1px solid ${border}`,
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: textPrimary,
                  }}
                  cursor={{ fill: isDark ? "#ffffff08" : "#00000008" }}
                />
                <Bar dataKey="actions" fill={chartFill} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Toolbar: export + date range */}
        <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
            style={{ borderColor: border, color: subText }}
            data-testid="button-export"
          >
            <Download className="w-3 h-3" />
            {isExporting ? _("جارٍ التصدير…", "Exporting…") : _("تصدير CSV", "Export CSV")}
          </button>

          <div className="flex-1" />

          <div
            className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border"
            style={{ borderColor: border, color: subText }}
            data-testid="date-range"
          >
            <Calendar className="w-3 h-3" />
            <span>
              {dateRange.from.slice(5).replace("-", "/")} – {dateRange.to.slice(5).replace("-", "/")}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b" style={{ borderColor: border }}>
          <div className="flex gap-0">
            {[
              { key: "capabilities", label: _("قدرات البوت", "Bot Capabilities") },
              { key: "categories", label: _("فئات النشاط", "Spend categories") },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                className="px-4 py-2.5 text-sm font-medium transition-colors relative"
                style={{ color: activeTab === tab.key ? textPrimary : subText }}
                onClick={() => setActiveTab(tab.key as any)}
                data-testid={`tab-${tab.key}`}
              >
                {tab.label}
                {activeTab === tab.key && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full"
                    style={{ background: textPrimary }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {activeTab === "capabilities" && (
          <CapabilitiesTab
            isAr={isAr}
            categoryCounts={categoryCounts}
            totalActions={totalActions}
            serverStats={serverStats}
            rawChart={rawChart}
            colors={colors}
            border={border}
          />
        )}

        {activeTab === "categories" && (
          <LogsTab
            isAr={isAr}
            activityFilter={activityFilter}
            setActivityFilter={setActivityFilter}
            allActivity={allActivity}
            filteredActivity={filteredActivity}
            colors={colors}
          />
        )}
      </div>
    </PageShell>
  );
}

function StatCell({
  icon,
  label,
  value,
  sub,
  colors,
  isLast,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  sub: string;
  colors: any;
  isLast?: boolean;
}) {
  return (
    <div
      className="p-4"
      style={{ background: colors.card }}
      data-testid="stat-cell"
    >
      <div className="flex items-center gap-1.5" style={{ color: colors.sub }}>
        {icon}
        <p className="text-[10px] uppercase tracking-wider font-semibold">{label}</p>
      </div>
      <p className="text-xl font-semibold tabular-nums mt-1.5">{value.toLocaleString()}</p>
      <p className="text-[10px] mt-0.5" style={{ color: colors.sub }}>
        {sub}
      </p>
    </div>
  );
}
