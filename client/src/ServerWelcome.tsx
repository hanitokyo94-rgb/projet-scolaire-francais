import { History, Users, LogIn, LogOut, MessageSquare } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useAppTheme } from "@/lib/use-app-theme";

interface ServerOverviewProps {
  serverData: any;
  lang: string;
}

export default function ServerWelcome({ serverData, lang }: ServerOverviewProps) {
  const [timePeriod, setTimePeriod] = useState("7days");
  const { isDark, colors } = useAppTheme();

  const t = {
    en: { members: "Members", joins: "Joins", leaves: "Leaves", messages: "Messages Today", activity: "Activity", logs: "Usage Logs", lastWeek: "Last 7 days", lastMonth: "Last 30 days" },
    ar: { members: "الأعضاء", joins: "الدخول", leaves: "الخروج", messages: "الرسائل اليوم", activity: "النشاط", logs: "سجلات الاستخدام", lastWeek: "آخر 7 أيام", lastMonth: "آخر 30 يوم" },
    fr: { members: "Membres", joins: "Arrivées", leaves: "Départs", messages: "Messages Aujourd'hui", activity: "Activité", logs: "Journaux d'Utilisation", lastWeek: "7 derniers jours", lastMonth: "30 derniers jours" }
  }[lang as 'en' | 'ar' | 'fr'] || { members: "Members", joins: "Joins", leaves: "Leaves", messages: "Messages Today", activity: "Activity", logs: "Usage Logs", lastWeek: "Last 7 days", lastMonth: "Last 30 days" };

  const stats = serverData?.stats || { joins: 0, leaves: 0, agent_uses: 0 };
  const chartData = serverData?.chartData || [];
  const logs = serverData?.logs || [];

  const tickColor = isDark ? "rgba(255,255,255,0.3)" : "#888888";
  const gridColor = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.05)";
  const tooltipBg = isDark ? "#000" : "#fff";
  const tooltipBorder = isDark ? "rgba(255,255,255,0.1)" : colors.border;

  const statCards = [
    { label: t.members, value: serverData?.member_count || 0, valueColor: colors.text, iconBg: isDark ? "rgba(255,255,255,0.08)" : "#E8E8E8", Icon: Users, iconColor: colors.sub },
    { label: t.joins, value: stats.joins, valueColor: "#10b981", iconBg: "rgba(16,185,129,0.12)", Icon: LogIn, iconColor: "#10b981" },
    { label: t.leaves, value: stats.leaves, valueColor: "#f43f5e", iconBg: "rgba(244,63,94,0.12)", Icon: LogOut, iconColor: "#f43f5e" },
    { label: t.messages, value: stats.agent_uses, valueColor: "#9ca3af", iconBg: "rgba(59,130,246,0.12)", Icon: MessageSquare, iconColor: "#9ca3af" },
  ];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 pb-20">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="p-6 rounded-2xl transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
            <div className={`flex items-center justify-between ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
              <div className={`flex flex-col gap-2 ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: colors.sub }}>{card.label}</p>
                <p className="text-3xl font-bold" style={{ color: card.valueColor }}>{card.value}</p>
              </div>
              <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ background: card.iconBg }}>
                <card.Icon className="w-6 h-6" style={{ color: card.iconColor }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className={`flex items-center gap-2 ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
        <select
          value={timePeriod}
          onChange={(e) => setTimePeriod(e.target.value)}
          className="px-4 py-2 rounded-lg text-sm appearance-none cursor-pointer transition-colors"
          style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}
        >
          <option value="7days">{t.lastWeek}</option>
          <option value="30days">{t.lastMonth}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
          <h3 className="text-sm font-medium mb-4 uppercase tracking-wider" style={{ color: colors.sub }}>{t.activity}</h3>
          <div className="w-full h-[250px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorActivity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9ca3af" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#9ca3af" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} tickFormatter={(d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: '8px', fontSize: '12px' }} itemStyle={{ color: '#9ca3af' }} />
                <Area type="monotone" dataKey="agent_uses" stroke="#9ca3af" strokeWidth={2} fillOpacity={1} fill="url(#colorActivity)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-6 rounded-2xl" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
          <h3 className="text-sm font-medium mb-4 uppercase tracking-wider" style={{ color: colors.sub }}>{t.activity}</h3>
          <div className="w-full h-[250px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} tickFormatter={(d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: '8px', fontSize: '12px' }} cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }} />
                <Bar dataKey="joins" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="leaves" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
        <div className="p-6" style={{ borderBottom: `1px solid ${colors.border}` }}>
          <h3 className="text-sm font-medium uppercase tracking-wider" style={{ color: colors.sub }}>{t.logs}</h3>
        </div>
        <div className="max-h-[400px] overflow-y-auto">
          {logs.length > 0 ? (
            logs.map((log: any, i: number) => (
              <motion.div
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={`p-4 flex items-center gap-4 transition-colors ${lang === 'ar' ? 'flex-row-reverse' : ''}`}
                style={{ borderBottom: `1px solid ${colors.border}` }}
                onMouseEnter={e => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: isDark ? 'rgba(255,255,255,0.05)' : '#F0F0F0' }}>
                  <History className="w-4 h-4" style={{ color: colors.sub }} />
                </div>
                <div className={`flex-1 min-w-0 ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                  <p className="text-sm font-medium truncate" style={{ color: colors.text }}>{log.detail}</p>
                  <div className={`flex items-center gap-2 mt-1 ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
                    <span className="text-[10px] uppercase font-bold tracking-wider flex-shrink-0" style={{ color: colors.sub }}>{log.action}</span>
                    <span className="text-[10px] flex-shrink-0" style={{ color: colors.border }}>•</span>
                    <span className="text-[10px] flex-shrink-0" style={{ color: colors.sub }}>{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="p-8 text-center" style={{ color: colors.sub }}>
              {lang === 'ar' ? 'لا توجد بيانات متاحة' : (lang === 'fr' ? 'Aucune donnée disponible' : 'No data available')}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
