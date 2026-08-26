import { Button } from "@/components/ui/button";
import { ChevronLeft, Ticket, BarChart3, Trophy } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { SkeletonStats } from "@/components/ui/skeleton";
import { useDragScroll } from "@/hooks/use-drag-scroll";

interface TicketOverviewProps {
  lang: string;
  colors: Record<string, string>;
  stats: any;
  loadingStats: boolean;
  onBack: () => void;
}

export default function TicketOverview({ lang, colors, stats, loadingStats, onBack }: TicketOverviewProps) {
  const isAr = lang === "ar";
  const { ref: scrollerRef } = useDragScroll();
  const _ = (ar: string, en: string, fr: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr;
    return en;
  };

  const barData = (stats?.topStaff || []).slice(0, 8).map((s: any) => ({
    name: s.username?.split(' ')[0] || `#${s.userId.slice(-4)}`,
    points: s.points, userId: s.userId, avatar: s.avatar, fullName: s.username
  }));
  const COLORS = ["#d1d1d6", "#a1a1aa", "#71717a", "#52525b", "#3f3f46", "#27272a", "#e4e4e7", "#fafafa"];

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="max-w-xl mx-auto p-4 md:p-8 pb-32 space-y-4">
        <div className={`flex items-center gap-2 mb-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
          <Button variant="ghost" size="icon" onClick={onBack} className="rounded-full shrink-0" style={{ color: colors.text }}>
            <ChevronLeft className={lang === "ar" ? "rotate-180" : ""} />
          </Button>
          <h2 className="font-semibold text-sm">{_("نظرة عامة", "Overview", "Aperçu")}</h2>
        </div>
        {loadingStats ? (
          <div className="py-6"><SkeletonStats /></div>
        ) : (
          <>
            <div ref={scrollerRef} className="overview-stats-scroller flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 -mx-1 select-none cursor-grab active:cursor-grabbing">
              {[
                { icon: <Ticket className="w-5 h-5" />, label: _("التذاكر المفتوحة", "Open Tickets", "Tickets Ouverts"), value: stats?.totalOpen ?? 0 },
                { icon: <BarChart3 className="w-5 h-5" />, label: _("اللوحات", "Panels", "Panels"), value: stats?.panelCount ?? 0 },
              ].map((item, i) => (
                <div key={i} className="min-w-[min(78vw,280px)] snap-start p-5 rounded-2xl border space-y-3" style={{ background: colors.card, borderColor: colors.border }}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${lang === "ar" ? "mr-auto" : ""}`} style={{ background: colors.background, color: colors.text }}>
                    {item.icon}
                  </div>
                  <div className={lang === "ar" ? "text-right" : "text-left"}>
                    <p className="text-2xl font-bold">{item.value}</p>
                    <p className="text-[11px]" style={{ color: colors.sub }}>{item.label}</p>
                  </div>
                </div>
              ))}
            </div>
            {barData.length > 0 && (
              <div className="p-5 rounded-2xl space-y-4" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                <div className={lang === "ar" ? "text-right" : "text-left"}>
                  <h3 className="font-semibold text-sm">{_("أداء فريق الدعم", "Support Team Performance", "Performance de l'Équipe de Support")}</h3>
                  <p className="text-[11px]" style={{ color: colors.sub }}>{_("النقاط المكتسبة من استلام التذاكر", "Points earned from claiming tickets", "Points gagnés en récupérant des tickets")}</p>
                </div>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={barData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 12, color: colors.text, fontSize: 12 }}
                      labelStyle={{ color: colors.text }}
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    />
                    <Bar dataKey="points" radius={[6, 6, 0, 0]}>
                      {barData.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {(stats?.topStaff || []).length > 0 ? (
              <div className="p-5 rounded-2xl space-y-4" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                  <Trophy className="w-4 h-4" style={{ color: "#f97316" }} />
                  <h3 className="font-semibold text-sm">{_("أكثر فريق دعم استلاماً", "Top Support Staff", "Meilleur Personnel de Support")}</h3>
                </div>
                <div className="space-y-3">
                  {(stats.topStaff as any[]).map((staff: any, idx: number) => (
                    <div key={staff.userId} className={`flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                      <div className="relative shrink-0">
                        <img src={staff.avatar} alt={staff.username} className="w-9 h-9 rounded-full object-cover"
                          onError={(e) => { (e.target as any).src = `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(staff.userId) % BigInt(5))}.png`; }} />
                        {idx < 3 && (
                          <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold"
                            style={{ background: idx === 0 ? "#f59e0b" : idx === 1 ? "#94a3b8" : "#b45309", color: "#fff" }}>
                            {idx + 1}
                          </div>
                        )}
                      </div>
                      <div className={`flex-1 min-w-0 ${lang === "ar" ? "text-right" : "text-left"}`}>
                        <p className="text-sm font-medium truncate">{staff.username}</p>
                        <p className="text-[10px]" style={{ color: colors.sub }}>{staff.userId}</p>
                      </div>
                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold" style={{ background: "rgba(249,115,22,0.12)", color: "#f97316" }}>
                        <Trophy className="w-3 h-3" />
                        {staff.points}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-10 rounded-2xl" style={{ border: `1px solid ${colors.border}` }}>
                <Trophy className="w-8 h-8 mx-auto mb-2" style={{ color: colors.sub }} />
                <p className="text-sm" style={{ color: colors.sub }}>{_("لا يوجد بيانات نقاط بعد", "No points data yet", "Aucune donnée de points pour le moment")}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
