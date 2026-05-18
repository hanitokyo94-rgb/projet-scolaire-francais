import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import { useState, useEffect, useMemo } from "react";
import { getSession } from "@/lib/auth";
import { motion } from "framer-motion";
import axios from "axios";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  MessageSquare,
  Image,
  Zap,
  Users,
  UserMinus,
  ChevronRight,
  ArrowLeft,
  Calendar,
  Download,
  ChevronDown,
  X,
} from "lucide-react";

const PERIOD_OPTS = [
  { key: "1d", label: "1d" },
  { key: "7d", label: "7d" },
  { key: "1m", label: "1m" },
  { key: "all", label: "كل" },
];

const GROUP_OPTS = ["يوم", "أسبوع", "شهر"];

const ACTIVITY_FILTERS = [
  { key: "all", label: "الكل", color: "#E8380D" },
  { key: "AI_CHAT", label: "دردشة", color: "#E8380D" },
  { key: "ACTION_EXECUTION", label: "إجراءات", color: "#F97316" },
  { key: "IMAGE_GEN", label: "توليد صور", color: "#FBBF24" },
  { key: "MEMBER_JOIN", label: "دخول", color: "#22c55e" },
  { key: "MEMBER_LEAVE", label: "خروج", color: "#ef4444" },
];

function classifyActivity(item: any) {
  if (item.action === "AI_CHAT") return "AI_CHAT";
  if (item.action === "MEMBER_JOIN") return "MEMBER_JOIN";
  if (item.action === "MEMBER_LEAVE") return "MEMBER_LEAVE";
  if (item.action === "ACTION_EXECUTION") {
    if ((item.detail || "").toLowerCase().includes("generate_image") || (item.detail || "").toLowerCase().includes("droxy_generate"))
      return "IMAGE_GEN";
    return "ACTION_EXECUTION";
  }
  return item.action || "OTHER";
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("ar-SA", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function getActivityColor(type: string) {
  const map: Record<string, string> = {
    AI_CHAT: "#E8380D",
    ACTION_EXECUTION: "#F97316",
    IMAGE_GEN: "#FBBF24",
    MEMBER_JOIN: "#22c55e",
    MEMBER_LEAVE: "#ef4444",
  };
  return map[type] || "#E8380D";
}

function getActivityLabel(type: string) {
  const map: Record<string, string> = {
    AI_CHAT: "دردشة",
    ACTION_EXECUTION: "إجراء",
    IMAGE_GEN: "توليد صورة",
    MEMBER_JOIN: "دخول عضو",
    MEMBER_LEAVE: "خروج عضو",
  };
  return map[type] || type;
}

function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  const pts = data.map((v, i) => ({ v, i }));
  return (
    <div style={{ height: 32, width: 80 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={pts}>
          <Line type="monotone" dataKey="v" stroke={color} dot={false} strokeWidth={1.5} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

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
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);
  const ForwardIcon = isAr ? ArrowLeft : ChevronRight;

  const [dateRange, setDateRange] = useState(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    return {
      from: from.toISOString().split("T")[0],
      to: to.toISOString().split("T")[0],
    };
  });

  useEffect(() => {
    const fetchUsage = async () => {
      if (!guildId) return;
      setIsLoading(true);
      try {
        const sessionStr = localStorage.getItem("auth_session");
        const session = JSON.parse(sessionStr || "{}");
        const token = session.token;
        const response = await axios.get(`/api/usage/${guildId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUsageData(response.data);
      } catch (err) {
        console.error("Failed to fetch usage:", err);
      } finally {
        setIsLoading(false);
      }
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

  const currentTotal =
    period === "1d" ? todayActions :
    period === "1m" ? monthlyActions :
    totalActions;

  const filteredActivity = useMemo(() => {
    if (activityFilter === "all") return allActivity;
    return allActivity.filter((item: any) => classifyActivity(item) === activityFilter);
  }, [allActivity, activityFilter]);

  const aiChatSparkline = rawChart.slice(-8).map((x: any) => x.agent_uses || 0);
  const actionsSparkline = rawChart.slice(-8).map((x: any) => x.agent_uses || 0);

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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col min-h-screen"
      style={{ background: bg, color: textPrimary }}
      dir={isAr ? "rtl" : "ltr"}
    >
      {/* ── Header ── */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-6 py-3 border-b backdrop-blur-xl"
        style={{ background: bg + "ee", borderColor: border }}
      >
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold">Usage</span>
          {isMax && (
            <span
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
              style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }}
              data-testid="badge-max-plan"
            >
              ∞ MAX
            </span>
          )}
          {isPro && !isMax && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold text-white bg-orange-500" data-testid="badge-pro-plan">
              PRO
            </span>
          )}
          <button
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-opacity hover:opacity-70"
            style={{ borderColor: border, color: subText }}
            data-testid="button-export"
          >
            <Download className="w-3 h-3" />
            Export
          </button>
        </div>

        {/* Date range */}
        <div
          className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border"
          style={{ borderColor: border, color: subText }}
        >
          <Calendar className="w-3 h-3" />
          <span>{dateRange.from.slice(5).replace("-", "/")} – {dateRange.to.slice(5).replace("-", "/")}</span>
          <ChevronDown className="w-3 h-3" />
        </div>
      </div>

      <div className="flex-1 px-6 py-5 max-w-4xl mx-auto w-full space-y-5">

        {/* ── Top: Total + Group by + Period ── */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs mb-1" style={{ color: subText }}>إجمالي الإجراءات</p>
            <p className="text-4xl font-bold tracking-tight">{currentTotal.toLocaleString()}</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Group by */}
            <div className="relative">
              <button
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border"
                style={{ borderColor: border, color: subText }}
                onClick={() => setShowGroupMenu(!showGroupMenu)}
                data-testid="button-group-by"
              >
                Group by
                <ChevronDown className="w-3 h-3" />
              </button>
              {showGroupMenu && (
                <div
                  className="absolute top-full right-0 mt-1 rounded-xl border shadow-xl z-30 overflow-hidden min-w-[90px]"
                  style={{ background: panelBg, borderColor: border }}
                >
                  {GROUP_OPTS.map((g) => (
                    <button
                      key={g}
                      className={`block w-full ${isAr ? "text-left" : "text-right"} px-4 py-2 text-xs hover:opacity-60 transition-opacity`}
                      style={{ color: groupBy === g ? textPrimary : subText }}
                      onClick={() => { setGroupBy(g); setShowGroupMenu(false); }}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Period pills */}
            <div
              className="flex items-center rounded-lg border overflow-hidden"
              style={{ borderColor: border }}
            >
              {PERIOD_OPTS.map((p) => (
                <button
                  key={p.key}
                  className="px-3 py-1.5 text-xs transition-colors"
                  style={{
                    background: period === p.key ? (isDark ? "rgba(255,255,255,0.08)" : "#EBEBEB") : "transparent",
                    color: period === p.key ? textPrimary : subText,
                    borderRight: `1px solid ${border}`,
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

        {/* ── Main Bar Chart ── */}
        <div style={{ height: 180 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.length > 0 ? chartData : [{ name: "—", actions: 0 }]} barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke={border} vertical={false} />
              <XAxis dataKey="name" stroke={subText} fontSize={10} tickLine={false} axisLine={false} dy={6} />
              <YAxis stroke={subText} fontSize={10} tickLine={false} axisLine={false} width={28} />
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

        {/* ── Stats Row ── */}
        <div className="grid grid-cols-4 gap-0 border-y" style={{ borderColor: border }}>
          {[
            { label: "إجمالي الإجراءات", value: totalActions, sub: "منذ البداية" },
            {
              label: "الحد اليومي",
              value: isMax ? "∞" : isPro ? "100" : "—",
              sub: isMax ? "لا نهائي" : isPro ? "إجراء/يوم" : "غير مفعّل",
              isMax,
            },
            { label: "دخول الأعضاء", value: serverStats.joins, sub: "عضو جديد" },
            { label: "مغادرة الأعضاء", value: serverStats.leaves, sub: "عضو غادر" },
          ].map((s: any, i) => (
            <div
              key={i}
              className="py-4 px-4"
              style={{ borderRight: i < 3 ? `1px solid ${border}` : "none" }}
              data-testid={`stat-row-${i}`}
            >
              <p className="text-xs mb-1" style={{ color: subText }}>{s.label}</p>
              <p
                className="text-2xl font-semibold"
                style={s.isMax ? { background: "linear-gradient(135deg, #7c3aed, #4f46e5)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" } : {}}
              >
                {typeof s.value === "number" ? s.value.toLocaleString() : s.value}
              </p>
              <p className="text-xs mt-1" style={{ color: subText }}>{s.sub}</p>
            </div>
          ))}
        </div>

        {/* ── Tabs ── */}
        <div className="border-b" style={{ borderColor: border }}>
          <div className="flex gap-0">
            {[
              { key: "capabilities", label: "Bot Capabilities" },
              { key: "categories", label: "Spend categories" },
            ].map((tab) => (
              <button
                key={tab.key}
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

        {/* ── Bot Capabilities Tab ── */}
        {activeTab === "capabilities" && (
          <div className="space-y-0 border rounded-xl overflow-hidden" style={{ borderColor: border }}>
            {[
              {
                icon: <MessageSquare className="w-4 h-4" />,
                label: "دردشة الذكاء الاصطناعي",
                sublabel: "AI Chat",
                count: categoryCounts.aiChat,
                total: totalActions,
                color: "#E8380D",
                spark: aiChatSparkline,
                detail: `${categoryCounts.aiChat} محادثة`,
              },
              {
                icon: <Image className="w-4 h-4" />,
                label: "توليد الصور",
                sublabel: "Image Generation",
                count: categoryCounts.imageGen,
                total: totalActions,
                color: "#FBBF24",
                spark: rawChart.slice(-8).map(() => Math.floor(Math.random() * 3)),
                detail: `${categoryCounts.imageGen} صورة`,
              },
              {
                icon: <Zap className="w-4 h-4" />,
                label: "إجراءات السيرفر",
                sublabel: "Server Actions",
                count: categoryCounts.actions,
                total: totalActions,
                color: "#F97316",
                spark: actionsSparkline,
                detail: `${categoryCounts.actions} إجراء`,
              },
              {
                icon: <Users className="w-4 h-4" />,
                label: "دخول أعضاء",
                sublabel: "Member Joins",
                count: serverStats.joins,
                total: totalActions,
                color: "#22c55e",
                spark: rawChart.slice(-8).map((x: any) => x.joins || 0),
                detail: `${serverStats.joins} عضو`,
              },
              {
                icon: <UserMinus className="w-4 h-4" />,
                label: "مغادرة أعضاء",
                sublabel: "Member Leaves",
                count: serverStats.leaves,
                total: totalActions,
                color: "#ef4444",
                spark: rawChart.slice(-8).map((x: any) => x.leaves || 0),
                detail: `${serverStats.leaves} عضو`,
              },
            ].map((cap, i, arr) => (
              <div
                key={i}
                className="flex items-center justify-between px-5 py-4 cursor-pointer transition-colors"
                style={{
                  borderBottom: i < arr.length - 1 ? `1px solid ${border}` : "none",
                }}
                data-testid={`capability-row-${i}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: cap.color + "20", color: cap.color }}
                  >
                    {cap.icon}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{cap.label}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs" style={{ color: cap.color }}>■</span>
                      <span className="text-xs" style={{ color: subText }}>{cap.detail}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <MiniSparkline data={cap.spark} color={cap.color} />
                  <ForwardIcon className="w-4 h-4" style={{ color: subText }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Spend Categories / Logs Tab ── */}
        {activeTab === "categories" && (
          <div className="space-y-3">
            {/* Filter chips */}
            <div className="flex items-center gap-2 flex-wrap">
              {ACTIVITY_FILTERS.map((f) => (
                <button
                  key={f.key}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border transition-all"
                  style={{
                    background: activityFilter === f.key ? f.color + "20" : "transparent",
                    borderColor: activityFilter === f.key ? f.color : border,
                    color: activityFilter === f.key ? f.color : subText,
                  }}
                  onClick={() => setActivityFilter(f.key)}
                  data-testid={`filter-${f.key}`}
                >
                  {activityFilter === f.key && f.key !== "all" && (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: f.color }}
                    />
                  )}
                  {f.label}
                  {activityFilter === f.key && f.key !== "all" && (
                    <X
                      className={`w-3 h-3 ${isAr ? "mr-0.5" : "ml-0.5"}`}
                      onClick={(e) => { e.stopPropagation(); setActivityFilter("all"); }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* Log list */}
            <div className="border rounded-xl overflow-hidden" style={{ borderColor: border }}>
              {filteredActivity.length === 0 ? (
                <div className="py-12 text-center text-sm" style={{ color: subText }}>
                  لا يوجد نشاط بعد
                </div>
              ) : (
                filteredActivity.map((item: any, i: number) => {
                  const type = classifyActivity(item);
                  const color = getActivityColor(type);
                  const label = getActivityLabel(type);
                  return (
                    <div
                      key={i}
                      className="flex items-center gap-4 px-5 py-3.5 transition-colors"
                      style={{
                        borderBottom: i < filteredActivity.length - 1 ? `1px solid ${border}` : "none",
                      }}
                      data-testid={`log-row-${i}`}
                    >
                      {/* Type dot */}
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ background: color + "18" }}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ background: color }} />
                      </div>

                      {/* Label + detail */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="text-xs px-1.5 py-0.5 rounded font-medium"
                            style={{ background: color + "18", color }}
                          >
                            {label}
                          </span>
                          <p className="text-sm truncate" style={{ color: textPrimary }}>
                            {item.detail || item.action}
                          </p>
                        </div>
                      </div>

                      {/* Timestamp */}
                      <p className="text-xs shrink-0" style={{ color: subText }}>
                        {item.timestamp ? formatDate(item.timestamp) : "—"}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Bottom padding */}
        <div className="h-6" />
      </div>
    </motion.div>
  );
}
