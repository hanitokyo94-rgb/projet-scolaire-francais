import {
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Download,
} from "lucide-react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useBillingApi } from "../hooks/useBillingApi";
import { getSession } from "@/lib/auth";
import type { Transaction } from "../types";
export function CreditHistoryTab() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const billingApi = useBillingApi(guildId);
  const { data, isLoading } = billingApi.useCreditHistory(100);
  const transactions = data?.transactions || [];
  const handleExport = () => {
    const session = getSession();
    if (session?.token) {
      window.open(
        `/api/billing/${guildId}/export/transactions?token=${session.token}`,
        "_blank",
      );
    }
  };
  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="ap-spinner" />{" "}
      </div>
    );
  }
  if (transactions.length === 0) {
    return (
      <div className="text-center py-20" style={{ color: colors.sub }}>
        {" "}
        <p>{isAr ? "لا توجد حركات رصيد" : "No credit movements yet"}</p>{" "}
      </div>
    );
  }
  const typeLabels: Record<string, { ar: string; en: string }> = {
    credit: { ar: "إضافة", en: "Credit" },
    debit: { ar: "خصم", en: "Debit" },
    refund: { ar: "استرداد", en: "Refund" },
    redeem: { ar: "استبدال كود", en: "Code Redeem" },
    subscription: { ar: "اشتراك", en: "Subscription" },
    topup: { ar: "شحن", en: "Top-Up" },
  };
  const getTypeIcon = (type: string) => {
    if (type === "debit" || type === "refund") return ArrowDownRight;
    if (
      type === "subscription" ||
      type === "topup" ||
      type === "credit" ||
      type === "redeem"
    )
      return ArrowUpRight;
    return RefreshCw;
  };
  return (
    <div className="space-y-4">
      {" "}
      <div
        className={`flex items-center justify-between gap-4 ${isAr ? "flex-row-reverse" : ""}`}
      >
        {" "}
        <div className={isAr ? "text-right" : "text-left"}>
          {" "}
          <h3 className="text-lg font-bold" style={{ color: colors.text }}>
            {" "}
            {t("credit_movement_history")}{" "}
          </h3>{" "}
          <p className="text-sm mt-1" style={{ color: colors.sub }}>
            {" "}
            {t("all_additions_and_deductions")}{" "}
          </p>{" "}
        </div>{" "}
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          style={{
            background: colors.card,
            color: colors.text,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <Download className="w-4 h-4" /> {t("export_csv")}{" "}
        </button>{" "}
      </div>{" "}
      <div className="space-y-2">
        {" "}
        {transactions.map((txn: Transaction) => {
          const TypeIcon = getTypeIcon(txn.type);
          const isNegative = txn.type === "debit" || txn.type === "refund";
          const amount = Math.abs(Number(txn.amount));
          const label = typeLabels[txn.type] || { ar: txn.type, en: txn.type };
          return (
            <div
              key={txn.id}
              className={`p-4 rounded-xl flex items-center justify-between gap-4 ${isAr ? "flex-row-reverse" : ""}`}
              style={{
                background: colors.card,
                border: `1px solid ${colors.border}`,
              }}
            >
              {" "}
              <div
                className={`flex items-center gap-3 min-w-0 flex-1 ${isAr ? "flex-row-reverse" : ""}`}
              >
                {" "}
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    background: isNegative
                      ? "rgba(208,82,74,0.12)"
                      : "rgba(34,197,94,0.12)",
                  }}
                >
                  {" "}
                  <TypeIcon
                    className="w-5 h-5"
                    style={{ color: isNegative ? "#D0524A" : "#22c55e" }}
                  />{" "}
                </div>{" "}
                <div
                  className={`min-w-0 flex-1 ${isAr ? "text-right" : "text-left"}`}
                >
                  {" "}
                  <p
                    className="text-sm font-semibold truncate"
                    style={{ color: colors.text }}
                  >
                    {" "}
                    {txn.description || (isAr ? label.ar : label.en)}{" "}
                  </p>{" "}
                  <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                    {" "}
                    {new Date(txn.createdAt).toLocaleString(
                      isAr ? "ar-SA" : "en-US",
                      {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}{" "}
                  </p>{" "}
                </div>{" "}
              </div>{" "}
              <div className={`shrink-0 ${isAr ? "text-left" : "text-right"}`}>
                {" "}
                <p
                  className="text-lg font-bold font-mono"
                  style={{ color: isNegative ? "#D0524A" : "#22c55e" }}
                >
                  {" "}
                  {isNegative ? "-" : "+"}${amount.toFixed(2)}{" "}
                </p>{" "}
                <p className="text-xs font-mono" style={{ color: colors.sub }}>
                  {" "}
                  ${Number(txn.balanceAfter).toFixed(2)}{" "}
                </p>{" "}
              </div>{" "}
            </div>
          );
        })}{" "}
      </div>{" "}
    </div>
  );
}
