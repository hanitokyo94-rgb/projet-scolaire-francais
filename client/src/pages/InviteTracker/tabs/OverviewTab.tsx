import React, { useEffect, useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { SectionCard } from "@/components/dashboard";
import { api } from "@/lib/api";
import {
  Users,
  UserPlus,
  Trophy,
  ShieldAlert,
} from "@/components/ui/glass-icons";
import { ArrowUpRight } from "lucide-react";
import type { InviteOverviewData, MemberInvitePoints } from "../types";

/* ── Member identity helpers ──────────────────────────────────────────────
   Overview & Leaderboard render the member's real avatar + display name
   with the raw ID in small mono text underneath (per user spec). Rows
   without a resolved profile fall back to the last-4 ID tile. */
type MemberLike = {
  userId: string;
  user?: { username?: string; displayName?: string; avatar?: string | null } | null;
};

function memberName(member: MemberLike): string {
  return (
    member.user?.displayName ||
    member.user?.username ||
    member.userId
  );
}

function MemberAvatar({
  member,
  size,
  className = "rounded-xl",
  isDark,
  colors,
}: {
  member: MemberLike;
  size: number;
  className?: string;
  isDark: boolean;
  colors: { border: string; text: string };
}) {
  const src = member.user?.avatar || null;
  if (src) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className={`${className} shrink-0 border object-cover`}
        style={{ width: size, height: size, borderColor: colors.border }}
      />
    );
  }
  return (
    <div
      className={`${className} flex items-center justify-center font-mono font-bold shrink-0 border`}
      style={{
        width: size,
        height: size,
        fontSize: size >= 40 ? 12 : 10,
        background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
        borderColor: colors.border,
        color: colors.text,
      }}
    >
      {member.userId.slice(-4)}
    </div>
  );
}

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

  const stats: Array<{
    label: string;
    value: string | number;
    subLabel: string;
    idLine?: string;
    icon: React.ReactNode;
    member?: MemberLike;
  }> = [
    {
      label: isAr ? "إجمالي المنضمين" : "Total Joins",
      value: data?.totalJoins ?? 0,
      subLabel: isAr ? "أعضاء انضموا بروابط دعوة" : "Members joined via invite links",
      icon: <UserPlus size={22} className="text-muted-foreground" />,
    },
    {
      label: isAr ? "الداعين النشطين" : "Active Inviters",
      value: data?.activeInviters ?? 0,
      subLabel: isAr ? "أعضاء لديهم دعوات مسجلة" : "Members with recorded invites",
      icon: <Users size={22} className="text-muted-foreground" />,
    },
    {
      label: isAr ? "المغادرون والوهمي" : "Leaves & Fake",
      value: `${data?.leaves ?? 0} / ${data?.fake ?? 0}`,
      subLabel: isAr ? "مغادرة / وهمي مستبعد" : "Leaves / Filtered fake",
      icon: <ShieldAlert size={22} className="text-muted-foreground" />,
    },
    {
      label: isAr ? "المتصدر الأول" : "Top Inviter",
      value: data?.topInviter ? `${data.topInviter.net} ${isAr ? "دعوة" : "invites"}` : "—",
      subLabel: data?.topInviter
        ? memberName(data.topInviter)
        : isAr
        ? "لا توجد دعوات مسجلة"
        : "No invites yet",
      // Raw ID stays visible in small mono text under the member name
      idLine: data?.topInviter ? data.topInviter.userId : undefined,
      icon: <Trophy size={22} className="text-muted-foreground" />,
      member: data?.topInviter ?? undefined,
    },
  ];

  const getRankBadge = (index: number) => {
    if (index === 0) {
      return (
        <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center font-bold text-sm">
          🥇
        </span>
      );
    }
    if (index === 1) {
      return (
        <span className="w-8 h-8 rounded-xl bg-slate-400/10 text-slate-400 border border-slate-400/20 flex items-center justify-center font-bold text-sm">
          🥈
        </span>
      );
    }
    if (index === 2) {
      return (
        <span className="w-8 h-8 rounded-xl bg-amber-700/10 text-amber-700 border border-amber-700/20 flex items-center justify-center font-bold text-sm">
          🥉
        </span>
      );
    }
    return (
      <span
        className="w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold font-mono"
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

  return (
    <div className="space-y-6">
      {/* ── Metric Cards — horizontal row, finger-swipeable on mobile
          (native scroll-snap, RTL-safe, no-scrollbar) — all four sit
          side-by-side without scrolling on lg+ screens ── */}
      <div
        className="no-scrollbar flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 lg:gap-4 lg:pb-0"
        style={{
          overscrollBehaviorX: "contain",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {stats.map((stat, idx) => (
          <div
            key={idx}
            className="p-4 sm:p-5 rounded-2xl border transition-all duration-200 snap-start shrink-0 w-[72vw] max-w-[72vw] sm:w-[280px] sm:max-w-[280px] lg:w-auto lg:max-w-none lg:flex-1 lg:shrink"
            style={{
              background: colors.card,
              borderColor: colors.border,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <span
                  className="text-xs font-bold uppercase tracking-wider block truncate"
                  style={{ color: colors.sub }}
                >
                  {stat.label}
                </span>
                <div
                  className="text-2xl sm:text-3xl font-extrabold tabular-nums"
                  style={{ color: colors.text }}
                >
                  {loading ? (
                    <div className="w-20 h-8 bg-muted animate-pulse rounded-lg" />
                  ) : (
                    stat.value
                  )}
                </div>
                {stat.subLabel && (
                  <p
                    className="text-[11px] truncate font-medium mt-0.5"
                    style={{ color: colors.sub }}
                    title={stat.subLabel}
                  >
                    {stat.subLabel}
                  </p>
                )}
                {stat.idLine && !loading && (
                  <p
                    className="text-[10px] font-mono truncate mt-0.5 opacity-70"
                    style={{ color: colors.sub }}
                    title={stat.idLine}
                  >
                    {stat.idLine}
                  </p>
                )}
              </div>

              {/* Icon tile — for Top Inviter this is the member's real avatar */}
              {stat.member && !loading ? (
                <MemberAvatar member={stat.member} size={40} isDark={isDark} colors={colors} />
              ) : (
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                    borderColor: colors.border,
                  }}
                >
                  {stat.icon}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── Top 3 Showcase (Podium) ── */}
      {!loading && topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
          {topThree.map((member, idx) => {
            const medals = ["🥇", "🥈", "🥉"];
            const titles = [
              isAr ? "المركز الأول" : "1st Place",
              isAr ? "المركز الثاني" : "2nd Place",
              isAr ? "المركز الثالث" : "3rd Place",
            ];

            return (
              <div
                key={member.userId}
                className="p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between"
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                }}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xl sm:text-2xl">{medals[idx]}</span>
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                      style={{
                        background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                        borderColor: colors.border,
                        color: colors.sub,
                      }}
                    >
                      {titles[idx]}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 mb-3">
                    <MemberAvatar member={member} size={40} isDark={isDark} colors={colors} />
                    <div className="min-w-0 flex-1">
                      <span
                        className="font-bold text-sm block truncate"
                        style={{ color: colors.text }}
                        title={memberName(member)}
                      >
                        {memberName(member)}
                      </span>
                      <span
                        className="text-[10px] font-mono block truncate opacity-80"
                        style={{ color: colors.sub }}
                        title={member.userId}
                      >
                        {member.userId}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t flex items-center justify-between" style={{ borderColor: colors.border }}>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-emerald-500 font-semibold font-mono">+{member.regular}</span>
                    <span className="text-orange-500 font-semibold font-mono">+{member.bonus}</span>
                    <span className="text-rose-500 font-semibold font-mono">-{member.leaves}</span>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-xl text-xs font-bold font-mono border"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                      borderColor: colors.border,
                      color: colors.text,
                    }}
                  >
                    {member.net} {isAr ? "صافي" : "net"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}


      {/* ── Leaderboard Section ── */}
      <SectionCard
        title={isAr ? "لوحة صدارة الدعوات" : "Top Inviters Leaderboard"}
        description={
          isAr
            ? "الأعضاء الأكثر دعوة للأعضاء مع تفاصيل الدعوات الحقيقية والوهمية والمغادرين"
            : "Members with the most invites including breakdown of regular, fake, and leaves"
        }
        actions={
          onNavigateToInvites && (
            <button
              type="button"
              onClick={onNavigateToInvites}
              className="px-3 py-1.5 rounded-[10px] border text-xs font-semibold flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95"
              style={{
                borderColor: colors.border,
                color: colors.text,
                background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
              }}
            >
              <span>{isAr ? "عرض كل الأعضاء" : "View All Members"}</span>
              <ArrowUpRight size={14} />
            </button>
          )
        }
      >
        {loading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-14 rounded-xl bg-muted animate-pulse w-full"
              />
            ))}
          </div>
        ) : !data?.leaderboard || data.leaderboard.length === 0 ? (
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
          <div>
            {/* ── Mobile View (< sm): Responsive Cards ── */}
            <div className="block sm:hidden space-y-2.5">
              {data.leaderboard.map((member: MemberInvitePoints, index: number) => (
                <div
                  key={member.userId}
                  className="p-3.5 rounded-xl border flex flex-col gap-2.5"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.01)",
                    borderColor: colors.border,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {getRankBadge(index)}
                      <MemberAvatar member={member} size={36} isDark={isDark} colors={colors} />
                      <div className="min-w-0">
                        <span
                          className="font-bold text-sm block truncate"
                          style={{ color: colors.text }}
                          title={memberName(member)}
                        >
                          {memberName(member)}
                        </span>
                        <span
                          className="text-[10px] font-mono block truncate opacity-80"
                          style={{ color: colors.sub }}
                          title={member.userId}
                        >
                          {member.userId}
                        </span>
                      </div>
                    </div>
                    <span
                      className="px-2.5 py-1 rounded-xl text-xs font-bold font-mono shrink-0 border"
                      style={{
                        background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                        borderColor: colors.border,
                        color: colors.text,
                      }}
                    >
                      {member.net} {isAr ? "صافي" : "net"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t" style={{ borderColor: colors.border }}>
                    <div className="flex items-center gap-2 font-mono font-medium">
                      <span className="text-emerald-500">+{member.regular} {isAr ? "حقيقي" : "reg"}</span>
                      <span>•</span>
                      <span className="text-orange-500">+{member.bonus} {isAr ? "بونص" : "bon"}</span>
                      <span>•</span>
                      <span className="text-rose-500">-{member.leaves} {isAr ? "خروج" : "left"}</span>
                    </div>
                    {member.fake > 0 && (
                      <span className="text-amber-500 font-mono text-[11px]">
                        {member.fake} {isAr ? "وهمي" : "fake"}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* ── Desktop View (>= sm): Spacious Table ── */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left sm:text-right border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs font-bold uppercase tracking-wider"
                    style={{
                      borderColor: colors.border,
                      color: colors.sub,
                    }}
                  >
                    <th className="py-3 px-4 w-14 text-center">#</th>
                    <th className="py-3 px-4">{isAr ? "العضو" : "Member"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "حقيقي" : "Regular"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "إضافي" : "Bonus"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "غادروا" : "Leaves"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "وهمي" : "Fake"}</th>
                    <th className="py-3 px-4 text-center font-black">{isAr ? "الصافي" : "Net Invites"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: colors.border }}>
                  {data.leaderboard.map((member: MemberInvitePoints, index: number) => (
                    <tr
                      key={member.userId}
                      className="transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <td className="py-3.5 px-4 text-center">{getRankBadge(index)}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <MemberAvatar member={member} size={38} isDark={isDark} colors={colors} />
                          <div className="min-w-0">
                            <span
                              className="font-bold text-sm block truncate"
                              style={{ color: colors.text }}
                              title={memberName(member)}
                            >
                              {memberName(member)}
                            </span>
                            <span
                              className="text-[10px] font-mono block truncate opacity-80"
                              style={{ color: colors.sub }}
                              title={member.userId}
                            >
                              {member.userId}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-semibold text-emerald-500 font-mono">
                          +{member.regular}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`font-semibold font-mono ${
                            member.bonus > 0
                              ? "text-orange-500"
                              : member.bonus < 0
                              ? "text-red-500"
                              : "text-muted-foreground"
                          }`}
                        >
                          {member.bonus > 0 ? `+${member.bonus}` : member.bonus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-semibold text-rose-500 font-mono">
                          -{member.leaves}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-semibold text-amber-500 font-mono">
                          {member.fake}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold font-mono border"
                          style={{
                            background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                            borderColor: colors.border,
                            color: colors.text,
                          }}
                        >
                          {member.net}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
