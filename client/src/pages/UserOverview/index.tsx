import { getSession } from "@/lib/auth";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell } from "@/components/dashboard";
import { doneLoading } from "@/components/ui/skeleton";
import { usePremiumGates } from "@/hooks/use-premium-gates";
import EventBanner from "@/components/dashboard/EventBanner";
import { ChevronRight, Zap, Wallet, TrendingUp } from "lucide-react";

interface UserOverviewProps {
  lang: string;
}

interface Transaction {
  id: string;
  userId?: string;
  type: string;
  amount: string | number;
  description?: string;
  createdAt: string;
}

interface UsageSummary {
  today: number;
  total: number;
  history: { date: string; count: number }[];
}

/* ── Count-up: رقم يتصاعد بمنحنى ease-out-cubic عند ظهوره ── */
function useCountUp(target: number, duration = 1000, delay = 150) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target <= 0) {
      setValue(0);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const t0 = performance.now() + delay;
    const tick = (now: number) => {
      if (now < t0) {
        raf = requestAnimationFrame(tick);
        return;
      }
      start = start ?? now;
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return value;
}

/* ── Catmull-Rom → Bezier: خط انسيابي بلا زوايا حادة ── */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

type RangeKey = "7D" | "14D" | "30D";
const RANGE_DAYS: Record<RangeKey, number> = { "7D": 7, "14D": 14, "30D": 30 };

/* أبعاد الرسم البياني — viewBox ثابت ويتقلص عبر CSS */
const CW = 640;
const CH = 250;
const PAD = { l: 34, r: 20, t: 18, b: 34 };

export default function UserOverview({ lang }: UserOverviewProps) {
  const session = getSession();
  const userAvatar = session?.user?.avatar;
  const userName = session?.user?.username;
  const userId = session?.user?.id;
  const { isDark, colors } = useAppTheme();
  const [, navigate] = useLocation();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [accountBalance, setAccountBalance] = useState<number | null>(null);
  const [range, setRange] = useState<RangeKey>("14D");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { gates } = usePremiumGates();

  useEffect(() => {
    const loadData = async () => {
      const loadStart = Date.now();
      try {
        const session = getSession();
        const token = session?.token;
        const headers: Record<string, string> = {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        };

        const [balanceRes, usageRes, txRes] = await Promise.all([
          fetch("/api/me/balance", { headers }),
          fetch("/api/me/usage", { headers }),
          fetch("/api/transactions", { headers }),
        ]);

        if (balanceRes.ok) {
          const balanceData = await balanceRes.json();
          setAccountBalance(typeof balanceData.balance === "number" ? balanceData.balance : 0);
        }
        if (usageRes.ok) {
          const usageData = await usageRes.json();
          if (usageData && Array.isArray(usageData.history)) setUsage(usageData);
        }
        if (txRes.ok) {
          const txData = await txRes.json();
          const rows: Transaction[] = Array.isArray(txData) ? txData : [];
          rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setTransactions(rows.slice(0, 8));
        }
      } catch (error) {
        console.error("Error loading data:", error);
        setTransactions([]);
      } finally {
        doneLoading(setLoading, loadStart);
      }
    };
    if (userId) loadData();
  }, [userId]);

  const t = {
    en: {
      welcomeBack: "Welcome back",
      subtitle: "Get a comprehensive overview of all your Drox activity",
      requestsToday: "Requests Today",
      peakDay: "peak day",
      last14: "last 14 days",
      balance: "Account Balance",
      moneyIn: "in",
      moneyOut: "out",
      activity: "Activity",
      activeDays: "active days",
      avgPerDay: "avg / day",
      activityChart: "Requests Activity",
      vsPrev: "vs previous period",
      totalLabel: "Total",
      peakLabel: "Peak",
      avgLabel: "Average",
      requests: "requests",
      recentTransactions: "Recent Transactions",
      type: "Type",
      amount: "Amount",
      time: "Time",
      status: "Status",
      completed: "Completed",
      pending: "Pending",
      noTx: "No transactions yet",
      levelHint: "Keep it up to level your usage",
    },
    ar: {
      welcomeBack: "أهلا بعودتك",
      subtitle: "نظرة شاملة على كل نشاطك في Drox",
      requestsToday: "طلبات اليوم",
      peakDay: "أعلى يوم",
      last14: "آخر ١٤ يوم",
      balance: "رصيد الحساب",
      moneyIn: "داخل",
      moneyOut: "خارج",
      activity: "النشاط",
      activeDays: "أيام نشطة",
      avgPerDay: "المعدل / يوم",
      activityChart: "نشاط الطلبات",
      vsPrev: "مقارنة بالفترة السابقة",
      totalLabel: "الإجمالي",
      peakLabel: "الذروة",
      avgLabel: "المتوسط",
      requests: "طلب",
      recentTransactions: "التحويلات الأخيرة",
      type: "النوع",
      amount: "المبلغ",
      time: "الوقت",
      status: "الحالة",
      completed: "مكتمل",
      pending: "قيد الانتظار",
      noTx: "لا توجد تحويلات بعد",
      levelHint: "واصل النشاط لترفع مستواك",
    },
    fr: {
      welcomeBack: "Bon retour",
      subtitle: "Un aperçu complet de toute votre activité Drox",
      requestsToday: "Requêtes Aujourd'hui",
      peakDay: "jour record",
      last14: "14 derniers jours",
      balance: "Solde du Compte",
      moneyIn: "entrées",
      moneyOut: "sorties",
      activity: "Activité",
      activeDays: "jours actifs",
      avgPerDay: "moy. / jour",
      activityChart: "Activité des Requêtes",
      vsPrev: "vs période précédente",
      totalLabel: "Total",
      peakLabel: "Pic",
      avgLabel: "Moyenne",
      requests: "requêtes",
      recentTransactions: "Transactions Récentes",
      type: "Type",
      amount: "Montant",
      time: "Heure",
      status: "Statut",
      completed: "Terminé",
      pending: "En attente",
      noTx: "Aucune transaction",
      levelHint: "Continuez pour progresser",
    },
  }[(lang as "en" | "ar" | "fr") || "en"] || {
    welcomeBack: "Welcome back",
    subtitle: "Get a comprehensive overview of all your Drox activity",
    requestsToday: "Requests Today",
    peakDay: "peak day",
    last14: "last 14 days",
    balance: "Account Balance",
    moneyIn: "in",
    moneyOut: "out",
    activity: "Activity",
    activeDays: "active days",
    avgPerDay: "avg / day",
    activityChart: "Requests Activity",
    vsPrev: "vs previous period",
    totalLabel: "Total",
    peakLabel: "Peak",
    avgLabel: "Average",
    requests: "requests",
    recentTransactions: "Recent Transactions",
    type: "Type",
    amount: "Amount",
    time: "Time",
    status: "Status",
    completed: "Completed",
    pending: "Pending",
    noTx: "No transactions yet",
    levelHint: "Keep it up to level your usage",
  };

  const isAr = lang === "ar";
  const locale = isAr ? "ar-SA" : lang === "fr" ? "fr-FR" : "en-US";

  /* ── بيانات مشتقة ── */
  const fullHistory = usage?.history ?? [];
  const requestsToday = usage?.today ?? 0;
  const last14 = fullHistory.slice(-14);
  const usageTotal14 = last14.reduce((s, h) => s + h.count, 0);
  const peakDay = Math.max(0, ...last14.map((h) => h.count));
  const activeDays = last14.filter((h) => h.count > 0).length;
  const avg14 = last14.length ? usageTotal14 / last14.length : 0;

  const credits = transactions
    .filter((tx) => ["credit", "refund", "gift", "redeem"].includes(tx.type))
    .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
  const debits = transactions
    .filter((tx) => !["credit", "refund", "gift", "redeem"].includes(tx.type))
    .reduce((s, tx) => s + Math.abs(Number(tx.amount) || 0), 0);

  /* ── نطاق الرسم البياني ── */
  const rangeDays = Math.min(RANGE_DAYS[range], Math.max(1, fullHistory.length));
  const visible = fullHistory.slice(-rangeDays);
  const rangeTotal = visible.reduce((s, h) => s + h.count, 0);
  const half = Math.floor(visible.length / 2) || 1;
  const firstHalf = visible.slice(0, half).reduce((s, h) => s + h.count, 0);
  const secondHalf = visible.slice(half).reduce((s, h) => s + h.count, 0);
  const changePct =
    firstHalf === 0 ? (secondHalf > 0 ? 100 : 0) : Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
  const visibleMax = Math.max(0, ...visible.map((h) => h.count));
  const yMax = Math.max(4, Math.ceil((visibleMax * 1.15) / 4) * 4);
  const yStep = Math.max(1, Math.round(yMax / 2));

  const plotW = CW - PAD.l - PAD.r;
  const plotH = CH - PAD.t - PAD.b;
  const px = (i: number) => PAD.l + (visible.length <= 1 ? plotW / 2 : (i / (visible.length - 1)) * plotW);
  const py = (v: number) => PAD.t + plotH - (v / yMax) * plotH;
  const chartPts = visible.map((h, i) => ({ x: px(i), y: py(h.count) }));
  const lineD = smoothPath(chartPts);
  const areaD =
    chartPts.length > 1
      ? `${lineD} L ${chartPts[chartPts.length - 1].x.toFixed(2)} ${PAD.t + plotH} L ${chartPts[0].x.toFixed(2)} ${PAD.t + plotH} Z`
      : "";
  const baseY = PAD.t + plotH;

  const hoverPoint = hoverIdx !== null && visible[hoverIdx] ? chartPts[hoverIdx] : null;
  const lastPt = chartPts[chartPts.length - 1];

  const fmtDate = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const formatTime = (timestamp: string) =>
    new Date(timestamp).toLocaleString(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  /* hover: أقرب نقطة لموضع المؤشر (يعمل باللمس أيضاً) */
  const pointFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || visible.length === 0) return null;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * CW;
    let best = 0;
    let bestDist = Infinity;
    chartPts.forEach((p, i) => {
      const d = Math.abs(p.x - x);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  };

  /* ── أرقام متصاعدة ── */
  const todayCount = useCountUp(requestsToday, 900, 250);
  const balanceCount = useCountUp(accountBalance ?? 0, 1100, 350);
  const activityCount = useCountUp(usageTotal14, 1000, 450);
  const rangeCount = useCountUp(rangeTotal, 900, 200);

  /* ── لوحة موحّدة: نفس لغة الـ Card component (حد شعري + توهج دافئ) ── */
  const panel: React.CSSProperties = isDark
    ? {
        background: "linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.018))",
        border: "1px solid rgba(255,255,255,0.08)",
        boxShadow: "0 1px 2px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)",
      }
    : {
        background: "#ffffff",
        border: "1px solid rgba(0,0,0,0.08)",
        boxShadow: "0 1px 3px rgba(0,0,0,0.07)",
      };
  const chipBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)";
  const trackBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
  const rowBg = isDark ? "rgba(0,0,0,0.2)" : "#F8F8F8";

  const barFill = "linear-gradient(90deg,#FDBA74 0%,#F97316 55%,#EA580C 100%)";
  const barFillRtl = "linear-gradient(270deg,#FDBA74 0%,#F97316 55%,#EA580C 100%)";

  /* شريط تقدم متحرك مع نسبة قصوى 100% */
  const StatBar = ({ pct, delay }: { pct: number; delay: number }) => (
    <div
      className="h-[6px] rounded-full overflow-hidden"
      style={{ background: trackBg }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
    >
      <div
        className="h-full rounded-full ov-bar"
        style={{ width: `${Math.min(100, Math.max(pct > 0 ? 4 : 0, pct))}%`, background: isAr ? barFillRtl : barFill, animationDelay: `${delay}ms` }}
      />
    </div>
  );

  /* بطاقة إحصائية موحّدة: تسمية + رقم كبير + شريط + سطرين معلومات + سهم */
  const StatCard = ({
    testid,
    title,
    icon,
    big,
    barPct,
    barDelay,
    meta1,
    meta2,
    href,
    riseDelay,
  }: {
    testid: string;
    title: string;
    icon: React.ReactNode;
    big: React.ReactNode;
    barPct: number;
    barDelay: number;
    meta1: string;
    meta2: string;
    href: string;
    riseDelay: number;
  }) => (
    <button
      type="button"
      onClick={() => navigate(href)}
      data-testid={testid}
      className={`group relative text-start p-5 rounded-[18px] snap-start shrink-0 w-[78%] sm:w-[300px] lg:w-auto overflow-hidden ov-rise transition-[transform,border-color,box-shadow] duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.985] ${isAr ? "text-right" : "text-left"}`}
      style={{ ...panel, animationDelay: `${riseDelay}ms`, borderColor: undefined }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = "rgba(249,115,22,0.35)")}
      onMouseLeave={(e) => (e.currentTarget.style.borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)")}
    >
      {/* توهج برتقالي خافت في الزاوية — يظهر عند التمرير */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-16 end-[-40px] h-40 w-40 rounded-full opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: "radial-gradient(circle, rgba(249,115,22,0.14) 0%, transparent 65%)" }}
      />
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: colors.sub }}>
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded-lg shrink-0"
            style={{ background: "rgba(249,115,22,0.14)", color: "#FB923C" }}
          >
            {icon}
          </span>
          {title}
        </span>
        <ChevronRight
          className={`h-4 w-4 shrink-0 opacity-40 transition-[transform,opacity] duration-300 group-hover:opacity-100 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5`}
          style={{ color: colors.sub }}
        />
      </span>
      <span className={`block mt-2 text-[34px] font-bold tracking-tight tabular-nums ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.text }}>
        {big}
      </span>
      <span className="block mt-3">
        <StatBar pct={barPct} delay={barDelay} />
      </span>
      <span className={`flex items-center justify-between gap-2 mt-2 text-[11.5px] ${isAr ? "flex-row-reverse text-right" : "text-left"}`}>
        <span style={{ color: colors.sub }}>{meta1}</span>
        <span style={{ color: isDark ? "#6b7280" : "#9ca3af" }}>{meta2}</span>
      </span>
    </button>
  );

  if (loading) {
    return <PageShell loading />;
  }

  return (
    <div className="space-y-6" dir={isAr ? "rtl" : "ltr"}>
      {/* ── الترويسة: الصورة + الترحيب ── */}
      <div className={`flex items-center gap-4 pb-1 flex-wrap min-w-0 ov-rise ${isAr ? "text-right" : "text-left"}`}>
        {userAvatar ? (
          <img
            src={userAvatar}
            alt={userName || "avatar"}
            className="h-[52px] w-[52px] shrink-0 rounded-full object-cover"
            style={{ boxShadow: "0 0 0 2px rgba(249,115,22,0.55), 0 0 0 5px rgba(249,115,22,0.12)" }}
            draggable={false}
          />
        ) : (
          <span
            className="h-[52px] w-[52px] shrink-0 rounded-full inline-flex items-center justify-center text-xl font-bold"
            style={{ background: "linear-gradient(135deg,#F97316,#EA580C)", color: "#1f1003", boxShadow: "0 0 0 2px rgba(249,115,22,0.35), 0 0 0 6px rgba(249,115,22,0.1)" }}
          >
            {(userName || "D").slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-[24px] sm:text-[27px] font-bold leading-tight tracking-tight truncate" style={{ color: colors.text }}>
            {t.welcomeBack}
            {userName ? (
              <span
                className="ms-1.5"
                style={{
                  background: "linear-gradient(120deg,#FB923C,#F97316)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                {userName}
              </span>
            ) : null}
          </h1>
          <p className="text-[13px] mt-1 truncate" style={{ color: colors.sub }}>
            {t.subtitle}
          </p>
        </div>
      </div>

      {/* Premium Gates live event */}
      {gates.activeEvent && (
        <EventBanner
          name={gates.activeEvent.name}
          startAt={gates.activeEvent.startAt}
          endAt={gates.activeEvent.endAt}
          lang={(lang as "en" | "ar" | "fr") || "en"}
          bannerBg={gates.activeEvent.bannerBg}
        />
      )}

      {/* ── بطاقات الإحصائيات الثلاث — سطر قابل للسحب على الجوال ── */}
      <div
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-3 lg:overflow-visible"
        data-testid="stats-rail"
      >
        <StatCard
          testid="card-requests"
          title={t.requestsToday}
          icon={<Zap className="h-3.5 w-3.5" />}
          big={Math.round(todayCount).toLocaleString()}
          barPct={peakDay > 0 ? (requestsToday / peakDay) * 100 : 0}
          barDelay={450}
          meta1={`${peakDay.toLocaleString()} ${t.peakDay}`}
          meta2={`${usageTotal14.toLocaleString()} ${t.last14}`}
          href="/usage"
          riseDelay={80}
        />
        <StatCard
          testid="card-balance"
          title={t.balance}
          icon={<Wallet className="h-3.5 w-3.5" />}
          big={`$${balanceCount.toFixed(2)}`}
          barPct={credits + debits > 0 ? (credits / (credits + debits)) * 100 : 0}
          barDelay={600}
          meta1={`+$${credits.toFixed(2)} ${t.moneyIn}`}
          meta2={`$${debits.toFixed(2)} ${t.moneyOut}`}
          href="/membership"
          riseDelay={180}
        />
        <StatCard
          testid="card-activity"
          title={t.activity}
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          big={Math.round(activityCount).toLocaleString()}
          barPct={(activeDays / 14) * 100}
          barDelay={750}
          meta1={`${activeDays}/14 ${t.activeDays}`}
          meta2={`${Math.round(avg14).toLocaleString()} ${t.avgPerDay}`}
          href="/usage"
          riseDelay={280}
        />
      </div>

      {/* ── بطاقة الرسم البياني الكبيرة ── */}
      <div
        className="relative p-5 sm:p-6 rounded-[18px] overflow-hidden ov-rise"
        style={{ ...panel, animationDelay: "360ms" }}
        data-testid="card-activity-chart"
      >
        {/* توهج برتقالي ديكوري في الزاوية العلوية */}
        <span
          aria-hidden
          className="pointer-events-none absolute -top-24 end-[-60px] h-64 w-64 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(249,115,22,0.10) 0%, transparent 62%)" }}
        />

        {/* الترويسة: العنوان + مبدّل النطاق */}
        <div className="relative flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[13px] font-semibold" style={{ color: colors.sub }}>
            {t.activityChart}
          </p>
          <div
            className="inline-flex items-center gap-1 rounded-full p-1"
            style={{ background: chipBg, border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)"}` }}
            role="tablist"
          >
            {(Object.keys(RANGE_DAYS) as RangeKey[]).map((key) => (
              <button
                key={key}
                role="tab"
                aria-selected={range === key}
                onClick={() => {
                  setRange(key);
                  setHoverIdx(null);
                }}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-all duration-200 active:scale-95 ${
                  range === key ? "" : "hover:opacity-80"
                }`}
                style={
                  range === key
                    ? {
                        background: "linear-gradient(135deg,#FB923C,#F97316)",
                        color: "#1f1003",
                        boxShadow: "0 2px 10px rgba(249,115,22,0.35)",
                      }
                    : { color: colors.sub }
                }
              >
                {key}
              </button>
            ))}
          </div>
        </div>

        {/* الرقم الكبير + شريحة التغير */}
        <div className="relative flex items-end gap-3 flex-wrap mt-3">
          <p className="text-[40px] sm:text-[46px] font-bold tracking-tight leading-none tabular-nums" style={{ color: colors.text }}>
            {Math.round(rangeCount).toLocaleString()}
          </p>
          <div className={`flex items-center gap-2 pb-1.5 ${isAr ? "flex-row-reverse" : ""}`}>
            <span className="text-[15px] font-semibold" style={{ color: colors.sub }}>
              {t.requests}
            </span>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums"
              style={{
                background: changePct > 0 ? "rgba(249,115,22,0.15)" : changePct < 0 ? "rgba(239,68,68,0.14)" : chipBg,
                color: changePct > 0 ? "#FB923C" : changePct < 0 ? "#F87171" : colors.sub,
              }}
            >
              {changePct > 0 ? "▲" : changePct < 0 ? "▼" : "•"} {Math.abs(changePct).toFixed(1)}%
            </span>
          </div>
          <span className="w-full text-[11.5px]" style={{ color: isDark ? "#6b7280" : "#9ca3af" }}>
            {t.vsPrev}
          </span>
        </div>

        {/* الرسم البياني — إحداثيات LTR دائماً */}
        <div className="relative mt-4" dir="ltr">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${CW} ${CH}`}
            className="w-full aspect-[640/250] touch-pan-y"
            onMouseMove={(e) => setHoverIdx(pointFromClientX(e.clientX))}
            onMouseLeave={() => setHoverIdx(null)}
            onTouchStart={(e) => setHoverIdx(pointFromClientX(e.touches[0].clientX))}
            onTouchMove={(e) => setHoverIdx(pointFromClientX(e.touches[0].clientX))}
            onTouchEnd={() => setHoverIdx(null)}
            role="img"
            aria-label={t.activityChart}
          >
            <defs>
              <linearGradient id="ovLineGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FDBA74" />
                <stop offset="55%" stopColor="#F97316" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
              <linearGradient id="ovAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(249,115,22,0.28)" />
                <stop offset="60%" stopColor="rgba(249,115,22,0.07)" />
                <stop offset="100%" stopColor="rgba(249,115,22,0)" />
              </linearGradient>
            </defs>

            {/* شبكة أفقية + تسميات المحور الرأسي */}
            {[yMax, yMax - yStep, 0].map((v, i) => (
              <g key={i}>
                <line
                  x1={PAD.l}
                  x2={CW - PAD.r}
                  y1={py(v)}
                  y2={py(v)}
                  stroke={isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.08)"}
                  strokeDasharray="3 6"
                />
                <text x={PAD.l - 8} y={py(v) + 4} textAnchor="end" fontSize="11" fill={isDark ? "#6b7280" : "#9ca3af"}>
                  {v}
                </text>
              </g>
            ))}

            {/* تعبئة المنطقة تحت الخط */}
            {areaD && <path d={areaD} fill="url(#ovAreaGrad)" className="ov-area" />}

            {/* الخط المتدرج — يُرسم تدريجياً عند الظهور وعند تغيير النطاق */}
            {lineD && (
              <path
                key={range}
                d={lineD}
                fill="none"
                stroke="url(#ovLineGrad)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                className="ov-draw"
              />
            )}

            {/* نقطة "الآن" النابضة على آخر نقطة */}
            {lastPt && visible[visible.length - 1]?.count > 0 && (
              <g>
                <circle cx={lastPt.x} cy={lastPt.y} r="9" fill="rgba(249,115,22,0.35)" className="ov-pulse" />
                <circle cx={lastPt.x} cy={lastPt.y} r="3.5" fill="#F97316" stroke={isDark ? "#111" : "#fff"} strokeWidth="1.5" />
              </g>
            )}

            {/* خط التتبع + نقطة التفاعل عند التمرير */}
            {hoverPoint && (
              <g>
                <line
                  x1={hoverPoint.x}
                  x2={hoverPoint.x}
                  y1={PAD.t}
                  y2={baseY}
                  stroke="rgba(249,115,22,0.4)"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <circle cx={hoverPoint.x} cy={hoverPoint.y} r="5" fill="#F97316" stroke={isDark ? "#111" : "#fff"} strokeWidth="2" />
              </g>
            )}

            {/* تسميات التواريخ على المحور الأفقي */}
            {visible.map((h, i) => {
              const every = Math.max(1, Math.ceil(visible.length / 6));
              if (i % every !== 0 && i !== visible.length - 1) return null;
              return (
                <text
                  key={h.date + i}
                  x={px(i)}
                  y={CH - 8}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill={isDark ? "#6b7280" : "#9ca3af"}
                >
                  {fmtDate(h.date)}
                </text>
              );
            })}
          </svg>

          {/* التلميح العائم — يتبع نقطة التمرير */}
          {hoverPoint && hoverIdx !== null && visible[hoverIdx] && (
            <div
              className="pointer-events-none absolute z-10 px-3 py-2.5 rounded-xl w-[118px]"
              style={{
                left: `${Math.min(80, Math.max(20, (hoverPoint.x / CW) * 100))}%`,
                ...(hoverPoint.y / CH < 0.42
                  ? { top: `${(hoverPoint.y / CH) * 100 + 6}%` }
                  : { bottom: `${(1 - hoverPoint.y / CH) * 100 + 5}%` }),
                transform: "translateX(-50%)",
                background: isDark ? "rgba(32,32,36,0.96)" : "rgba(255,255,255,0.97)",
                border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}`,
                boxShadow: "0 12px 32px rgba(0,0,0,0.4)",
                backdropFilter: "blur(12px)",
              }}
            >
              <p className="text-[10.5px] font-medium" style={{ color: colors.sub }}>
                {fmtDate(visible[hoverIdx].date)}
              </p>
              <p className="text-[17px] font-bold tabular-nums leading-tight mt-0.5" style={{ color: colors.text }}>
                {visible[hoverIdx].count.toLocaleString()}{" "}
                <span className="text-[11px] font-semibold" style={{ color: colors.sub }}>
                  {t.requests}
                </span>
              </p>
              <p className="flex items-center gap-1.5 text-[10.5px] mt-1" style={{ color: colors.sub }}>
                <span className="inline-block h-2 w-2 rounded-[3px]" style={{ background: "#F97316" }} />
                {visibleMax > 0 ? Math.round((visible[hoverIdx].count / visibleMax) * 100) : 0}% {t.peakLabel.toLowerCase()}
              </p>
            </div>
          )}
        </div>

        {/* صف الإحصائيات السفلي: إجمالي / ذروة / متوسط */}
        <div className={`grid grid-cols-3 gap-3 mt-4 pt-4 ${isAr ? "text-right" : "text-left"}`} style={{ borderTop: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}` }}>
          {[
            { label: t.totalLabel, value: rangeTotal.toLocaleString(), dot: "#F97316" },
            { label: t.peakLabel, value: visibleMax.toLocaleString(), dot: "#FDBA74" },
            { label: t.avgLabel, value: (visible.length ? rangeTotal / visible.length : 0).toFixed(1), dot: isDark ? "#e5e7eb" : "#111827" },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-1 min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-medium truncate" style={{ color: colors.sub }}>
                <span className="inline-block h-2 w-2 rounded-[3px] shrink-0" style={{ background: s.dot }} />
                {s.label}
              </span>
              <span className="text-[16px] font-bold tabular-nums truncate" style={{ color: colors.text }}>
                {s.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── التحويلات الأخيرة ── */}
      <div
        className="relative p-5 sm:p-6 rounded-[18px] overflow-hidden ov-rise"
        style={{ ...panel, animationDelay: "460ms" }}
        data-testid="card-recent-transactions"
      >
        <p className={`text-[13px] font-semibold ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
          {t.recentTransactions}
        </p>

        {transactions.length === 0 ? (
          <p className="text-sm py-8 text-center" style={{ color: colors.sub }}>
            {t.noTx}
          </p>
        ) : (
          <div className="space-y-2 mt-3">
            {transactions.map((transaction, i) => {
              const amountNum = Number(transaction.amount) || 0;
              const isPositive = ["credit", "refund", "gift", "redeem"].includes(transaction.type);
              return (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between p-3.5 rounded-xl transition-all ov-rise"
                  style={{ background: rowBg, border: `1px solid ${colors.border}`, animationDelay: `${500 + i * 60}ms` }}
                  data-testid={`transaction-row-${transaction.id}`}
                >
                  <div className={`flex items-center gap-3 flex-1 min-w-0 ${isAr ? "flex-row-reverse text-right" : "text-left"}`}>
                    <div
                      className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-sm font-bold"
                      style={{
                        background: isPositive ? "rgba(249,115,22,0.14)" : "rgba(239,68,68,0.1)",
                        color: isPositive ? "#FB923C" : "#F87171",
                      }}
                      aria-hidden
                    >
                      {isPositive ? "↑" : "↓"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium capitalize truncate" style={{ color: colors.text }} data-testid={`transaction-desc-${transaction.id}`}>
                        {transaction.description || transaction.type}
                      </p>
                      <p className="text-[10.5px] mt-0.5" style={{ color: colors.sub }}>
                        <span data-testid={`transaction-time-${transaction.id}`}>{formatTime(transaction.createdAt)}</span>
                        <span className="mx-1">•</span>
                        <span className="capitalize">{transaction.type}</span>
                      </p>
                    </div>
                  </div>
                  <p
                    className="text-sm font-bold shrink-0 tabular-nums"
                    style={{ color: isPositive ? "#FB923C" : "#F87171" }}
                    data-testid={`transaction-amount-${transaction.id}`}
                  >
                    {isPositive ? "+" : "-"}${Math.abs(amountNum).toFixed(2)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
