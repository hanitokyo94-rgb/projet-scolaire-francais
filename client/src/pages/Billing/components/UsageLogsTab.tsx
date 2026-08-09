import {
  Activity,
  CheckCircle,
  XCircle,
  Zap,
  Clock,
  Download,
} from "lucide-react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useBillingApi } from "../hooks/useBillingApi";
import { getSession } from "@/lib/auth";
import type { UsageEvent } from "../types";
export function UsageLogsTab() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const billingApi = useBillingApi(guildId);
  const { data, isLoading } = billingApi.useUsageLogs(100);
  const events = data?.events || [];
  const handleExport = () => {
    const session = getSession();
    if (session?.token) {
      window.open(
        `/api/billing/${guildId}/export/usage?token=${session.token}`,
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
  if (events.length === 0) {
    return (
      <div className="text-center py-20" style={{ color: colors.sub }}>
        {" "}
        <p>{isAr ? "لا توجد سجلات استخدام" : "No usage logs yet"}</p>{" "}
      </div>
    );
  }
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
            {t("detailed_usage_logs")}{" "}
          </h3>{" "}
          <p className="text-sm mt-1" style={{ color: colors.sub }}>
            {" "}
            {t("every_ai_operation_with")}{" "}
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
      <div className="overflow-x-auto">
        {" "}
        <table className="w-full text-sm">
          {" "}
          <thead>
            {" "}
            <tr
              className="border-b"
              style={{ borderColor: colors.border, color: colors.sub }}
            >
              {" "}
              <th
                className={`pb-2 font-semibold ${isAr ? "text-right" : "text-left"}`}
              >
                {" "}
                {isAr ? "الوقت" : "Time"}{" "}
              </th>{" "}
              <th
                className={`pb-2 font-semibold ${isAr ? "text-right" : "text-left"}`}
              >
                {" "}
                {isAr ? "النوع" : "Type"}{" "}
              </th>{" "}
              <th
                className={`pb-2 font-semibold ${isAr ? "text-right" : "text-left"}`}
              >
                {" "}
                {isAr ? "النموذج" : "Model"}{" "}
              </th>{" "}
              <th
                className={`pb-2 font-semibold ${isAr ? "text-right" : "text-left"}`}
              >
                {" "}
                {isAr ? "التكلفة" : "Cost"}{" "}
              </th>{" "}
              <th
                className={`pb-2 font-semibold ${isAr ? "text-right" : "text-left"}`}
              >
                {" "}
                {isAr ? "الرصيد" : "Balance"}{" "}
              </th>{" "}
              <th
                className={`pb-2 font-semibold ${isAr ? "text-right" : "text-left"}`}
              >
                {" "}
                {isAr ? "المدة" : "Duration"}{" "}
              </th>{" "}
              <th
                className={`pb-2 font-semibold ${isAr ? "text-right" : "text-left"}`}
              >
                {" "}
                {isAr ? "الحالة" : "Status"}{" "}
              </th>{" "}
            </tr>{" "}
          </thead>{" "}
          <tbody>
            {" "}
            {events.map((evt: UsageEvent, i: number) => {
              const cost = evt.costMicroCredits
                ? (evt.costMicroCredits / 1_000_000).toFixed(4)
                : "0.0000";
              const balanceBefore = evt.balanceBefore?.toFixed(2) || "—";
              const balanceAfter = evt.balanceAfter?.toFixed(2) || "—";
              const duration = evt.durationMs
                ? `${(evt.durationMs / 1000).toFixed(1)}s`
                : "—";
              const modelShort =
                evt.model?.split("/").pop()?.slice(0, 20) || "—";
              return (
                <tr
                  key={evt.id || i}
                  className="border-b"
                  style={{ borderColor: colors.border }}
                >
                  {" "}
                  <td className="py-3" style={{ color: colors.sub }}>
                    {" "}
                    {new Date(evt.timestamp).toLocaleString(
                      isAr ? "ar-SA" : "en-US",
                      {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}{" "}
                  </td>{" "}
                  <td className="py-3" style={{ color: colors.text }}>
                    {" "}
                    <div className="flex items-center gap-1.5">
                      {" "}
                      <Activity className="w-3.5 h-3.5" />{" "}
                      <span className="text-xs">{evt.type}</span>{" "}
                    </div>{" "}
                  </td>{" "}
                  <td
                    className="py-3 font-mono text-xs truncate max-w-[150px]"
                    style={{ color: colors.text }}
                    title={evt.model}
                  >
                    {" "}
                    {modelShort}{" "}
                  </td>{" "}
                  <td className="py-3 font-mono" style={{ color: "#ffffff" }}>
                    {" "}
                    ${cost}{" "}
                  </td>{" "}
                  <td
                    className="py-3 font-mono text-xs"
                    style={{ color: colors.sub }}
                  >
                    {" "}
                    {balanceBefore} → {balanceAfter}{" "}
                  </td>{" "}
                  <td className="py-3 text-xs" style={{ color: colors.sub }}>
                    {" "}
                    <div className="flex items-center gap-1">
                      {" "}
                      <Clock className="w-3 h-3" /> {duration}{" "}
                    </div>{" "}
                  </td>{" "}
                  <td className="py-3">
                    {" "}
                    {evt.success ? (
                      <CheckCircle
                        className="w-4 h-4"
                        style={{ color: "#22c55e" }}
                      />
                    ) : (
                      <XCircle
                        className="w-4 h-4"
                        style={{ color: "#D0524A" }}
                      />
                    )}{" "}
                  </td>{" "}
                </tr>
              );
            })}{" "}
          </tbody>{" "}
        </table>{" "}
      </div>{" "}
    </div>
  );
}
