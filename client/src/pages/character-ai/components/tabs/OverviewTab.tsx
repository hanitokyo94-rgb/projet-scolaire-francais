import { useState } from "react";
import { motion } from "framer-motion";
import { BarChart2, Camera, MessageSquare, Zap } from "@/components/ui/glass-icons";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { ORANGE } from "../../constants";
interface OverviewTabProps {
  isAr: boolean;
  colors: any;
  usage: any;
  stats: any;
  cardStyle: any;
}
export default function OverviewTab({
  isAr,
  colors,
  usage,
  stats,
  cardStyle,
}: OverviewTabProps) {
  const [chartRange, setChartRange] = useState<"week" | "month" | "year">(
    "week",
  );
  const chartData = stats ? stats[chartRange] || [] : [];
  const modelEntries = stats?.models
    ? (Object.entries(stats.models) as [string, any][])
    : [];
  const fmtLabel = (d: string) => {
    if (chartRange === "year") return d.slice(0, 7);
    return d.slice(5);
  };
  return (
    <motion.div
      key="overview"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.15 }}
      className="space-y-4"
    >
      {" "}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {" "}
        {[
          {
            icon: MessageSquare,
            label: isAr ? "طلبات الشات" : "Chat Requests",
            value: (usage.requests || 0).toLocaleString(),
            color: ORANGE,
          },
          {
            icon: Zap,
            label: isAr ? "إجمالي التوكنات" : "Total Tokens",
            value: (usage.tokens || 0).toLocaleString(),
            color: "#6C5CE7",
          },
          {
            icon: Camera,
            label: isAr ? "طلبات الصور" : "Image Requests",
            value: (usage.imageRequests || 0).toLocaleString(),
            color: "#00B894",
          },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="p-4 rounded-2xl" style={cardStyle}>
            {" "}
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center mb-2"
              style={{ background: color + "18" }}
            >
              {" "}
              <Icon className="w-3.5 h-3.5" style={{ color }} />{" "}
            </div>{" "}
            <p className="text-xs mb-0.5" style={{ color: colors.sub }}>
              {label}
            </p>{" "}
            <p className="text-xl font-bold" style={{ color: colors.text }}>
              {value}
            </p>{" "}
          </div>
        ))}{" "}
      </div>{" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <div className="flex items-center gap-2">
            {" "}
            <MessageSquare className="w-4 h-4" style={{ color: ORANGE }} />{" "}
            <h3 className="font-medium text-sm" style={{ color: colors.text }}>
              {isAr ? "رسائل الشات" : "Chat Activity"}
            </h3>{" "}
          </div>{" "}
          <div className="flex gap-1">
            {" "}
            {(["week", "month", "year"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setChartRange(r)}
                className="px-2 py-1 rounded-lg text-xs font-medium transition-all"
                style={{
                  background: chartRange === r ? ORANGE : "transparent",
                  color: chartRange === r ? "white" : colors.sub,
                }}
              >
                {" "}
                {r === "week"
                  ? isAr
                    ? "أسبوع"
                    : "7d"
                  : r === "month"
                    ? isAr
                      ? "شهر"
                      : "30d"
                    : isAr
                      ? "سنة"
                      : "12m"}{" "}
              </button>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <ResponsiveContainer width="100%" height={160}>
          {" "}
          <BarChart
            data={chartData.map((d: any) => ({
              ...d,
              label: fmtLabel(d.date),
            }))}
            barSize={12}
          >
            {" "}
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={colors.border}
              vertical={false}
            />{" "}
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
            />{" "}
            <YAxis
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
              width={28}
            />{" "}
            <Tooltip
              contentStyle={{
                background: colors.card,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                fontSize: 12,
                color: colors.text,
              }}
            />{" "}
            <Bar
              dataKey="chatReqs"
              name={isAr ? "طلبات" : "Requests"}
              fill={ORANGE}
              radius={[4, 4, 0, 0]}
            />{" "}
          </BarChart>{" "}
        </ResponsiveContainer>{" "}
      </div>{" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <div className="flex items-center gap-2">
          {" "}
          <Zap className="w-4 h-4" style={{ color: "#6C5CE7" }} />{" "}
          <h3 className="font-medium text-sm" style={{ color: colors.text }}>
            {isAr ? "التوكنات المستهلكة" : "Token Usage"}
          </h3>{" "}
        </div>{" "}
        <ResponsiveContainer width="100%" height={140}>
          {" "}
          <BarChart
            data={chartData.map((d: any) => ({
              ...d,
              label: fmtLabel(d.date),
            }))}
            barSize={12}
          >
            {" "}
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={colors.border}
              vertical={false}
            />{" "}
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
            />{" "}
            <YAxis
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
              width={36}
            />{" "}
            <Tooltip
              contentStyle={{
                background: colors.card,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                fontSize: 12,
                color: colors.text,
              }}
            />{" "}
            <Bar
              dataKey="chatTokens"
              name={isAr ? "توكنات" : "Tokens"}
              fill="#6C5CE7"
              radius={[4, 4, 0, 0]}
            />{" "}
          </BarChart>{" "}
        </ResponsiveContainer>{" "}
      </div>{" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <div className="flex items-center gap-2">
          {" "}
          <Camera className="w-4 h-4" style={{ color: "#00B894" }} />{" "}
          <h3 className="font-medium text-sm" style={{ color: colors.text }}>
            {isAr ? "توليد الصور" : "Image Generation"}
          </h3>{" "}
        </div>{" "}
        <ResponsiveContainer width="100%" height={140}>
          {" "}
          <BarChart
            data={chartData.map((d: any) => ({
              ...d,
              label: fmtLabel(d.date),
            }))}
            barSize={12}
          >
            {" "}
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={colors.border}
              vertical={false}
            />{" "}
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
            />{" "}
            <YAxis
              tick={{ fontSize: 10, fill: colors.sub }}
              axisLine={false}
              tickLine={false}
              width={28}
            />{" "}
            <Tooltip
              contentStyle={{
                background: colors.card,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                fontSize: 12,
                color: colors.text,
              }}
            />{" "}
            <Bar
              dataKey="imageReqs"
              name={isAr ? "صور" : "Images"}
              fill="#00B894"
              radius={[4, 4, 0, 0]}
            />{" "}
          </BarChart>{" "}
        </ResponsiveContainer>{" "}
      </div>{" "}
      {modelEntries.length > 0 && (
        <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
          {" "}
          <div className="flex items-center gap-2">
            {" "}
            <BarChart2 className="w-4 h-4" style={{ color: ORANGE }} />{" "}
            <h3 className="font-medium text-sm" style={{ color: colors.text }}>
              {isAr ? "الاستخدام حسب الموديل" : "Usage by Model"}
            </h3>{" "}
          </div>{" "}
          <div className="space-y-2">
            {" "}
            {modelEntries.map(([model, data]) => {
              const totalReqs =
                (data.requests || 0) + (data.imageRequests || 0);
              const maxReqs = Math.max(
                ...modelEntries.map(
                  ([, d]: any) => (d.requests || 0) + (d.imageRequests || 0),
                ),
                1,
              );
              const shortName = model.split("/").pop() || model;
              const provider = model.split("/")[0] || "";
              return (
                <div key={model} className="space-y-1.5">
                  {" "}
                  <div className="flex items-center justify-between">
                    {" "}
                    <div className="min-w-0">
                      {" "}
                      <span
                        className="text-xs font-medium truncate block"
                        style={{ color: colors.text }}
                      >
                        {shortName}
                      </span>{" "}
                      <span className="text-xs" style={{ color: colors.sub }}>
                        {provider}
                      </span>{" "}
                    </div>{" "}
                    <div
                      className={`${isAr ? "text-left mr-3" : "text-right ml-3"} flex-shrink-0`}
                    >
                      {" "}
                      <span
                        className="text-xs font-semibold"
                        style={{ color: ORANGE }}
                      >
                        {totalReqs} {isAr ? "طلب" : "reqs"}
                      </span>{" "}
                      {(data.tokens || 0) > 0 && (
                        <span
                          className="text-xs block"
                          style={{ color: colors.sub }}
                        >
                          {(data.tokens || 0).toLocaleString()}{" "}
                          {isAr ? "توكن" : "tok"}
                        </span>
                      )}{" "}
                      {(data.imageRequests || 0) > 0 && (
                        <span
                          className="text-xs block"
                          style={{ color: "#00B894" }}
                        >
                          {data.imageRequests} {isAr ? "صورة" : "img"}
                        </span>
                      )}{" "}
                    </div>{" "}
                  </div>{" "}
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ background: colors.border }}
                  >
                    {" "}
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(totalReqs / maxReqs) * 100}%`,
                        background: ORANGE,
                      }}
                    />{" "}
                  </div>{" "}
                </div>
              );
            })}{" "}
          </div>{" "}
        </div>
      )}{" "}
      {modelEntries.length === 0 && (
        <div className="py-8 text-center" style={{ color: colors.sub }}>
          {" "}
          <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-30" />{" "}
          <p className="text-sm">
            {isAr ? "لا توجد بيانات استخدام بعد" : "No usage data yet"}
          </p>{" "}
        </div>
      )}{" "}
    </motion.div>
  );
}
