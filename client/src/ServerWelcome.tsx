import { ChevronLeft, ChevronRight } from "lucide-react";
import { Hand, History, LogIn, LogOut, MessageSquare, Users } from "@/components/ui/glass-icons";
import { useEffect, useState } from "react";
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useAppTheme } from "@/lib/use-app-theme";
import { useDragScroll } from "@/hooks/use-drag-scroll";

interface ServerOverviewProps {
  serverData: any;
  lang: string;
}

export default function ServerWelcome({ serverData, lang }: ServerOverviewProps) {
  const [timePeriod, setTimePeriod] = useState("7days");
  const [showSwipeHint, setShowSwipeHint] = useState(false);
  const { isDark, colors } = useAppTheme();
  const { ref: scrollerRef, scrollToPrev, scrollToNext } = useDragScroll();

  useEffect(() => {
    setShowSwipeHint(localStorage.getItem("drox_overview_swipe_hint_seen") !== "1");
  }, []);

  const dismissSwipeHint = () => {
    if (!showSwipeHint) return;
    setShowSwipeHint(false);
    localStorage.setItem("drox_overview_swipe_hint_seen", "1");
  };

  const t = {
    en: { members: "Members", joins: "Joins", leaves: "Leaves", messages: "Messages Today", activity: "Activity", logs: "Usage Logs", lastWeek: "Last 7 days", lastMonth: "Last 30 days" },
    ar: { members: "الأعضاء", joins: "الدخول", leaves: "الخروج", messages: "الرسائل اليوم", activity: "النشاط", logs: "سجلات الاستخدام", lastWeek: "آخر 7 أيام", lastMonth: "آخر 30 يوم" },
    fr: { members: "Membres", joins: "Arrivées", leaves: "Départs", messages: "Messages Aujourd'hui", activity: "Activité", logs: "Journaux d'Utilisation", lastWeek: "7 derniers jours", lastMonth: "30 derniers jours" }
  }[lang as 'en' | 'ar' | 'fr'] || { members: "Members", joins: "Joins", leaves: "Leaves", messages: "Messages Today", activity: "Activity", logs: "Usage Logs", lastWeek: "Last 7 days", lastMonth: "Last 30 days" };

  const stats = serverData?.stats || { joins: 0, leaves: 0, agent_uses: 0 };
  const chartData = serverData?.chartData || [];
  const rangeDays = timePeriod === "30days" ? 30 : 7;
  const rangeData = chartData.slice(-rangeDays);
  const logs = serverData?.logs || [];

  const tickColor = isDark ? "rgba(255,255,255,0.3)" : "#888888";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const neutralAccent = isDark ? "#d1d1d6" : "#5f6066";
  const tooltipBg = isDark ? "#000" : "#fff";
  const tooltipBorder = isDark ? "rgba(255,255,255,0.1)" : colors.border;

  const statCards = [
    { label: t.joins, value: stats.joins, note: lang === "ar" ? "انضمامًا" : "new joins", accent: neutralAccent, Icon: LogIn },
    { label: t.leaves, value: stats.leaves, note: lang === "ar" ? "مغادرة" : "left the server", accent: neutralAccent, Icon: LogOut },
    { label: t.messages, value: stats.agent_uses, note: lang === "ar" ? "إجراءً" : "actions processed", accent: neutralAccent, Icon: MessageSquare },
  ];

  return (
    <div className="space-y-8 pb-20">
      <section className="space-y-4" aria-label={lang === "ar" ? "إحصاءات السيرفر" : "Server analytics"}>
        <div className={`flex items-end justify-between gap-4 ${lang === "ar" ? "text-right" : "text-left"}`}>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em]" style={{ color: colors.sub }}>
              {lang === "ar" ? "نظرة عامة" : "Overview"}
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight" style={{ color: colors.text }}>
              {lang === "ar" ? "أداء السيرفر" : "Server performance"}
            </h2>
          </div>
          <div className="flex items-center gap-2.5">
            <p className="hidden text-xs md:block select-none" style={{ color: colors.sub }}>
              {lang === "ar" ? "اسحب لاكتشاف الإحصاءات" : "Swipe to explore analytics"}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={lang === "ar" ? scrollToNext : scrollToPrev}
                className="w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer"
                style={{
                  background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                  color: isDark ? "#ffffff" : "#111111",
                  border: `1px solid ${colors.border}`,
                }}
                title={lang === "ar" ? "السابق" : "Previous"}
              >
                <ChevronLeft className={`w-4 h-4 ${lang === "ar" ? "rotate-180" : ""}`} />
              </button>
              <button
                type="button"
                onClick={lang === "ar" ? scrollToPrev : scrollToNext}
                className="w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer"
                style={{
                  background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                  color: isDark ? "#ffffff" : "#111111",
                  border: `1px solid ${colors.border}`,
                }}
                title={lang === "ar" ? "التالي" : "Next"}
              >
                <ChevronRight className={`w-4 h-4 ${lang === "ar" ? "rotate-180" : ""}`} />
              </button>
            </div>
          </div>
        </div>

        <div className="relative">
          {showSwipeHint && (
            <div
              className="pointer-events-none mb-2 flex items-center justify-center gap-2 text-[11px] font-medium"
              style={{ color: colors.sub }}
            >
              <Hand className="h-4 w-4" />
              {lang === "ar" ? "اسحب لمشاهدة البطاقات" : "Swipe to explore cards"}
            </div>
          )}
          <div
            ref={scrollerRef}
            className="overview-stats-scroller flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 -mx-1 md:gap-4 select-none cursor-grab active:cursor-grabbing"
            onPointerDown={dismissSwipeHint}
          >
          <article
            key={`members-${timePeriod}`}
            className="relative min-h-[210px] w-[calc(100vw-3rem)] min-w-[calc(100vw-3rem)] snap-start overflow-hidden rounded-2xl border border-white/25 p-5 text-white md:w-[600px] md:min-w-[600px] md:p-6"
            style={{
              backgroundImage: "linear-gradient(115deg, rgba(7,7,10,0.94) 4%, rgba(7,7,10,0.56) 56%, rgba(7,7,10,0.08) 100%), url('/assets/overview-hero-new.png')",
              backgroundSize: "100% 100%",
              backgroundPosition: "center",
              borderColor: isDark ? "rgba(255,255,255,0.24)" : "rgba(0,0,0,0.16)",
            }}
          >
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-white/70">{t.members}</p>
                <p className="mt-3 text-5xl font-semibold tracking-[-0.06em]">{serverData?.member_count || 0}</p>
                <p className="mt-2 text-xs text-white/65">
                  {lang === "ar" ? `أعضاء السيرفر · آخر ${rangeDays} يومًا` : `server members · last ${rangeDays} days`}
                </p>
              </div>
              <div className="relative flex h-8 w-[132px] items-center">
                <div
                  className="absolute inset-y-0.5 w-1/2 rounded-full bg-white"
                  style={{ left: timePeriod === "7days" ? 0 : "50%" }}
                />
                {['7days', '30days'].map((period) => {
                  const days = period === "7days" ? 7 : 30;
                  return (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setTimePeriod(period)}
                      className={`relative z-10 h-full flex-1 text-[11px] font-semibold transition-colors ${timePeriod === period ? "text-black" : "text-white/70 hover:text-white"}`}
                    >
                      {days}d
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="relative z-10 mt-8 flex items-end justify-end gap-4">
              <div className="h-16 w-full max-w-[280px] opacity-90" aria-hidden="true">
                <svg viewBox="0 0 160 64" className="h-full w-full" preserveAspectRatio="none">
                  <path d="M0 54 C18 44 22 48 38 40 S62 44 76 32 S94 38 108 25 S130 30 160 8" fill="none" stroke={neutralAccent} strokeWidth="2" />
                  <path d="M0 54 C18 44 22 48 38 40 S62 44 76 32 S94 38 108 25 S130 30 160 8 V64 H0 Z" fill="url(#serverOverviewSparkFill)" opacity="0.38" />
                  <defs><linearGradient id="serverOverviewSparkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={neutralAccent} /><stop offset="1" stopColor={neutralAccent} stopOpacity="0" /></linearGradient></defs>
                </svg>
              </div>
            </div>
          </article>

          {statCards.map((card) => (
            <article key={card.label} className="min-h-[210px] w-[calc(100vw-3rem)] min-w-[calc(100vw-3rem)] snap-start rounded-2xl border p-5 md:w-[360px] md:min-w-[360px] md:p-6" style={{ background: colors.card, borderColor: colors.border }}>
              <div className="flex h-full min-h-[174px] flex-col justify-between md:min-h-[162px]">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: colors.sub }}>{card.label}</p>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: card.accent }} />
                </div>
                <div>
                  <p className="text-4xl font-semibold tracking-[-0.06em]" style={{ color: colors.text }}>{card.value}</p>
                  <p className="mt-2 text-xs" style={{ color: colors.sub }}>{card.note} · {rangeDays}d</p>
                </div>
              </div>
            </article>
          ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
          <h3 className="text-sm font-medium mb-4 uppercase tracking-wider" style={{ color: colors.sub }}>{t.activity}</h3>
          <div className="w-full h-[250px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rangeData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorActivity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={isDark ? "#9ca3af" : "#4b5563"} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={isDark ? "#9ca3af" : "#4b5563"} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} tickFormatter={(d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: '8px', fontSize: '12px' }} itemStyle={{ color: isDark ? "#9ca3af" : "#374151" }} />
                <Area type="monotone" dataKey="agent_uses" stroke={isDark ? "#9ca3af" : "#4b5563"} strokeWidth={2} fillOpacity={1} fill="url(#colorActivity)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-6 rounded-2xl" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
          <h3 className="text-sm font-medium mb-4 uppercase tracking-wider" style={{ color: colors.sub }}>{t.activity}</h3>
          <div className="w-full h-[250px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rangeData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} tickFormatter={(d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: '8px', fontSize: '12px' }} cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }} />
                <Bar dataKey="joins" fill={neutralAccent} radius={[4, 4, 0, 0]} />
                <Bar dataKey="leaves" fill={neutralAccent} radius={[4, 4, 0, 0]} opacity={0.58} />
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
              <div
                key={i}
                className={`p-4 flex items-center gap-4 ${lang === 'ar' ? 'flex-row-reverse' : ''}`}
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
              </div>
            ))
          ) : (
            <div className="p-8 text-center" style={{ color: colors.sub }}>
              {lang === 'ar' ? 'لا توجد بيانات متاحة' : (lang === 'fr' ? 'Aucune donnée disponible' : 'No data available')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
