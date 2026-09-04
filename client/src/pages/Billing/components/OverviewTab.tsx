import { useState, useEffect } from "react";
import {
  CreditCard,
  Calendar,
  Crown,
  Infinity as InfinityIcon,
  Zap,
  TrendingUp,
  ArrowRightLeft,
  Trash2,
} from "lucide-react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useBillingApi } from "../hooks/useBillingApi";
import { api } from "@/lib/api";
import { formatDate, daysLeft } from "../../subscriptions/constants";
import { usePlans } from "@/hooks/usePlans";
import { BRAND_ORANGE } from "@/lib/brand";
import { SectionCard } from "@/components/ui/section-card";
import { DataTransferModal } from "./DataTransferModal";
import { DataDeletionModal } from "./DataDeletionModal";

const ORANGE = BRAND_ORANGE;

interface Subscription {
  id: string;
  plan: string;
  planCode?: string;
  price?: string;
  status: string;
  activatedAt?: string;
  expiresAt?: string;
  isTrial?: boolean;
  cancelAtPeriodEnd?: boolean;
}

export function OverviewTab() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const billingApi = useBillingApi(guildId);
  const { data: plansData } = usePlans();
  const [sub, setSub] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const { data: balance } = billingApi.useBalance();
  const { data: activityData } = billingApi.useActivity(5);

  const plans = plansData?.plans ?? [];

  useEffect(() => {
    if (!guildId) return;
    api
      .get(`/subscriptions/${guildId}`)
      .then((res) => setSub(res.data.subscription || null))
      .catch(() => setSub(null))
      .finally(() => setLoading(false));
  }, [guildId]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  const planCode = (sub?.planCode || sub?.plan || "").toLowerCase();
  const planMeta = plans.find((p) => p.code.toLowerCase() === planCode);
  const isMax = planCode.includes("max");
  const isYearly = sub?.plan === "yearly";
  const planName = sub ? (isMax ? "MAX" : planMeta?.name || "PRO") : "FREE";
  const price = planMeta ? (isYearly ? planMeta.yearlyPrice : planMeta.monthlyPrice) : 0;
  const cancelAtPeriodEnd = Boolean(sub?.cancelAtPeriodEnd);
  const isMaxGradient = "linear-gradient(135deg, #7c3aed, #4f46e5)";
  const recentActivity = activityData?.activity?.slice(0, 5) || [];

  return (
    <div className="space-y-6">
      {/* Overview Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: t("current_balance"),
            value: `$${balance?.balance?.toFixed(2) || "0.00"}`,
            icon: "💰",
          },
          {
            label: t("plan"),
            value: planName,
            icon: planName === "MAX" ? "∞" : planName === "PRO" ? "👑" : "🆓",
          },
          {
            label: t("status"),
            value: sub
              ? cancelAtPeriodEnd
                ? isAr
                  ? "ينتهي"
                  : "Ending"
                : isAr
                ? "نشط"
                : "Active"
              : isAr
              ? "مجاني"
              : "Free",
            icon: "📊",
          },
          {
            label: t("days_left"),
            value: sub?.expiresAt ? `${daysLeft(sub.expiresAt)}` : "—",
            icon: "📅",
          },
        ].map((stat, i) => (
          <SectionCard key={i} className="!p-4 !rounded-xl">
            <p className="text-xs mb-1" style={{ color: colors.sub }}>
              {stat.label}
            </p>
            <p className="text-2xl font-bold" style={{ color: colors.text }}>
              {stat.value}
            </p>
          </SectionCard>
        ))}
      </div>

      {/* Balance Card */}
      <SectionCard className="!p-6 relative overflow-hidden">
        <div
          className="absolute -top-16 opacity-[0.15] w-64 h-64 rounded-full blur-3xl pointer-events-none"
          style={{ background: ORANGE, [isAr ? "left" : "right"]: -40 }}
        />
        <div
          className={`relative flex items-center justify-between gap-4 ${
            isAr ? "flex-row-reverse" : ""
          }`}
        >
          <div className={isAr ? "text-right" : "text-left"}>
            <p className="text-sm font-medium" style={{ color: colors.sub }}>
              {t("ai_credit_balance")}
            </p>
            <div
              className={`flex items-baseline gap-2 mt-1 ${
                isAr ? "flex-row-reverse" : ""
              }`}
            >
              <span className="text-4xl font-bold" style={{ color: colors.text }}>
                ${balance?.balance?.toFixed(2) || "0.00"}
              </span>
              <span className="text-sm" style={{ color: colors.sub }}>
                {balance?.currency || "USD"}
              </span>
            </div>
          </div>
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: `${ORANGE}15` }}
          >
            <Zap className="w-8 h-8" style={{ color: ORANGE }} />
          </div>
        </div>
        <p className="text-xs mt-4" style={{ color: colors.sub }}>
          {t("credits_are_deducted_when")}
        </p>
      </SectionCard>

      {/* Current Plan Card */}
      <SectionCard className="relative !p-6 overflow-hidden">
        <div
          className="absolute -top-16 opacity-[0.12] w-56 h-56 rounded-full blur-3xl pointer-events-none"
          style={{
            background: planName === "MAX" ? "#7c3aed" : ORANGE,
            [isAr ? "left" : "right"]: -20,
          }}
        />
        <div
          className={`relative flex items-start justify-between gap-4 ${
            isAr ? "flex-row-reverse" : ""
          }`}
        >
          <div className={isAr ? "text-right" : "text-left"}>
            <div
              className={`flex items-center gap-2.5 ${
                isAr ? "flex-row-reverse" : ""
              }`}
            >
              <span
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                style={{
                  background:
                    planName === "MAX"
                      ? isMaxGradient
                      : planName === "PRO"
                      ? ORANGE
                      : colors.sub,
                }}
              >
                {planName === "MAX" ? (
                  <InfinityIcon className="w-3.5 h-3.5" />
                ) : planName === "PRO" ? (
                  <Crown className="w-3.5 h-3.5" />
                ) : null}
                {planName}
              </span>
              {sub && (
                <span
                  className="text-xs px-2.5 py-0.5 rounded-full font-medium"
                  style={{
                    background: colors.bg,
                    color: colors.sub,
                    border: `1px solid ${colors.border}`,
                  }}
                >
                  {isYearly
                    ? isAr
                      ? "سنوي"
                      : "Yearly"
                    : isAr
                    ? "شهري"
                    : "Monthly"}
                </span>
              )}
              {sub && (
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide"
                  style={{
                    background: cancelAtPeriodEnd
                      ? "rgba(208,82,74,0.12)"
                      : "rgba(34,197,94,0.12)",
                    color: cancelAtPeriodEnd ? "#D0524A" : "#22c55e",
                  }}
                >
                  {cancelAtPeriodEnd
                    ? isAr
                      ? "ينتهي قريباً"
                      : "Ending"
                    : isAr
                    ? "نشط"
                    : "Active"}
                </span>
              )}
            </div>

            {sub ? (
              <p
                className="text-sm mt-3 flex items-baseline gap-1"
                style={{ color: colors.sub }}
              >
                {price > 0 && (
                  <span
                    className="text-2xl font-bold"
                    style={{ color: colors.text }}
                  >
                    ${price}
                  </span>
                )}
                {price > 0 && (
                  <span>
                    / {isYearly ? (isAr ? "سنة" : "yr") : isAr ? "شهر" : "mo"}
                  </span>
                )}
                {sub.isTrial && (
                  <span
                    className="text-base font-semibold"
                    style={{ color: colors.text }}
                  >
                    {isAr ? "تجربة مجانية" : "Free trial"}
                  </span>
                )}
              </p>
            ) : (
              <p className="text-sm mt-3" style={{ color: colors.sub }}>
                {isAr
                  ? "أنت على الخطة المجانية — اشحن رصيدك من تبويب Top-Up."
                  : "You're on the free plan — top up your credits from the Top-Up tab."}
              </p>
            )}
          </div>

          {sub?.expiresAt && (
            <div className={`shrink-0 ${isAr ? "text-left" : "text-right"}`}>
              <p
                className="text-4xl font-bold leading-none"
                style={{ color: ORANGE }}
              >
                {daysLeft(sub.expiresAt)}
              </p>
              <p className="text-xs mt-1" style={{ color: colors.sub }}>
                {isAr ? "يوم متبقٍ" : "days left"}
              </p>
            </div>
          )}
        </div>

        {/* Progress bar */}
        {sub?.expiresAt && sub.activatedAt && (
          <div className="relative mt-5">
            {(() => {
              const start = new Date(sub.activatedAt).getTime();
              const end = new Date(sub.expiresAt).getTime();
              const pct = Math.min(
                100,
                Math.max(0, ((Date.now() - start) / (end - start)) * 100)
              );
              return (
                <div
                  className="h-1.5 w-full rounded-full overflow-hidden"
                  style={{ background: colors.bg }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      background: planName === "MAX" ? isMaxGradient : ORANGE,
                    }}
                  />
                </div>
              );
            })()}
          </div>
        )}

        {sub?.expiresAt && (
          <p
            className={`relative text-xs mt-4 flex items-center gap-1.5 ${
              isAr ? "flex-row-reverse" : ""
            }`}
            style={{ color: colors.sub }}
          >
            <Calendar className="w-3.5 h-3.5" />
            {cancelAtPeriodEnd
              ? isAr
                ? `ينتهي في ${formatDate(sub.expiresAt, isAr)}`
                : `Ends on ${formatDate(sub.expiresAt, isAr)}`
              : isAr
              ? `يتجدد في ${formatDate(sub.expiresAt, isAr)}`
              : `Renews on ${formatDate(sub.expiresAt, isAr)}`}
          </p>
        )}
      </SectionCard>

      {/* Server Data Transfer Section Card */}
      <SectionCard className="!p-6 relative overflow-hidden">
        <div
          className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            isAr ? "sm:flex-row-reverse" : ""
          }`}
        >
          <div className={`flex items-center gap-3.5 ${isAr ? "flex-row-reverse" : ""}`}>
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: `${BRAND_ORANGE}15` }}
            >
              <ArrowRightLeft className="w-6 h-6" style={{ color: BRAND_ORANGE }} />
            </div>
            <div className={isAr ? "text-right" : "text-left"}>
              <h4 className="text-sm font-bold" style={{ color: colors.text }}>
                {isAr ? "نقل بيانات السيرفر (Data Transfer)" : "Server Data Transfer"}
              </h4>
              <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                {isAr
                  ? "نقل الرصيد والاشتراك وإعدادات البوت بالكامل إلى سيرفر ديسكورد آخر (مرة كل 14 يومًا)."
                  : "Move AI balance, subscription, and configuration to another Discord server (once every 14 days)."}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsTransferModalOpen(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 flex items-center gap-2 shrink-0 shadow-sm"
            style={{ background: BRAND_ORANGE }}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>{isAr ? "نقل البيانات" : "Transfer Data"}</span>
          </button>
        </div>
      </SectionCard>

      {/* Danger Zone: Permanent Data Deletion */}
      <SectionCard className="!p-6 relative overflow-hidden border border-rose-500/20 bg-rose-500/[0.02]">
        <div
          className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            isAr ? "sm:flex-row-reverse" : ""
          }`}
        >
          <div className={`flex items-center gap-3.5 ${isAr ? "flex-row-reverse" : ""}`}>
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center shrink-0">
              <Trash2 className="w-6 h-6 text-rose-500" />
            </div>
            <div className={isAr ? "text-right" : "text-left"}>
              <h4 className="text-sm font-bold text-rose-400">
                {isAr ? "حذف بيانات السيرفر نهائيًا (Data Deletion)" : "Permanent Server Data Deletion"}
              </h4>
              <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                {isAr
                  ? "مسح كافة السجلات والرصيد والاشتراكات ومحادثات الـ AI نهائيًا وفق معايير GDPR."
                  : "Permanently purge all records, balances, subscriptions, and AI memory per GDPR guidelines."}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-rose-300 border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 transition-all flex items-center gap-2 shrink-0 shadow-sm"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>{isAr ? "حذف البيانات" : "Delete Data"}</span>
          </button>
        </div>
      </SectionCard>

      {/* Recent Activity */}
      {recentActivity.length > 0 && (
        <SectionCard className="!p-6">
          <div
            className={`flex items-center gap-2 mb-4 ${
              isAr ? "flex-row-reverse" : ""
            }`}
          >
            <TrendingUp className="w-4 h-4" style={{ color: colors.sub }} />
            <h3 className="text-sm font-bold" style={{ color: colors.text }}>
              {t("recent_activity")}
            </h3>
          </div>
          <div className="space-y-2">
            {recentActivity.map((txn: any, i: number) => (
              <div
                key={i}
                className={`flex items-center justify-between text-xs p-2.5 rounded-lg ${
                  isAr ? "flex-row-reverse" : ""
                }`}
                style={{ background: colors.bg }}
              >
                <span style={{ color: colors.text }}>
                  {txn.description || txn.type}
                </span>
                <span
                  className="font-mono"
                  style={{
                    color:
                      txn.type === "debit" || txn.type === "refund"
                        ? "#D0524A"
                        : "#22c55e",
                  }}
                >
                  {txn.type === "debit" || txn.type === "refund" ? "-" : "+"}
                  ${Math.abs(Number(txn.amount))}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Data Transfer Modal */}
      {guildId && (
        <DataTransferModal
          isOpen={isTransferModalOpen}
          onClose={() => setIsTransferModalOpen(false)}
          guildId={guildId}
          currentBalance={balance?.balance || 0}
          currentPlan={planName}
        />
      )}

      {/* Data Deletion Modal */}
      {guildId && (
        <DataDeletionModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          guildId={guildId}
        />
      )}
    </div>
  );
}
