import { useMemo } from "react";
import { motion } from "framer-motion";
import { BarChart3, Ticket, Trophy, Users, Award } from "@/components/ui/glass-icons";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

interface TicketOverviewProps {
  stats: any;
}

export default function TicketOverview({ stats }: TicketOverviewProps) {
  const { colors, isDark } = useAppTheme();
  const { lang, isAr } = useTranslation();

  const _ = (ar: string, en: string, fr: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr;
    return en;
  };

  const topStaffList = useMemo(() => stats?.topStaff || [], [stats]);

  const totalPoints = useMemo(() => {
    return topStaffList.reduce((acc: number, s: any) => acc + (Number(s.points) || 0), 0);
  }, [topStaffList]);

  const barData = useMemo(() => {
    return topStaffList.slice(0, 8).map((s: any) => ({
      name: s.username?.split(" ")[0] || `#${(s.userId || "").slice(-4)}`,
      points: s.points || 0,
      userId: s.userId,
      avatar: s.avatar,
      fullName: s.username,
    }));
  }, [topStaffList]);

  const COLORS = ["#6366f1", "#8b5cf6", "#a855f7", "#ec4899", "#f43f5e", "#f97316", "#eab308", "#10b981"];

  // NOTE: initial stats loading is gated by the PARENT (tickets/index.tsx)
  // through the shared PageShell skeleton — this component renders loaded
  // content directly, with no second in-page skeleton.

  const statCards = [
    {
      icon: <Ticket className="w-5 h-5" />,
      label: _("التذاكر المفتوحة", "Open Tickets", "Tickets Ouverts"),
      value: stats?.totalOpen ?? 0,
      color: "#6366f1",
      bg: "rgba(99, 102, 241, 0.12)",
    },
    {
      icon: <BarChart3 className="w-5 h-5" />,
      label: _("إجمالي اللوحات", "Total Panels", "Total Panneaux"),
      value: stats?.panelCount ?? 0,
      color: "#3b82f6",
      bg: "rgba(59, 130, 246, 0.12)",
    },
    {
      icon: <Users className="w-5 h-5" />,
      label: _("طاقم الدعم النشط", "Active Staff", "Personnel Actif"),
      value: topStaffList.length,
      color: "#10b981",
      bg: "rgba(16, 185, 129, 0.12)",
    },
    {
      icon: <Award className="w-5 h-5" />,
      label: _("إجمالي النقاط", "Total Points", "Total Points"),
      value: totalPoints,
      color: "#f59e0b",
      bg: "rgba(245, 158, 11, 0.12)",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6 w-full"
    >
      {/* Horizontal swipeable stat cards — rectangular, finger-swipeable
          (snap scroll), like the original layout */}
      <div
        className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 -mx-1 px-1 snap-x snap-mandatory"
        style={{ scrollbarWidth: "thin" }}
      >
        {statCards.map((item, i) => (
          <div
            key={i}
            className="snap-start shrink-0 w-[62%] sm:w-[260px] p-4 sm:p-5 rounded-2xl flex items-center gap-3.5 transition-all"
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: item.bg, color: item.color }}
            >
              {item.icon}
            </div>
            <div className={`min-w-0 ${isAr ? "text-right" : "text-left"}`}>
              <p className="text-2xl sm:text-3xl font-bold tracking-tight leading-none" style={{ color: colors.text }}>
                {item.value}
              </p>
              <p className="text-xs mt-1 truncate font-medium" style={{ color: colors.sub }}>
                {item.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Analytics Section: 2-Column on Desktop (PC), Stacked on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Support Team Performance Chart */}
        <div
          className="p-5 sm:p-6 rounded-2xl flex flex-col justify-between"
          style={{ background: colors.card, border: `1px solid ${colors.border}` }}
        >
          <div className="space-y-1">
            <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
              <BarChart3 className="w-4 h-4 text-indigo-400 shrink-0" />
              <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
                {_("أداء فريق الدعم", "Support Team Performance", "Performance de l'Équipe")}
              </h3>
            </div>
            <p className={`text-xs ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
              {_("توزيع النقاط المكتسبة بين أعضاء فريق الدعم", "Points distribution among support staff", "Distribution des points")}
            </p>
          </div>

          <div className="mt-6 min-h-[220px] flex items-center justify-center">
            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: colors.sub }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: colors.sub }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: colors.card,
                      border: `1px solid ${colors.border}`,
                      borderRadius: 14,
                      color: colors.text,
                      fontSize: 12,
                      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.2)",
                    }}
                    labelStyle={{ color: colors.text, fontWeight: 600 }}
                    cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }}
                  />
                  <Bar dataKey="points" radius={[6, 6, 0, 0]}>
                    {barData.map((_, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-12">
                <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-40" style={{ color: colors.sub }} />
                <p className="text-xs" style={{ color: colors.sub }}>
                  {_("لا تتوفر إحصائيات نشاط كافية بعد", "Not enough activity stats yet", "Pas assez de statistiques")}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Top Staff Leaderboard */}
        <div
          className="p-5 sm:p-6 rounded-2xl flex flex-col justify-between"
          style={{ background: colors.card, border: `1px solid ${colors.border}` }}
        >
          <div className="space-y-1">
            <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
                {_("المتصدرون في فريق الدعم", "Top Support Staff", "Meilleurs Membres du Support")}
              </h3>
            </div>
            <p className={`text-xs ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
              {_("الأعضاء الأكثر استلاماً وحلاً للتذاكر", "Staff with the most claimed tickets", "Membres avec le plus de tickets")}
            </p>
          </div>

          <div className="mt-4 space-y-2.5 flex-1 overflow-y-auto max-h-[260px] pr-1">
            {topStaffList.length > 0 ? (
              topStaffList.map((staff: any, idx: number) => {
                const isFirst = idx === 0;
                const isSecond = idx === 1;
                const isThird = idx === 2;

                return (
                  <div
                    key={staff.userId || idx}
                    className={`flex items-center justify-between p-2.5 rounded-xl transition-colors ${
                      isAr ? "flex-row-reverse" : ""
                    }`}
                    style={{
                      background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
                      border: `1px solid ${colors.border}`,
                    }}
                  >
                    <div className={`flex items-center gap-3 min-w-0 ${isAr ? "flex-row-reverse" : ""}`}>
                      {/* Avatar with rank badge */}
                      <div className="relative shrink-0">
                        <img
                          src={staff.avatar}
                          alt={staff.username}
                          className="w-8 h-8 rounded-full object-cover"
                          onError={(e) => {
                            (e.target as any).src = `https://cdn.discordapp.com/embed/avatars/${
                              staff.userId ? Number(BigInt(staff.userId) % BigInt(5)) : 0
                            }.png`;
                          }}
                        />
                        {idx < 3 && (
                          <div
                            className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold shadow-sm"
                            style={{
                              background: isFirst ? "#f59e0b" : isSecond ? "#94a3b8" : "#b45309",
                              color: "#fff",
                            }}
                          >
                            {idx + 1}
                          </div>
                        )}
                      </div>

                      <div className={`min-w-0 ${isAr ? "text-right" : "text-left"}`}>
                        <p className="text-xs font-semibold truncate" style={{ color: colors.text }}>
                          {staff.username || "Staff Member"}
                        </p>
                        <p className="text-[10px] truncate" style={{ color: colors.sub }}>
                          {staff.userId}
                        </p>
                      </div>
                    </div>

                    {/* Points Pill */}
                    <div
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shrink-0"
                      style={{
                        background: "rgba(245, 158, 11, 0.12)",
                        color: "#f59e0b",
                        border: "1px solid rgba(245, 158, 11, 0.2)",
                      }}
                    >
                      <Trophy className="w-3 h-3" />
                      <span>{staff.points || 0}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-10">
                <Trophy className="w-8 h-8 mx-auto mb-2 opacity-40" style={{ color: colors.sub }} />
                <p className="text-xs" style={{ color: colors.sub }}>
                  {_("لا توجد بيانات نقاط حتى الآن", "No staff points recorded yet", "Aucun point enregistré")}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
