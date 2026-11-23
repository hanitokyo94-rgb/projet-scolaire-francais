import { getSession } from "@/lib/auth";
import { useEffect, useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell } from "@/components/dashboard";
import { doneLoading } from "@/components/ui/skeleton";
import { usePremiumGates } from "@/hooks/use-premium-gates";
import EventBanner from "@/components/dashboard/EventBanner";
import droxBrandLogo from "@/pages/drox.png";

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

export default function UserOverview({ lang }: UserOverviewProps) {
  const session = getSession();
  const userAvatar = session?.user?.avatar;
  const userName = session?.user?.username;
  const userId = session?.user?.id;
  const { isDark, colors } = useAppTheme();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [accountBalance, setAccountBalance] = useState<number | null>(null);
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
    en: { welcome: "Welcome", balance: "Account Balance", requests: "Requests Today", recentTransactions: "Recent Transactions", type: "Type", amount: "Amount", time: "Time", status: "Status", completed: "Completed", pending: "Pending", last14: "last 14 days" },
    ar: { welcome: "أهلا وسهلا", balance: "رصيد الحساب", requests: "الطلبات اليوم", recentTransactions: "التحويلات الأخيرة", type: "النوع", amount: "المبلغ", time: "الوقت", status: "الحالة", completed: "مكتمل", pending: "قيد الانتظار", last14: "آخر ١٤ يوم" },
    fr: { welcome: "Bienvenue", balance: "Solde du Compte", requests: "Requêtes Aujourd'hui", recentTransactions: "Transactions Récentes", type: "Type", amount: "Montant", time: "Temps", status: "Statut", completed: "Terminé", pending: "En attente", last14: "14 derniers jours" }
  }[(lang as 'en' | 'ar' | 'fr') || 'en'] || { welcome: "Welcome", balance: "Account Balance", requests: "Requests Today", recentTransactions: "Recent Transactions", type: "Type", amount: "Amount", time: "Time", status: "Status", completed: "Completed", pending: "Pending", last14: "last 14 days" };

  const requestsToday = usage?.today ?? 0;
  const usageHistory = usage?.history ?? [];
  const usageTotal14 = usageHistory.reduce((s, h) => s + h.count, 0);
  // Real sparkline from the 14-day usage history (0 → 32px vertical range).
  const maxDay = Math.max(1, ...usageHistory.map((h) => h.count));
  const sparkPoints = usageHistory
    .map((h, i) => `${10 + i * (180 / Math.max(1, usageHistory.length - 1))},${26 - (h.count / maxDay) * 20}`)
    .join(" ");

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const isAr = lang === 'ar';
  const rowBg = isDark ? "rgba(0,0,0,0.2)" : "#F8F8F8";
  const skeletonBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";

  // Initial load routes through the shared PageShell skeleton (the ONE loading
  // component) — the page no longer appears first and then loads again with
  // an inner skeleton inside the transactions card.
  if (loading) {
    return <PageShell loading />;
  }

  return (
    <div className="space-y-6" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Welcome — thin elegant line: Drox logo sized to the text + WELCOME {username}. */}
      <div className="flex items-center gap-3 pb-2 flex-wrap min-w-0">
        <img
          src={droxBrandLogo}
          alt="DROX"
          className="h-[40px] w-[40px] shrink-0 object-contain"
          draggable={false}
        />
        <h1
          className="min-w-0 truncate text-[26px] leading-tight"
          style={{
            color: colors.text,
            fontFamily: "'Playfair Display', serif",
            fontWeight: 400,
            letterSpacing: "0.08em",
          }}
        >
          WELCOME
          {userName ? (
            <span
              style={{
                fontWeight: 600,
                letterSpacing: "0.02em",
                background: "linear-gradient(120deg,#FB923C,#F97316)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              {" "}
              {userName}
            </span>
          ) : null}
        </h1>
      </div>

      {/* Premium Gates live event — promotional banner with flip-clock countdown.
          Renders only while an enabled event window is active; hides itself
          the second the countdown reaches zero. */}
      {gates.activeEvent && (
        <EventBanner
          name={gates.activeEvent.name}
          startAt={gates.activeEvent.startAt}
          endAt={gates.activeEvent.endAt}
          lang={(lang as "en" | "ar" | "fr") || "en"}
          bannerBg={gates.activeEvent.bannerBg}
        />
      )}

      {/* Balance + Requests — one horizontal finger-swipe rail (snap scroll). */}
      <div
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        data-testid="stats-rail"
      >
        {/* Balance Card - Liquid Glass */}
        <div
          className="relative p-6 rounded-3xl overflow-hidden snap-start shrink-0 w-[86%] sm:w-[420px] max-w-full"
          style={{
            background: isDark 
              ? "rgba(255,255,255,0.03)" 
              : "#ffffff",
            border: isDark ? "1px solid rgba(255,255,255,0.18)" : "1px solid rgba(0,0,0,0.12)",
            backdropFilter: "blur(40px)",
            WebkitBackdropFilter: "blur(40px)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 1px rgba(0,0,0,0.05)",
          }}
          data-testid="card-balance"
        >
          <div className="space-y-2">
            <p className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
              {t.balance}
            </p>
            <p className={`text-4xl font-bold tracking-tight ${isAr ? 'text-right' : 'text-left'}`} style={isDark ? { background: "linear-gradient(120deg,#FB923C,#F97316)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" } : { color: "#EA580C" }}>
              {accountBalance === null
                ? <span className="inline-block w-24 h-10 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.1)", WebkitTextFillColor: "initial" }} />
                : `$${accountBalance.toLocaleString()}`
              }
            </p>
          </div>
          
          {/* Mini Chart — real 14-day usage history */}
          <div className="mt-4 h-8 relative">
            <svg width="100%" height="100%" viewBox="0 0 200 32" className="opacity-60" preserveAspectRatio="none">
              {sparkPoints ? (
                <polyline points={sparkPoints} fill="none" stroke={isDark ? "#F97316" : "#EA580C"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              ) : null}
            </svg>
          </div>
        </div>

        {/* Requests Card - Liquid Glass */}
        <div
          className="relative p-6 rounded-3xl overflow-hidden snap-start shrink-0 w-[86%] sm:w-[420px] max-w-full"
          style={{
            background: isDark 
              ? "rgba(255,255,255,0.03)" 
              : "#ffffff",
            border: "1px solid rgba(255,255,255,0.18)",
            backdropFilter: "blur(40px)",
            WebkitBackdropFilter: "blur(40px)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 1px rgba(0,0,0,0.05)",
          }}
          data-testid="card-requests"
        >
          <div className="space-y-2">
            <p className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
              {t.requests}
            </p>
            <p className={`text-4xl font-bold tracking-tight ${isAr ? 'text-right' : 'text-left'}`} style={isDark ? { background: "linear-gradient(120deg,#FB923C,#F97316)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" } : { color: "#EA580C" }}>
              {requestsToday.toLocaleString()}
            </p>
            <p className={`text-xs ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
              {usageTotal14.toLocaleString()} {t.last14}
            </p>
          </div>
          
          {/* Progress bar — share of the last-14-day peak day */}
          <div className="mt-4 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.1)" }}>
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{
                width: `${Math.min(100, Math.round((requestsToday / maxDay) * 100))}%`,
                background: "linear-gradient(90deg,#F97316,#FB923C)",
              }}
            />
          </div>
        </div>
      </div>

      {/* Recent Transactions - Liquid Glass */}
      <div
        className="relative p-6 rounded-3xl overflow-hidden"
        style={{
          background: isDark 
            ? "rgba(255,255,255,0.03)" 
            : "#ffffff",
          border: "1px solid rgba(255,255,255,0.18)",
          backdropFilter: "blur(40px)",
          WebkitBackdropFilter: "blur(40px)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 1px rgba(0,0,0,0.05)",
        }}
        data-testid="card-recent-transactions"
      >
        <p className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
          {t.recentTransactions}
        </p>

        {transactions.length === 0 ? (
          <p className={`text-sm py-8 text-center`} style={{ color: colors.sub }}>
            {isAr ? 'لا توجد تحويلات بعد' : 'No transactions yet'}
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((transaction) => {
              const amountNum = Number(transaction.amount) || 0;
              const isPositive = ["credit", "refund", "gift", "redeem"].includes(transaction.type);
              return (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between p-4 rounded-xl transition-all"
                  style={{ background: rowBg, border: `1px solid ${colors.border}` }}
                  data-testid={`transaction-row-${transaction.id}`}
                >
                  <div className={`flex items-center gap-3 flex-1 ${isAr ? 'flex-row-reverse' : ''}`}>
                    <div
                      className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-sm"
                      style={{ background: skeletonBg }}
                      aria-hidden
                    >
                      {isPositive ? "↑" : "↓"}
                    </div>
                    <div className={`flex-1 ${isAr ? 'text-right' : 'text-left'}`}>
                      <p className="text-sm font-medium capitalize" style={{ color: colors.text }} data-testid={`transaction-desc-${transaction.id}`}>
                        {transaction.description || transaction.type}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: colors.sub }}>
                        <span data-testid={`transaction-time-${transaction.id}`}>{formatTime(transaction.createdAt)}</span>
                        <span className="mx-1">•</span>
                        <span className="capitalize">{transaction.type}</span>
                      </p>
                    </div>
                  </div>
                  <p
                    className="text-sm font-medium shrink-0"
                    style={{ color: isPositive ? "#10b981" : "#ef4444" }}
                    data-testid={`transaction-amount-${transaction.id}`}
                  >
                    {isPositive ? '+' : '-'}${Math.abs(amountNum).toFixed(2)}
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
