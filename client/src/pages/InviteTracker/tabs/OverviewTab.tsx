import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { api } from "@/lib/api";
import {
  Users,
  UserPlus,
  Trophy,
  ShieldAlert,
  BarChart3,
} from "@/components/ui/glass-icons";
import { ArrowUpRight } from "lucide-react";
import type { InviteOverviewData, MemberInvitePoints } from "../types";

const SLIDES = 2; // Overview card + Leaderboard card

export function OverviewTab({
  guildId,
  onNavigateToInvites,
}: {
  guildId: string;
  onNavigateToInvites?: () => void;
}) {
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { colors, isDark } = useAppTheme();

  const [data, setData] = useState<InviteOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let mounted = true;
    async function fetchOverview() {
      setLoading(true);
      try {
        const res = await api.get(`/guilds/${guildId}/invites/overview`);
        if (mounted && res.data) {
          setData(res.data);
        }
      } catch (err) {
        console.error("Failed to fetch invite overview:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    if (guildId) fetchOverview();
    return () => {
      mounted = false;
    };
  }, [guildId]);

  // ── Carousel helpers (mobile: swipe between Overview & Leaderboard) ──
  const handleCarouselScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) {
      setSlide(0);
      return;
    }
    // Math.abs keeps this correct in RTL (scrollLeft goes negative there)
    const ratio = Math.abs(el.scrollLeft) / max;
    setSlide(ratio > 0.5 ? SLIDES - 1 : 0);
  };

  const goToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    if (!child) return;
    // scrollIntoView handles both LTR and RTL page directions correctly
    child.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  const stats = [
    {
      label: isAr ? "إجمالي المنضمين" : "Total Joins",
      value: data?.totalJoins ?? 0,
      subLabel: isAr ? "أعضاء انضموا بروابط دعوة" : "Members joined via invite links",
      icon: <UserPlus size={15} className="text-muted-foreground" />,
    },
    {
      label: isAr ? "الداعين النشطين" : "Active Inviters",
      value: data?.activeInviters ?? 0,
      subLabel: isAr ? "أعضاء لديهم دعوات مسجلة" : "Members with recorded invites",
      icon: <Users size={15} className="text-muted-foreground" />,
    },
    {
      label: isAr ? "المغادرون والوهمي" : "Leaves & Fake",
      value: `${data?.leaves ?? 0} / ${data?.fake ?? 0}`,
      subLabel: isAr ? "مغادرة / وهمي مستبعد" : "Leaves / Filtered fake",
      icon: <ShieldAlert size={15} className="text-muted-foreground" />,
    },
    {
      label: isAr ? "المتصدر الأول" : "Top Inviter",
      value: data?.topInviter ? `${data.topInviter.net} ${isAr ? "دعوة" : "invites"}` : "—",
      subLabel: data?.topInviter ? `ID: ${data.topInviter.userId}` : isAr ? "لا توجد دعوات مسجلة" : "No invites yet",
      icon: <Trophy size={15} className="text-muted-foreground" />,
    },
  ];

  const getRankBadge = (index: number) => {
    if (index === 0) {
      return (
        <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center font-bold text-sm shrink-0">
          🥇
        </span>
      );
    }
    if (index === 1) {
      return (
        <span className="w-8 h-8 rounded-xl bg-slate-400/10 text-slate-400 border border-slate-400/20 flex items-center justify-center font-bold text-sm shrink-0">
          🥈
        </span>
      );
    }
    if (index === 2) {
      return (
        <span className="w-8 h-8 rounded-xl bg-amber-700/10 text-amber-700 border border-amber-700/20 flex items-center justify-center font-bold text-sm shrink-0">
          🥉
        </span>
      );
    }
    return (
      <span
        className="w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold font-mono shrink-0"
        style={{
          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
          color: colors.sub,
          border: `1px solid ${colors.border}`,
        }}
      >
        #{index + 1}
      </span>
    );
  };

  const topThree = data?.leaderboard ? data.leaderboard.slice(0, 3) : [];
  const leaderboard: MemberInvitePoints[] = data?.leaderboard ?? [];
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div className="space-y-3">
      {/* ═══ Overview & Leaderboard — horizontal cards side by side ═══
          Mobile: swipeable snap carousel (native scroll, RTL-safe, no JS drag
          glitches). Desktop (lg+): static two-column grid (5/7 split).      */}
      <div
        ref={carouselRef}
        onScroll={handleCarouselScroll}
        className="no-scrollbar flex items-stretch gap-4 overflow-x-auto snap-x snap-mandatory pb-1 lg:grid lg:grid-cols-12 lg:overflow-visible lg:pb-0"
        style={{
          overscrollBehaviorX: "contain",
          WebkitOverflowScrolling: "touch",
          scrollPaddingInline: 0,
        }}
      >
        {/* ─────────────── Card 1 · Overview ─────────────── */}
        <section
          className="w-[min(85vw,430px)] shrink-0 snap-center rounded-2xl border flex flex-col overflow-hidden lg:col-span-5 lg:w-auto lg:shrink"
          style={{ background: colors.card, borderColor: colors.border }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-4 pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center border shrink-0"
                style={{
                  background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <BarChart3 size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm truncate" style={{ color: colors.text }}>
                  {isAr ? "نظرة عامة" : "Overview"}
                </h3>
                <p className="text-[11px] truncate" style={{ color: colors.sub }}>
                  {isAr ? "ملخص إحصائيات الدعوات" : "Invite stats summary"}
                </p>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold font-mono border shrink-0"
              style={{
                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                borderColor: colors.border,
                color: colors.text,
              }}
            >
              {isAr ? "الصافي" : "Net"}: {data?.netInvites ?? 0}
            </span>
          </div>

          {/* Stat tiles (2×2) */}
          <div className="grid grid-cols-2 gap-2.5 px-4 sm:px-5">
            {stats.map((stat, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl border min-w-0"
                style={{
                  background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
                  borderColor: colors.border,
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider truncate"
                    style={{ color: colors.sub }}
                    title={stat.label}
                  >
                    {stat.label}
                  </span>
                  <span className="shrink-0 opacity-70">{stat.icon}</span>
                </div>
                <div
                  className="text-lg sm:text-xl font-extrabold tabular-nums truncate"
                  style={{ color: colors.text }}
                  title={stat.subLabel}
                >
                  {loading ? (
                    <div className="w-14 h-6 bg-muted animate-pulse rounded-md" />
                  ) : (
                    stat.value
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Top-3 mini podium */}
          <div
            className="px-4 sm:px-5 py-4 mt-4 border-t flex-1"
            style={{ borderColor: colors.border }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: colors.sub }}
              >
                {isAr ? "أفضل 3 داعين" : "Top 3 Inviters"}
              </span>
            </div>

            {loading ? (
              <div className="space-y-2.5 py-1">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-9 rounded-xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : topThree.length === 0 ? (
              <div className="py-6 text-center text-xs" style={{ color: colors.sub }}>
                {isAr
                  ? "لا توجد دعوات بعد — شارك رابط دعوة لتبدأ الإحصائيات"
                  : "No invites yet — share an invite link to get started"}
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: colors.border }}>
                {topThree.map((member, idx) => (
                  <div key={member.userId} className="flex items-center gap-2.5 py-2.5">
                    <span className="text-base shrink-0">{medals[idx]}</span>
                    <div className="min-w-0 flex-1">
                      <span
                        className="text-xs font-bold font-mono truncate block"
                        style={{ color: colors.text }}
                      >
                        {member.userId}
                      </span>
                      <span className="text-[10px]" style={{ color: colors.sub }}>
                        {isAr ? "صافي" : "net"}: {member.net}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold shrink-0">
                      <span className="text-emerald-500">+{member.regular}</span>
                      <span className="text-blue-500">+{member.bonus}</span>
                      <span className="text-rose-500">-{member.leaves}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ─────────────── Card 2 · Leaderboard ─────────────── */}
        <section
          className="w-[min(85vw,430px)] shrink-0 snap-center rounded-2xl border flex flex-col overflow-hidden lg:col-span-7 lg:w-auto lg:shrink"
          style={{ background: colors.card, borderColor: colors.border }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-4 pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center border shrink-0"
                style={{
                  background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <Trophy size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm truncate" style={{ color: colors.text }}>
                  {isAr ? "لوحة صدارة الدعوات" : "Top Inviters Leaderboard"}
                </h3>
                <p className="text-[11px] truncate" style={{ color: colors.sub }}>
                  {isAr
                    ? "الأكثر دعوة مع تفاصيل حقيقي/وهمي/مغادرين"
                    : "Most invited with real/fake/leaves breakdown"}
                </p>
              </div>
            </div>
            {onNavigateToInvites && (
              <button
                type="button"
                onClick={onNavigateToInvites}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 shrink-0"
                style={{
                  borderColor: colors.border,
                  color: colors.text,
                  background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                }}
              >
                <span className="hidden sm:inline">
                  {isAr ? "عرض كل الأعضاء" : "View All"}
                </span>
                <span className="sm:hidden">{isAr ? "الكل" : "All"}</span>
                <ArrowUpRight size={14} />
              </button>
            )}
          </div>

          {/* List body */}
          <div className="flex-1 lg:overflow-y-auto lg:max-h-[560px] no-scrollbar px-4 sm:px-5 pb-4 pt-1">
            {loading ? (
              <div className="space-y-3 py-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-xl bg-muted animate-pulse w-full"
                  />
                ))}
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div
                  className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center shadow-inner"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
                    border: `1px solid ${colors.border}`,
                  }}
                >
                  <Trophy size={28} />
                </div>
                <p className="font-bold text-sm" style={{ color: colors.text }}>
                  {isAr ? "لا توجد دعوات مسجلة حتى الآن" : "No invites recorded yet"}
                </p>
                <p className="text-xs max-w-sm mx-auto" style={{ color: colors.sub }}>
                  {isAr
                    ? "عندما يقوم الأعضاء بمشاركة روابط الدعوة وينضم أعضاء جدد، ستظهر إحصائياتهم وترتيبهم هنا."
                    : "When members create invite links and invite new users, their stats and ranking will appear here."}
                </p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: colors.border }}>
                {leaderboard.map((member, index) => (
                  <div
                    key={member.userId}
                    className="flex items-center gap-3 py-3 transition-colors"
                  >
                    {getRankBadge(index)}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center font-mono font-bold text-[10px] shrink-0 border"
                          style={{
                            background: isDark
                              ? "rgba(255,255,255,0.08)"
                              : "rgba(0,0,0,0.06)",
                            color: colors.text,
                            borderColor: colors.border,
                          }}
                        >
                          {member.userId.slice(-4)}
                        </div>
                        <span
                          className="text-sm font-bold font-mono truncate"
                          style={{ color: colors.text }}
                        >
                          {member.userId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] font-mono font-medium flex-wrap">
                        <span className="text-emerald-500">
                          +{member.regular} {isAr ? "حقيقي" : "reg"}
                        </span>
                        <span className="text-blue-500">
                          +{member.bonus} {isAr ? "بونص" : "bon"}
                        </span>
                        <span className="text-rose-500">
                          -{member.leaves} {isAr ? "خروج" : "left"}
                        </span>
                        {member.fake > 0 && (
                          <span className="text-amber-500">
                            {member.fake} {isAr ? "وهمي" : "fake"}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className="px-2.5 py-1 rounded-xl text-xs font-bold font-mono border shrink-0"
                      style={{
                        background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                        borderColor: colors.border,
                        color: colors.text,
                      }}
                    >
                      {member.net} {isAr ? "صافي" : "net"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ── Mobile slide dots ── */}
      <div className="flex lg:hidden items-center justify-center gap-1.5 pt-1">
        {Array.from({ length: SLIDES }).map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={i === 0 ? (isAr ? "نظرة عامة" : "Overview") : isAr ? "لوحة الصدارة" : "Leaderboard"}
            onClick={() => goToSlide(i)}
            className="h-1.5 rounded-full transition-all duration-200"
            style={{
              width: slide === i ? 20 : 6,
              background: slide === i ? colors.text : colors.border,
            }}
          />
        ))}
      </div>
    </div>
  );
}
