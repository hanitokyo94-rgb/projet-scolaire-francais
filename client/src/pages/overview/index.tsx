import { Card } from "@/components/ui/card";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useState } from "react";
import { useLocation } from "wouter";
import OverviewServer from "../overviewserver";
import { useAppTheme } from "@/lib/use-app-theme";

interface OverviewProps {
  agentData: any;
  serverData: any;
  isDiscordMode: boolean;
  lang: string;
}

const ORANGE = "#E8380D";

export default function Overview({ agentData, serverData, isDiscordMode, lang }: OverviewProps) {
  const [, setLocation] = useLocation();
  const { isDark, colors } = useAppTheme();
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const t = {
    en: {
      messagesAnalyzed: "Messages", commandsGenerated: "Commands",
      successRate: "Success Rate", avgExecution: "Latency",
      usageOverTime: "Usage Analytics", joins: "Joins", leaves: "Leaves",
      messagesToday: "Messages Today",
    },
    ar: {
      messagesAnalyzed: "الرسائل", commandsGenerated: "الأوامر",
      successRate: "نسبة النجاح", avgExecution: "وقت الاستجابة",
      usageOverTime: "تحليلات الاستخدام", joins: "الدخول", leaves: "الخروج",
      messagesToday: "الرسائل اليوم",
    },
    fr: {
      messagesAnalyzed: "Messages", commandsGenerated: "Commandes",
      successRate: "Taux de Réussite", avgExecution: "Latence",
      usageOverTime: "Analyses d'Utilisation", joins: "Arrivées", leaves: "Départs",
      messagesToday: "Messages Aujourd'hui",
    }
  }[(lang as 'en' | 'ar' | 'fr') || 'en'] || {
    messagesAnalyzed: "Messages", commandsGenerated: "Commands",
    successRate: "Success Rate", avgExecution: "Latency",
    usageOverTime: "Usage Analytics", joins: "Joins", leaves: "Leaves",
    messagesToday: "Messages Today",
  };

  const chartData = serverData?.chartData || [];
  const totalActions = chartData.reduce((acc: number, curr: any) => acc + (curr.agent_uses || 0), 0);
  const totalJoins = chartData.reduce((acc: number, curr: any) => acc + (curr.joins || 0), 0);
  const totalLeaves = chartData.reduce((acc: number, curr: any) => acc + (curr.leaves || 0), 0);
  const todaysMessages = serverData?.todaysMessages || 0;

  const chartLineColor = isDark ? "#ffffff" : ORANGE;
  const chartLineColor2 = "#10b981";
  const gridColor = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.05)";
  const tickColor = isDark ? "rgba(255,255,255,0.3)" : "#888888";
  const tooltipBg = isDark ? "#000" : "#fff";
  const tooltipBorder = isDark ? "rgba(255,255,255,0.1)" : colors.border;
  const tooltipColor = isDark ? "#fff" : colors.text;

  return (
    <div className="space-y-12 pb-20">
      {isDiscordMode && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { label: t.joins, value: totalJoins },
            { label: t.leaves, value: totalLeaves },
            { label: t.messagesToday, value: todaysMessages || totalActions },
            { label: t.messagesAnalyzed, value: totalActions },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-6 rounded-2xl"
              style={{ background: colors.card, border: `1px solid ${colors.border}` }}
            >
              <div className={`flex flex-col gap-3 ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: colors.sub }}>
                  {stat.label}
                </p>
                <p className="text-3xl font-bold" style={{ color: colors.text }}>{stat.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {isDiscordMode && (
        <div className="mt-12">
          <OverviewServer serverData={serverData} isDiscordMode={isDiscordMode} lang={lang} />
        </div>
      )}

      {isDiscordMode && (
        <div className="space-y-6">
          <div className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}>
            <h3 className="text-sm font-medium uppercase tracking-widest" style={{ color: colors.sub }}>
              {t.usageOverTime}
            </h3>
            <div className="flex items-center gap-4 text-[10px] font-medium uppercase tracking-wider">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: chartLineColor }} />
                <span style={{ color: colors.sub }}>{lang === "ar" ? "نجاح" : "Success"}</span>
              </div>
            </div>
          </div>

          <div className="w-full h-[400px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartLineColor} stopOpacity={0.15} />
                    <stop offset="95%" stopColor={chartLineColor} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="joinsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartLineColor2} stopOpacity={0.15} />
                    <stop offset="95%" stopColor={chartLineColor2} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  dy={10}
                  tickFormatter={(str) => {
                    const d = new Date(str);
                    return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric' });
                  }}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip
                  cursor={{ stroke: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)', strokeWidth: 1 }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: tooltipColor,
                  }}
                  itemStyle={{ color: tooltipColor }}
                />
                <>
                  <Area type="monotone" dataKey="agent_uses" stroke={chartLineColor} strokeWidth={1.5} fillOpacity={1} fill="url(#chartGradient)" animationDuration={1500} />
                  <Area type="monotone" dataKey="joins" stroke={chartLineColor2} strokeWidth={1.5} fillOpacity={1} fill="url(#joinsGradient)" animationDuration={1500} />
                </>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
