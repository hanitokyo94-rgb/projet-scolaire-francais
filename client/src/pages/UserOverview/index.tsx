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
    <div className="space-y-10" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="space-y-1 pb-8" style={{ borderBottom: `1px solid ${colors.border}` }}>
        <h1 className={`text-2xl font-semibold tracking-tight ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.text }}>
          {t.welcome}{userName ? `, ${userName}` : ''}
        </h1>
        <p className={`text-sm ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
          {isAr ? 'مرحبا بك في لوحة التحكم' : 'Welcome to your dashboard'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          className="p-6 rounded-2xl transition-all space-y-4"
          style={{ background: colors.card, border: `1px solid ${colors.border}` }}
          data-testid="card-balance"
        >
          <p className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
            {t.balance}
          </p>
          <p className={`text-3xl font-semibold tracking-tight ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.text }}>
            {accountBalance === null
              ? <span className="inline-block w-24 h-8 rounded-lg animate-pulse" style={{ background: skeletonBg }} />
              : accountBalance.toLocaleString()}
          </p>
          <div className="h-12">
            <svg width="100%" height="100%" viewBox="0 0 200 48">
              <polyline points="10,30 40,22 70,26 100,14 130,18 160,10 190,20" fill="none" stroke={svgColor} strokeWidth="1.5" />
            </svg>
          </div>
        </div>

        <div
          className="p-6 rounded-2xl transition-all space-y-4"
          style={{ background: colors.card, border: `1px solid ${colors.border}` }}
          data-testid="card-requests"
        >
          <p className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.sub }}>
            {t.requests}
          </p>
          <p className={`text-3xl font-semibold tracking-tight ${isAr ? 'text-right' : 'text-left'}`} style={{ color: colors.text }}>
            {requestsData.today.toLocaleString()}
          </p>
          <div className="h-12">
            <svg width="100%" height="100%" viewBox="0 0 200 48" fill={svgColor}>
              <rect x="15" y="26" width="14" height="16" />
              <rect x="40" y="18" width="14" height="24" />
              <rect x="65" y="10" width="14" height="32" />
              <rect x="90" y="22" width="14" height="20" />
              <rect x="115" y="14" width="14" height="28" />
              <rect x="140" y="20" width="14" height="22" />
              <rect x="165" y="30" width="14" height="12" />
            </svg>
          </div>
        </div>
      </div>

      <div
        className="p-6 rounded-2xl transition-all space-y-4"
        style={{ background: colors.card, border: `1px solid ${colors.border}` }}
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
