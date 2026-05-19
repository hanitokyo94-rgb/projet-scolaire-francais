import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useState, useEffect, useMemo } from "react";
import { getSession } from "@/lib/auth";
import { motion } from "framer-motion";
import axios from "axios";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { Calendar, Download, ChevronDown, ChevronRight, ArrowLeft } from "lucide-react";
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
  const [activeTab, setActiveTab] = useState<"capabilities" | "categories">("capabilities");
  const [activityFilter, setActivityFilter] = useState("all");
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  useEffect(() => { const h = (e: any) => setLang(e.detail.lang); window.addEventListener("lang-change", h); return () => window.removeEventListener("lang-change", h); }, []);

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
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const response = await axios.get(`/api/usage/${guildId}`, { headers: { Authorization: `Bearer ${session.token}` } });
        setUsageData(response.data);
      } catch (err) { console.error("Failed to fetch usage:", err); } finally { setIsLoading(false); }
    };
    fetchUsage();
  }, [guildId]);

  const rawChart: any[] = usageData?.dailyChart ?? [];
  const totalActions = usageData?.totalActions ?? 0;
  const todayActions = usageData?.todayActions ?? 0;
  const monthlyActions = usageData?.monthlyActions ?? 0;
  const serverStats = usageData?.serverStats ?? { joins: 0, leaves: 0, agent_uses: 0 };
  const categoryCounts = usageData?.categoryCounts ?? { aiChat: 0, imageGen: 0, actions: 0, joins: 0, leaves: 0 };
  const allActivity: any[] = usageData?.recentActivity ?? [];
  const plan: string = usageData?.plan ?? "free";
  const isMax = plan === "MAX";
  const isPro = plan === "PRO" || isMax;

  const chartData = useMemo(() => {
    let data = rawChart;
    if (period === "1d") { const t = new Date().toISOString().split("T")[0]; data = rawChart.filter((x) => x.date === t); }
    else if (period === "7d") { const from = new Date(); from.setDate(from.getDate() - 7); data = rawChart.filter((x) => new Date(x.date) >= from); }
    else if (period === "1m") { const from = new Date(); from.setDate(from.getDate() - 30); data = rawChart.filter((x) => new Date(x.date) >= from); }
    return data.map((x: any) => ({ name: x.date.slice(5), actions: x.agent_uses || 0, joins: x.joins || 0, leaves: x.leaves || 0 }));
  }, [rawChart, period]);

  const currentTotal = period === "1d" ? todayActions : period === "1m" ? monthlyActions : totalActions;

  const filteredActivity = useMemo(() => {
    if (activityFilter === "all") return allActivity;
    return allActivity.filter((item: any) => classifyActivity(item) === activityFilter);
  }, [allActivity, activityFilter]);

  const bg = colors.bg;
  const panelBg = colors.card;
  const border = colors.border;
  const subText = colors.sub;
  const textPrimary = colors.text;
  const chartFill = "#E8380D";

  if (isLoading) {
    return (
      <div className="flex flex-col min-h-screen" style={{ background: bg }}>
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: border }}>
          <span className="text-lg font-semibold" style={{ color: textPrimary }}>Usage</span>
        </div>
        <div className="flex-1 px-6 py-6 space-y-4 max-w-4xl mx-auto w-full">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: border }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}
      className="flex flex-col min-h-screen" style={{ background: bg, color: textPrimary }}
      dir={isAr ? "rtl" : "ltr"}>
      <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-3 border-b backdrop-blur-xl"
        style={{ background: bg + "ee", borderColor: border }}>
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold">Usage</span>
          {isMax && <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
            style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }} data-testid="badge-max-plan">∞ MAX</span>}
          {isPro && !isMax && <span className="px-2 py-0.5 rounded-full text-xs font-bold text-white bg-orange-500"
            data-testid="badge-pro-plan">PRO</span>}
          <button className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-opacity hover:opacity-70"
            style={{ borderColor: border, color: subText }} data-testid="button-export">
            <Download className="w-3 h-3" /> Export
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border"
          style={{ borderColor: border, color: subText }}>
          <Calendar className="w-3 h-3" />
          <span>{dateRange.from.slice(5).replace("-", "/")} – {dateRange.to.slice(5).replace("-", "/")}</span>
          <ChevronDown className="w-3 h-3" />
        </div>
      </div>

      <div className="flex-1 px-6 py-5 max-w-4xl mx-auto w-full space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs mb-1" style={{ color: subText }}>إجمالي الإجراءات</p>
            <p className="text-4xl font-bold tracking-tight">{currentTotal.toLocaleString()}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <button className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border"
                style={{ borderColor: border, color: subText }} onClick={() => setShowGroupMenu(!showGroupMenu)}
                data-testid="button-group-by">
                Group by <ChevronDown className="w-3 h-3" />
              </button>
              {showGroupMenu && (
                <div className="absolute top-full right-0 mt-1 rounded-xl border shadow-xl z-30 overflow-hidden min-w-[90px]"
                  style={{ background: panelBg, borderColor: border }}>
                  {GROUP_OPTS.map((g) => (
                    <button key={g}
                      className={`block w-full ${isAr ? "text-left" : "text-right"} px-4 py-2 text-xs hover:opacity-60 transition-opacity`}
                      style={{ color: groupBy === g ? textPrimary : subText }}
                      onClick={() => { setGroupBy(g); setShowGroupMenu(false); }}>{g}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center rounded-lg border overflow-hidden" style={{ borderColor: border }}>
              {PERIOD_OPTS.map((p) => (
                <button key={p.key} className="px-3 py-1.5 text-xs transition-colors"
                  style={{ background: period === p.key ? (isDark ? "rgba(255,255,255,0.08)" : "#EBEBEB") : "transparent",
                    color: period === p.key ? textPrimary : subText, borderRight: `1px solid ${border}` }}
                  onClick={() => setPeriod(p.key)} data-testid={`button-period-${p.key}`}>{p.label}</button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ height: 180 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.length > 0 ? chartData : [{ name: "—", actions: 0 }]} barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke={border} vertical={false} />
              <XAxis dataKey="name" stroke={subText} fontSize={10} tickLine={false} axisLine={false} dy={6} />
              <YAxis stroke={subText} fontSize={10} tickLine={false} axisLine={false} width={28} />
              <Tooltip contentStyle={{ backgroundColor: panelBg, border: `1px solid ${border}`, borderRadius: "8px", fontSize: "12px", color: textPrimary }}
                cursor={{ fill: isDark ? "#ffffff08" : "#00000008" }} />
              <Bar dataKey="actions" fill={chartFill} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-4 gap-0 border-y" style={{ borderColor: border }}>
          {[
            { label: "إجمالي الإجراءات", value: totalActions, sub: "منذ البداية" },
            { label: "الحد اليومي", value: isMax ? "∞" : isPro ? "100" : "—", sub: isMax ? "لا نهائي" : isPro ? "إجراء/يوم" : "غير مفعّل", isMax },
            { label: "دخول الأعضاء", value: serverStats.joins, sub: "عضو جديد" },
            { label: "مغادرة الأعضاء", value: serverStats.leaves, sub: "عضو غادر" },
          ].map((s: any, i) => (
            <div key={i} className="py-4 px-4" style={{ borderRight: i < 3 ? `1px solid ${border}` : "none" }}
              data-testid={`stat-row-${i}`}>
              <p className="text-xs mb-1" style={{ color: subText }}>{s.label}</p>
              <p className="text-2xl font-semibold"
                style={s.isMax ? { background: "linear-gradient(135deg, #7c3aed, #4f46e5)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" } as any : {}}>
                {typeof s.value === "number" ? s.value.toLocaleString() : s.value}
              </p>
              <p className="text-xs mt-1" style={{ color: subText }}>{s.sub}</p>
            </div>
          ))}
        </div>

        <div className="border-b" style={{ borderColor: border }}>
          <div className="flex gap-0">
            {[{ key: "capabilities", label: "Bot Capabilities" }, { key: "categories", label: "Spend categories" }].map((tab) => (
              <button key={tab.key} className="px-4 py-2.5 text-sm font-medium transition-colors relative"
                style={{ color: activeTab === tab.key ? textPrimary : subText }}
                onClick={() => setActiveTab(tab.key as any)} data-testid={`tab-${tab.key}`}>
                {tab.label}
                {activeTab === tab.key && <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full" style={{ background: textPrimary }} />}
              </button>
            ))}
          </div>
        </div>

        {activeTab === "capabilities" && (
          <CapabilitiesTab isAr={isAr} categoryCounts={categoryCounts} totalActions={totalActions}
            serverStats={serverStats} rawChart={rawChart} colors={colors} border={border} />
        )}

        {activeTab === "categories" && (
          <LogsTab isAr={isAr} activityFilter={activityFilter} setActivityFilter={setActivityFilter}
            allActivity={allActivity} filteredActivity={filteredActivity} colors={colors} />
        )}

        <div className="h-6" />
      </div>
    </motion.div>
  );
}


