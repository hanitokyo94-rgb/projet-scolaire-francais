import { getSession } from "@/lib/auth";
import { useEffect, useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { SkeletonList, doneLoading } from "@/components/ui/skeleton";

interface UserOverviewProps {
  lang: string;
}

interface Transaction {
  id: string;
  userId: string;
  type: "deposit" | "withdrawal" | "refund" | "transfer" | "bonus";
  amount: number;
  currency: string;
  status: "completed" | "pending";
  timestamp: string;
  description: string;
}

interface User {
  id: string;
  username: string;
  avatar?: string;
  balance?: number;
}

export default function UserOverview({ lang }: UserOverviewProps) {
  const session = getSession();
  const userAvatar = session?.user?.avatar;
  const userName = session?.user?.username;
  const userId = session?.user?.id;
  const { isDark, colors } = useAppTheme();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [users, setUsers] = useState<{ [key: string]: User }>({});
  const [loading, setLoading] = useState(true);
  const [accountBalance, setAccountBalance] = useState<number | null>(null);

  useEffect(() => {
    const loadData = async () => {
      const loadStart = Date.now();
      try {
        const session = getSession();
        const token = session?.token;
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

        const balanceResponse = await fetch("/api/me/balance", { headers });
        if (balanceResponse.ok) {
          const balanceData = await balanceResponse.json();
          setAccountBalance(typeof balanceData.balance === "number" ? balanceData.balance : 0);
        }

        setTransactions([]);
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
    en: { welcome: "Welcome", balance: "Account Balance", requests: "Daily Requests", recentTransactions: "Recent Transactions", type: "Type", amount: "Amount", time: "Time", status: "Status", completed: "Completed", pending: "Pending" },
    ar: { welcome: "أهلا وسهلا", balance: "رصيد الحساب", requests: "الطلبات اليومية", recentTransactions: "التحويلات الأخيرة", type: "النوع", amount: "المبلغ", time: "الوقت", status: "الحالة", completed: "مكتمل", pending: "قيد الانتظار" },
    fr: { welcome: "Bienvenue", balance: "Solde du Compte", requests: "Requêtes Quotidiennes", recentTransactions: "Transactions Récentes", type: "Type", amount: "Montant", time: "Temps", status: "Statut", completed: "Terminé", pending: "En attente" }
  }[(lang as 'en' | 'ar' | 'fr') || 'en'] || { welcome: "Welcome", balance: "Account Balance", requests: "Daily Requests", recentTransactions: "Recent Transactions", type: "Type", amount: "Amount", time: "Time", status: "Status", completed: "Completed", pending: "Pending" };

  const requestsData = { today: 2847, limit: 10000, percentUsed: 28.47 };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const isAr = lang === 'ar';
  const rowBg = isDark ? "rgba(0,0,0,0.2)" : "#F8F8F8";
  const skeletonBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
  const svgColor = isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.1)";

  return (
    <div className="space-y-6" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Welcome - Decorated Style */}
      <div className="flex items-center gap-2 py-2 flex-wrap">
        <h1 
          className={`text-3xl font-bold tracking-tight ${isAr ? 'text-right' : 'text-left'}`}
          style={{ 
            color: colors.text,
            fontFamily: "'Playfair Display', serif",
            textShadow: "2px 2px 4px rgba(0,0,0,0.3), 0 0 20px rgba(138,180,248,0.2)",
            letterSpacing: "0.02em",
          }}
        >
          {t.welcome}
        </h1>
        <img 
          src="/candle-icon-v2/candle-front/gradient.png" 
          alt="" 
          className="w-10 h-10 object-contain"
        />
        {userName && (
          <h1 
            className={`text-3xl font-bold tracking-tight ${isAr ? 'text-right' : 'text-left'}`}
            style={{ 
              color: colors.text,
              fontFamily: "'Playfair Display', serif",
              textShadow: "2px 2px 4px rgba(0,0,0,0.3), 0 0 20px rgba(138,180,248,0.2)",
              letterSpacing: "0.02em",
            }}
          >
            {userName}
          </h1>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Balance Card - Liquid Glass */}
        <div
          className="relative p-6 rounded-3xl overflow-hidden"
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
          <div className="relative flex items-start justify-between">
            <div className="space-y-2">
              <p className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
                {t.balance}
              </p>
              <p className={`text-4xl font-bold tracking-tight ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.text }}>
                {accountBalance === null
                  ? <span className="inline-block w-24 h-10 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.1)" }} />
                  : `$${accountBalance.toLocaleString()}`
                }
              </p>
            </div>
            
            {/* Wallet Icon */}
            <div className="shrink-0">
              <img 
                src="/wallet-icon/wallet-dynamic/gradient.png" 
                alt="Wallet" 
                className="w-20 h-20 object-contain"
              />
            </div>
          </div>
          
          {/* Mini Chart */}
          <div className="mt-4 h-8 relative">
            <svg width="100%" height="100%" viewBox="0 0 200 32" className="opacity-30">
              <polyline points="10,24 40,18 70,20 100,10 130,14 160,8 190,16" fill="none" stroke={isDark ? "#9AA0A6" : "#c0c0c0"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>

        {/* Requests Card - Liquid Glass */}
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
          data-testid="card-requests"
        >
          <div className="relative flex items-start justify-between">
            <div className="space-y-2">
              <p className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
                {t.requests}
              </p>
              <p className={`text-4xl font-bold tracking-tight ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.text }}>
                {requestsData.today.toLocaleString()}
              </p>
              <p className={`text-xs ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
                {requestsData.percentUsed}% of {requestsData.limit.toLocaleString()}
              </p>
            </div>
            
            {/* Calendar Icon */}
            <div className="shrink-0">
              <img 
                src="/calendar-icon/calender-dynamic/gradient.png" 
                alt="Calendar" 
                className="w-20 h-20 object-contain"
              />
            </div>
          </div>
          
          {/* Progress Bar */}
          <div className="mt-4 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.1)" }}>
            <div 
              className="h-full rounded-full transition-all duration-1000"
              style={{ 
                width: `${requestsData.percentUsed}%`,
                background: "rgba(255,255,255,0.25)",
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

        {loading ? (
          <SkeletonList items={5} />
        ) : transactions.length === 0 ? (
          <p className={`text-sm py-8 text-center`} style={{ color: colors.sub }}>
            {isAr ? 'لا توجد تحويلات بعد' : 'No transactions yet'}
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((transaction) => {
              const user = users[transaction.userId];
              const isPositive = transaction.type === 'deposit' || transaction.type === 'bonus' || transaction.type === 'refund';
              return (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between p-4 rounded-xl transition-all"
                  style={{ background: rowBg, border: `1px solid ${colors.border}` }}
                  data-testid={`transaction-row-${transaction.id}`}
                >
                  <div className={`flex items-center gap-3 flex-1 ${isAr ? 'flex-row-reverse' : ''}`}>
                    {user?.avatar ? (
                      <img
                        src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`}
                        alt={user.username}
                        className="w-8 h-8 rounded-full shrink-0"
                        style={{ border: `1px solid ${colors.border}` }}
                        data-testid={`user-avatar-${transaction.userId}`}
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full shrink-0" style={{ background: skeletonBg, border: `1px solid ${colors.border}` }} />
                    )}
                    <div className={`flex-1 ${isAr ? 'text-right' : 'text-left'}`}>
                      <p className="text-sm font-medium" style={{ color: colors.text }} data-testid={`transaction-desc-${transaction.id}`}>
                        {transaction.description}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: colors.sub }}>
                        <span data-testid={`transaction-time-${transaction.id}`}>{formatTime(transaction.timestamp)}</span>
                        <span className="mx-1">•</span>
                        <span>{transaction.status === 'completed' ? t.completed : t.pending}</span>
                      </p>
                    </div>
                  </div>
                  <p
                    className="text-sm font-medium shrink-0"
                    style={{ color: isPositive ? "#10b981" : "#ef4444" }}
                    data-testid={`transaction-amount-${transaction.id}`}
                  >
                    {isPositive ? '+' : '-'}${transaction.amount.toFixed(2)}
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
