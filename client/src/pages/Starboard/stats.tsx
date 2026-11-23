// Starboard Overview — live statistics tab, mirroring the Tickets overview
// design language: horizontal swipeable stat cards (snap scroll), then a
// 2-column analytics grid (bar chart of top messages + leaderboard list).
// Data comes from GET /api/servers/:guildId/starboard/stats which reads the
// bot's "starboard" jsonDocumentRepo namespace.
import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { motion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Star, Users, MessagesSquare, Trophy, ExternalLink, BarChart3, Sparkles } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

import { api } from "@/lib/api";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell, PageHeader } from "@/components/dashboard";

/* ── types (mirror of the bot's storage + API payloads) ───────────────── */
interface StarRecord {
  messageId: string;
  channelId?: string | null;
  guildId?: string | null;
  authorId?: string | null;
  authorTag?: string | null;
  avatar?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  cardId?: string | null;
  stars?: number;
  starredAt?: string | null;
  updatedAt?: string | null;
}
interface StarboardStats {
  total: number;
  totalStars: number;
  uniqueAuthors: number;
  top: StarRecord[];
}

/* ── i18n ─────────────────────────────────────────────────────────────── */

const T = {
  ar: {
    title: "لوحة النجوم",
    desc: "أكثر رسائل السيرفر تميّزاً — تحديث حي من ديسكورد",
    refresh: "تحديث",
    totalMessages: "رسالة مميزة",
    totalStars: "إجمالي النجوم",
    uniqueAuthors: "أعضاء مميزون",
    avgStars: "متوسط النجوم",
    chartTitle: "أعلى الرسائل نجماً",
    chartDesc: "توزيع النجوم على أكثر الرسائل تميّزاً",
    leaderboard: "أبرز الرسائل",
    leaderboardDesc: "أعلى 10 رسائل حسب عدد النجوم",
    empty: "لا توجد رسائل مميزة بعد",
    emptyHint: "فعّل النظام من الإعدادات وحدد قناة النجوم — ستظهر الرسائل هنا تلقائياً عند بلوغها الحد المطلوب",
    goToSettings: "الذهاب للإعدادات",
    stars: "نجمة",
    unknownAuthor: "عضو",
    jumpTo: "فتح الرسالة",
    noChart: "لا توجد بيانات كافية للرسم بعد",
  },
  en: {
    title: "Starboard",
    desc: "The server's most-starred messages — live from Discord",
    refresh: "Refresh",
    totalMessages: "Starred messages",
    totalStars: "Total stars",
    uniqueAuthors: "Unique authors",
    avgStars: "Avg. stars",
    chartTitle: "Most-starred messages",
    chartDesc: "Star distribution across top messages",
    leaderboard: "Top messages",
    leaderboardDesc: "Top 10 messages by star count",
    empty: "No starred messages yet",
    emptyHint: "Enable the system in Settings and pick a starboard channel — messages will appear here once they reach the threshold",
    goToSettings: "Go to Settings",
    stars: "stars",
    unknownAuthor: "Member",
    jumpTo: "Open message",
    noChart: "Not enough data to chart yet",
  },
} as const;

type Lang = keyof typeof T;

/* ── helpers ──────────────────────────────────────────────────────────── */

function avatarFor(rec: StarRecord) {
  return (
    rec.avatar ||
    `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(rec.authorTag || "member")}`
  );
}

function timeAgo(iso: string | null | undefined, isAr: boolean) {
  const t = new Date(iso ?? "").getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return isAr ? "الآن" : "now";
  if (mins < 60) return isAr ? `قبل ${mins} د` : `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return isAr ? `قبل ${hours} س` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return isAr ? `قبل ${days} ي` : `${days}d ago`;
  const months = Math.floor(days / 30);
  return isAr ? `قبل ${months} شهر` : `${months}mo ago`;
}

const RANK_COLORS = ["#FACC15", "#C0C0C0", "#CD7F32"]; // gold, silver, bronze
const CHART_COLORS = ["#FACC15", "#F97316", "#38BDF8", "#A78BFA", "#34D399", "#F472B6", "#FB923C", "#60A5FA"];

/* ── page ─────────────────────────────────────────────────────────────── */

export function StarboardOverview() {
  const { guildId } = useParams<{ guildId: string }>();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const t = (T as unknown as Record<string, (typeof T)["en"]>)[lang] ?? T.en;
  const { colors, isDark } = useAppTheme();
  const { canView } = usePermissions(guildId);
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const { data, isLoading } = useQuery<{ ok: boolean; stats: StarboardStats }>({
    queryKey: ["starboard-stats", guildId],
    enabled: Boolean(guildId) && canView("manage_suggestions"),
    queryFn: async () => (await api.get(`/servers/${guildId}/starboard/stats`)).data,
    refetchInterval: 30_000,
  });

  const stats = data?.stats;
  const top = useMemo(() => stats?.top ?? [], [stats]);

  const avgStars = useMemo(() => {
    if (!stats || stats.total === 0) return 0;
    return Math.round((stats.totalStars / stats.total) * 10) / 10;
  }, [stats]);

  const barData = useMemo(() => {
    return top.slice(0, 8).map((rec) => ({
      name: rec.authorTag?.split(" ")[0] || `#${(rec.authorId || "").slice(-4)}`,
      stars: Number(rec.stars) || 0,
      rec,
    }));
  }, [top]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["starboard-stats", guildId] });
    } finally {
      setRefreshing(false);
    }
  };

  if (isLoading) return <PageShell loading />;

  const statCards = [
    {
      icon: <MessagesSquare className="w-5 h-5" />,
      label: t.totalMessages,
      value: (stats?.total ?? 0).toLocaleString(),
      color: "#FACC15",
    },
    {
      icon: <Star className="w-5 h-5" />,
      label: t.totalStars,
      value: (stats?.totalStars ?? 0).toLocaleString(),
      color: "#F97316",
    },
    {
      icon: <Users className="w-5 h-5" />,
      label: t.uniqueAuthors,
      value: (stats?.uniqueAuthors ?? 0).toLocaleString(),
      color: "#38BDF8",
    },
    {
      icon: <Sparkles className="w-5 h-5" />,
      label: t.avgStars,
      value: avgStars.toLocaleString(),
      color: "#A78BFA",
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title={t.title}
        description={t.desc}
        actions={
          <button
            onClick={refresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold transition-all hover:opacity-80 disabled:opacity-50"
            style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", color: colors.text, border: `1px solid ${colors.border}` }}
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            {t.refresh}
          </button>
        }
      />

      {!stats || top.length === 0 ? (
        /* ── empty state ── */
        <div className="flex flex-col items-center justify-center py-16 text-center gap-3 rounded-2xl"
          style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", border: `1px solid ${colors.border}` }}>
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center"
            style={{ background: isDark ? "rgba(250,204,21,0.08)" : "rgba(250,204,21,0.12)" }}
          >
            <Star size={28} style={{ color: "#FACC15" }} />
          </div>
          <div className="font-bold" style={{ color: colors.text }}>{t.empty}</div>
          <div className="text-sm max-w-md" style={{ color: colors.sub }}>{t.emptyHint}</div>
          <a
            href={`/dashboard/${guildId}/starboard?tab=settings`}
            className="mt-2 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-80"
            style={{ background: "#FACC15" }}
          >
            {t.goToSettings}
          </a>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-6 w-full"
        >
          {/* ── Horizontal swipeable stat cards — finger-swipeable (snap scroll),
              same pattern as the Tickets overview ── */}
          <div
            className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 -mx-1 px-1 snap-x snap-mandatory"
            style={{ scrollbarWidth: "thin" }}
          >
            {statCards.map((item, i) => (
              <div
                key={i}
                className="snap-start shrink-0 w-[62%] sm:w-[240px] p-4 sm:p-5 rounded-2xl flex items-center gap-3.5 transition-all"
                style={{
                  background: colors.card,
                  border: `1px solid ${colors.border}`,
                }}
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ color: item.color, background: `${item.color}1f` }}
                >
                  {item.icon}
                </div>
                <div className={`min-w-0 ${isAr ? "text-right" : "text-left"}`}>
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight leading-none tabular-nums" style={{ color: colors.text }}>
                    {item.value}
                  </p>
                  <p className="text-xs mt-1 truncate font-medium" style={{ color: colors.sub }}>
                    {item.label}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* ── Analytics: 2-column on desktop, stacked on mobile ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Star distribution chart */}
            <div
              className="p-5 sm:p-6 rounded-2xl flex flex-col justify-between"
              style={{ background: colors.card, border: `1px solid ${colors.border}` }}
            >
              <div className="space-y-1">
                <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                  <BarChart3 className="w-4 h-4 shrink-0" style={{ color: "#F97316" }} />
                  <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
                    {t.chartTitle}
                  </h3>
                </div>
                <p className={`text-xs ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
                  {t.chartDesc}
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
                        reversed={isAr}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: colors.sub }}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                        orientation={isAr ? "right" : "left"}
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
                      <Bar dataKey="stars" radius={[6, 6, 0, 0]}>
                        {barData.map((_, index: number) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-12">
                    <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-40" style={{ color: colors.sub }} />
                    <p className="text-xs" style={{ color: colors.sub }}>
                      {t.noChart}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Top messages leaderboard */}
            <div
              className="p-5 sm:p-6 rounded-2xl flex flex-col justify-between"
              style={{ background: colors.card, border: `1px solid ${colors.border}` }}
            >
              <div className="space-y-1">
                <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                  <Trophy className="w-4 h-4 shrink-0" style={{ color: "#FACC15" }} />
                  <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
                    {t.leaderboard}
                  </h3>
                </div>
                <p className={`text-xs ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
                  {t.leaderboardDesc}
                </p>
              </div>

              <div className="mt-4 space-y-2.5 flex-1 overflow-y-auto max-h-[260px] pr-1">
                {top.map((rec, i) => {
                  const stars = Number(rec.stars) || 0;
                  const rankColor = RANK_COLORS[i] ?? colors.sub;
                  return (
                    <div
                      key={rec.messageId}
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
                            src={avatarFor(rec)}
                            alt={rec.authorTag || ""}
                            className="w-8 h-8 rounded-full object-cover"
                            onError={(e) => {
                              (e.target as any).src = `https://cdn.discordapp.com/embed/avatars/${
                                rec.authorId ? Number(BigInt(rec.authorId) % BigInt(5)) : 0
                              }.png`;
                            }}
                          />
                          {i < 3 && (
                            <div
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold shadow-sm"
                              style={{
                                background: i === 0 ? "#FACC15" : i === 1 ? "#C0C0C0" : "#CD7F32",
                                color: "#1c1917",
                              }}
                            >
                              {i + 1}
                            </div>
                          )}
                        </div>

                        <div className={`min-w-0 ${isAr ? "text-right" : "text-left"}`}>
                          <p className="text-xs font-semibold truncate" style={{ color: colors.text }}>
                            {rec.authorTag || t.unknownAuthor}
                          </p>
                          <p className="text-[10px] truncate" style={{ color: colors.sub }}>
                            {rec.content || timeAgo(rec.starredAt, isAr) || "—"}
                          </p>
                        </div>
                      </div>

                      <div className={`flex items-center gap-1.5 shrink-0 ${isAr ? "flex-row-reverse" : ""}`}>
                        {/* Stars pill */}
                        <div
                          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold"
                          style={{
                            background: "rgba(250, 204, 21, 0.12)",
                            color: "#FACC15",
                            border: "1px solid rgba(250, 204, 21, 0.2)",
                          }}
                        >
                          <Star className="w-3 h-3" fill="#FACC15" />
                          <span className="tabular-nums">{stars}</span>
                        </div>
                        {/* jump link */}
                        {rec.guildId && rec.channelId && (
                          <a
                            href={`https://discord.com/channels/${rec.guildId}/${rec.channelId}/${rec.messageId}`}
                            target="_blank"
                            rel="noreferrer"
                            title={t.jumpTo}
                            className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors hover:bg-white/10"
                            style={{ color: colors.sub }}
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </PageShell>
  );
}
