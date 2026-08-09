import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { BarChart3, TrendingUp, Cpu, Zap } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { authHeaders } from "@/lib/auth";
interface AnalyticsData {
  period: { days: number; from: string; to: string };
  byType: Record<string, { count: number; cost: number }>;
  byProvider: Record<string, { count: number; cost: number }>;
  byModel: Record<string, { count: number; cost: number }>;
}
export function AnalyticsTab() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);
  useEffect(() => {
    if (!guildId) return;
    fetchAnalytics();
  }, [guildId, days]);
  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `/api/billing/${guildId}/analytics?days=${days}`,
        { headers: authHeaders() },
      );
      if (!res.ok) throw new Error("Failed to fetch analytics");
      const data = await res.json();
      setAnalytics(data);
    } catch (err) {
      console.error("Analytics fetch error:", err);
    } finally {
      setLoading(false);
    }
  };
  if (loading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="w-8 h-8 border-4 border-t-[#ffffff] border-gray-200 rounded-full animate-spin" />{" "}
      </div>
    );
  }
  if (!analytics) {
    return (
      <div className="text-center py-20" style={{ color: colors.sub }}>
        {" "}
        {t("failed_to_load_analytics")}{" "}
      </div>
    );
  }
  const typeColors: Record<string, string> = {
    ai_call: "#ffffff",
    image_gen: "#F59E0B",
    action: "#10B981",
    voice: "#3B82F6",
  };
  const providerColors: Record<string, string> = {
    OpenAI: "#10B981",
    Anthropic: "#ffffff",
    Google: "#3B82F6",
    Flux: "#F59E0B",
    Meta: "#8B5CF6",
  };
  return (
    <div className="space-y-6">
      {" "}
      {/* Header */}{" "}
      <div className="flex items-center justify-between flex-wrap gap-4">
        {" "}
        <div>
          {" "}
          <h2 className="text-xl font-bold" style={{ color: colors.text }}>
            {" "}
            {t("usage_analytics")}{" "}
          </h2>{" "}
          <p className="text-sm mt-1" style={{ color: colors.sub }}>
            {" "}
            {t("ai_usage_aggregated_by")}{" "}
          </p>{" "}
        </div>{" "}
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-4 py-2 rounded-lg text-sm"
          style={{
            background: colors.card,
            color: colors.text,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <option value={7}>{t("last_7_days")}</option>{" "}
          <option value={30}>{t("last_30_days")}</option>{" "}
          <option value={90}>{t("last_90_days")}</option>{" "}
        </select>{" "}
      </div>{" "}
      {/* Usage by Type */}{" "}
      <div
        className="p-6 rounded-xl"
        style={{
          background: colors.card,
          border: `1px solid ${colors.border}`,
        }}
      >
        {" "}
        <div className="flex items-center gap-3 mb-4">
          {" "}
          <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
            {" "}
            <BarChart3 className="w-5 h-5 text-purple-400" />{" "}
          </div>{" "}
          <div>
            {" "}
            <h3 className="font-bold" style={{ color: colors.text }}>
              {" "}
              {t("usage_by_type")}{" "}
            </h3>{" "}
            <p className="text-xs" style={{ color: colors.sub }}>
              {" "}
              {t("operations_distribution_and_cost")}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-3">
          {" "}
          {Object.entries(analytics.byType).map(([type, data]) => {
            const totalOps = Object.values(analytics.byType).reduce(
              (sum, d) => sum + d.count,
              0,
            );
            const percentage = totalOps > 0 ? (data.count / totalOps) * 100 : 0;
            return (
              <div key={type} className="space-y-1">
                {" "}
                <div className="flex items-center justify-between text-sm">
                  {" "}
                  <span style={{ color: colors.text }} className="capitalize">
                    {" "}
                    {type.replace("_", " ")}{" "}
                  </span>{" "}
                  <div className="flex items-center gap-3">
                    {" "}
                    <span style={{ color: colors.sub }}>
                      {data.count} ops
                    </span>{" "}
                    <span
                      style={{ color: colors.text }}
                      className="font-semibold"
                    >
                      {" "}
                      ${data.cost.toFixed(4)}{" "}
                    </span>{" "}
                  </div>{" "}
                </div>{" "}
                <div className="h-2 rounded-full bg-gray-200/10 overflow-hidden">
                  {" "}
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${percentage}%`,
                      background: typeColors[type] || "#6B7280",
                    }}
                  />{" "}
                </div>{" "}
              </div>
            );
          })}{" "}
        </div>{" "}
      </div>{" "}
      {/* Usage by Provider */}{" "}
      <div
        className="p-6 rounded-xl"
        style={{
          background: colors.card,
          border: `1px solid ${colors.border}`,
        }}
      >
        {" "}
        <div className="flex items-center gap-3 mb-4">
          {" "}
          <div className="w-10 h-10 rounded-lg bg-gray-500/10 flex items-center justify-center">
            {" "}
            <Cpu className="w-5 h-5 text-gray-400" />{" "}
          </div>{" "}
          <div>
            {" "}
            <h3 className="font-bold" style={{ color: colors.text }}>
              {" "}
              {t("usage_by_provider")}{" "}
            </h3>{" "}
            <p className="text-xs" style={{ color: colors.sub }}>
              {" "}
              {t("ai_model_usage_from")}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-3">
          {" "}
          {Object.entries(analytics.byProvider)
            .sort((a, b) => b[1].count - a[1].count)
            .map(([provider, data]) => {
              const totalOps = Object.values(analytics.byProvider).reduce(
                (sum, d) => sum + d.count,
                0,
              );
              const percentage =
                totalOps > 0 ? (data.count / totalOps) * 100 : 0;
              return (
                <div key={provider} className="space-y-1">
                  {" "}
                  <div className="flex items-center justify-between text-sm">
                    {" "}
                    <span
                      style={{ color: colors.text }}
                      className="font-medium"
                    >
                      {" "}
                      {provider}{" "}
                    </span>{" "}
                    <div className="flex items-center gap-3">
                      {" "}
                      <span style={{ color: colors.sub }}>
                        {data.count} calls
                      </span>{" "}
                      <span
                        style={{ color: colors.text }}
                        className="font-semibold"
                      >
                        {" "}
                        ${data.cost.toFixed(4)}{" "}
                      </span>{" "}
                    </div>{" "}
                  </div>{" "}
                  <div className="h-2 rounded-full bg-gray-200/10 overflow-hidden">
                    {" "}
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${percentage}%`,
                        background: providerColors[provider] || "#6B7280",
                      }}
                    />{" "}
                  </div>{" "}
                </div>
              );
            })}{" "}
        </div>{" "}
      </div>{" "}
      {/* Top Models */}{" "}
      <div
        className="p-6 rounded-xl"
        style={{
          background: colors.card,
          border: `1px solid ${colors.border}`,
        }}
      >
        {" "}
        <div className="flex items-center gap-3 mb-4">
          {" "}
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            {" "}
            <Zap className="w-5 h-5 text-emerald-400" />{" "}
          </div>{" "}
          <div>
            {" "}
            <h3 className="font-bold" style={{ color: colors.text }}>
              {" "}
              {t("top_models")}{" "}
            </h3>{" "}
            <p className="text-xs" style={{ color: colors.sub }}>
              {" "}
              {t("most_called_models")}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-2">
          {" "}
          {Object.entries(analytics.byModel).map(([model, data], idx) => (
            <div
              key={model}
              className="flex items-center justify-between p-3 rounded-lg"
              style={{ background: colors.bg }}
            >
              {" "}
              <div className="flex items-center gap-3">
                {" "}
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ background: colors.card, color: colors.text }}
                >
                  {" "}
                  {idx + 1}{" "}
                </div>{" "}
                <div>
                  {" "}
                  <p
                    className="text-sm font-medium"
                    style={{ color: colors.text }}
                  >
                    {" "}
                    {model}{" "}
                  </p>{" "}
                  <p className="text-xs" style={{ color: colors.sub }}>
                    {" "}
                    {data.count} {t("calls")}{" "}
                  </p>{" "}
                </div>{" "}
              </div>{" "}
              <div className="text-right">
                {" "}
                <p className="text-sm font-bold" style={{ color: colors.text }}>
                  {" "}
                  ${data.cost.toFixed(4)}{" "}
                </p>{" "}
              </div>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      {/* Summary Stats */}{" "}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {" "}
        <div
          className="p-4 rounded-xl"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="flex items-center gap-2 mb-2">
            {" "}
            <TrendingUp className="w-4 h-4 text-purple-400" />{" "}
            <span className="text-xs font-medium" style={{ color: colors.sub }}>
              {" "}
              {t("total_operations")}{" "}
            </span>{" "}
          </div>{" "}
          <p className="text-2xl font-bold" style={{ color: colors.text }}>
            {" "}
            {Object.values(analytics.byType).reduce(
              (sum, d) => sum + d.count,
              0,
            )}{" "}
          </p>{" "}
        </div>{" "}
        <div
          className="p-4 rounded-xl"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="flex items-center gap-2 mb-2">
            {" "}
            <Zap className="w-4 h-4 text-emerald-400" />{" "}
            <span className="text-xs font-medium" style={{ color: colors.sub }}>
              {" "}
              {t("total_cost")}{" "}
            </span>{" "}
          </div>{" "}
          <p className="text-2xl font-bold" style={{ color: colors.text }}>
            {" "}
            $
            {Object.values(analytics.byType)
              .reduce((sum, d) => sum + d.cost, 0)
              .toFixed(4)}{" "}
          </p>{" "}
        </div>{" "}
        <div
          className="p-4 rounded-xl"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="flex items-center gap-2 mb-2">
            {" "}
            <BarChart3 className="w-4 h-4 text-gray-400" />{" "}
            <span className="text-xs font-medium" style={{ color: colors.sub }}>
              {" "}
              {t("avg_costop")}{" "}
            </span>{" "}
          </div>{" "}
          <p className="text-2xl font-bold" style={{ color: colors.text }}>
            {" "}
            ${" "}
            {(
              Object.values(analytics.byType).reduce(
                (sum, d) => sum + d.cost,
                0,
              ) /
              Math.max(
                Object.values(analytics.byType).reduce(
                  (sum, d) => sum + d.count,
                  0,
                ),
                1,
              )
            ).toFixed(6)}{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
