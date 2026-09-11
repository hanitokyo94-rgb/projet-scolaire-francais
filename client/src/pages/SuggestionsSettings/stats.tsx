// stats.tsx — "الإحصائيات" tab of the Suggestions section: live KPIs, status
// distribution donut, 7-day activity bars, top suggesters, the review queue
// (accept/deny straight from the dashboard), and the full management list —
// every suggestion card carries the author's avatar, votes, status badge and
// a detail modal; changing a status here updates Discord in place and the
// audit line lands in the LOG channel (never the suggestions room).
import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search, Check, X, ChevronDown, Inbox, ImageIcon, Hash, MessageSquare, Users, TrendingUp } from "lucide-react";
import { NucleoIcon } from "@/components/sidebar/nucleoIcons";

import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell, PageHeader, SectionCard } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import {
  SUGGESTION_STATUSES,
  type SuggestionStatus,
} from "@shared/config/suggestions-defaults";

/* ── types (mirror of the bot's storage + API payloads) ───────────────── */
interface SuggestionRecord {
  messageId: string;
  id: number;
  threadId: string | null;
  authorId: string;
  authorTag: string;
  avatar: string | null;
  anonymous: boolean;
  content: string;
  imageUrl: string | null;
  status: SuggestionStatus;
  votes: { up: string[]; down: string[] };
  createdAt: string;
}
interface ReviewRecord {
  reviewId: string;
  messageId?: string | null;
  authorId: string;
  authorTag: string;
  avatar: string | null;
  anonymous?: boolean;
  content: string;
  imageUrl: string | null;
  createdAt: string;
}
interface SuggestionsData {
  enabled: boolean;
  counter: number;
  suggestions: SuggestionRecord[];
  reviews: ReviewRecord[];
}
interface StatusColors {
  colors: Record<SuggestionStatus, string>;
}

const STATUS_AR: Record<SuggestionStatus, string> = {
  pending: "قيد الانتظار",
  approved: "مقبول",
  denied: "مرفوض",
  implemented: "منفّذ",
  considering: "قيد الدراسة",
};
const STATUS_EN: Record<SuggestionStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  denied: "Denied",
  implemented: "Implemented",
  considering: "Considering",
};
const STATUS_EMOJI: Record<SuggestionStatus, string> = {
  pending: "⏳",
  approved: "✅",
  denied: "❌",
  implemented: "🚀",
  considering: "🤔",
};
const FALLBACK_COLORS: Record<SuggestionStatus, string> = {
  pending: "#F59E0B",
  approved: "#22C55E",
  denied: "#EF4444",
  implemented: "#8B5CF6",
  considering: "#3B82F6",
};

function avatarFor(rec: { avatar?: string | null; authorTag: string; anonymous?: boolean }) {
  if (rec.anonymous) return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent("مجهول")}`;
  return (
    rec.avatar ||
    `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(rec.authorTag || "member")}`
  );
}

function timeAgo(iso: string, isAr: boolean) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const m = Math.floor(diff / 60e3);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (isAr) {
    if (m < 1) return "الآن";
    if (h < 1) return `قبل ${m} دقيقة`;
    if (d < 1) return `قبل ${h} ساعة`;
    if (d < 30) return `قبل ${d} يوم`;
    return new Date(iso).toLocaleDateString("ar");
  }
  if (m < 1) return "just now";
  if (h < 1) return `${m}m ago`;
  if (d < 1) return `${h}h ago`;
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

/* ── page ─────────────────────────────────────────────────────────────── */

export function SuggestionsOverview() {
  const { guildId } = useParams<{ guildId: string }>();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { colors, isDark } = useAppTheme();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_suggestions");
  const { toast } = useToast();
  const qc = useQueryClient();

  const [filter, setFilter] = useState<"all" | SuggestionStatus>("all");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<SuggestionRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMenuFor, setStatusMenuFor] = useState<string | null>(null);

  const { data: settings } = useQuery<StatusColors>({
    queryKey: [`/api/suggestions/settings/${guildId}`],
    enabled: !!guildId,
    staleTime: 30_000,
  });
  const { data, isLoading, refetch, isRefetching } = useQuery<SuggestionsData>({
    queryKey: [`/api/suggestions/data/${guildId}`],
    enabled: !!guildId,
    refetchInterval: 60_000,
  });

  const statusColor = (s: SuggestionStatus) =>
    settings?.colors?.[s] || FALLBACK_COLORS[s];

  const all = data?.suggestions || [];
  const counts = useMemo(() => {
    const c: Record<SuggestionStatus, number> = {
      pending: 0, approved: 0, denied: 0, implemented: 0, considering: 0,
    };
    for (const s of all) c[s.status] = (c[s.status] || 0) + 1;
    return c;
  }, [all]);

  const weekly = useMemo(() => {
    const days: { label: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - i);
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      const count = all.filter((s) => {
        const t = new Date(s.createdAt).getTime();
        return Number.isFinite(t) && t >= day.getTime() && t < next.getTime();
      }).length;
      days.push({
        label: isAr
          ? day.toLocaleDateString("ar", { weekday: "short" })
          : day.toLocaleDateString("en", { weekday: "short" }),
        count,
      });
    }
    return days;
  }, [all, isAr]);

  const topUsers = useMemo(() => {
    const map = new Map<string, { tag: string; avatar: string | null; count: number; up: number }>();
    for (const s of all) {
      if (s.anonymous) continue;
      const cur = map.get(s.authorId) || { tag: s.authorTag, avatar: s.avatar, count: 0, up: 0 };
      cur.count += 1;
      cur.up += s.votes?.up?.length || 0;
      map.set(s.authorId, cur);
    }
    return [...map.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.count - a.count || b.up - a.up)
      .slice(0, 5);
  }, [all]);

  const filtered = useMemo(() => {
    let list = all;
    if (filter !== "all") list = list.filter((s) => s.status === filter);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.content.toLowerCase().includes(q) ||
          (s.authorTag || "").toLowerCase().includes(q) ||
          String(s.id).includes(q),
      );
    }
    return list;
  }, [all, filter, query]);

  const changeStatus = async (rec: SuggestionRecord, status: SuggestionStatus) => {
    if (readOnly || rec.status === status) return;
    setBusyId(rec.messageId);
    setStatusMenuFor(null);
    try {
      const res = await api.post("/suggestions/status/update", {
        guildId,
        messageId: rec.messageId,
        status,
      });
      const d = res?.data?.discord || {};
      const parts: string[] = [];
      if (d.embedEdited) parts.push(isAr ? "تحديث الرسالة في ديسكورد" : "embed updated");
      if (d.threadLocked) parts.push(isAr ? "قفل الخيط" : "thread locked");
      if (d.dmSent) parts.push(isAr ? "إشعار الخاص" : "DM sent");
      if (d.logged) parts.push(isAr ? "سجل في لوغ" : "logged");
      toast({
        title: isAr
          ? `تم تغيير حالة الاقتراح #${rec.id} إلى ${STATUS_AR[status]}`
          : `Suggestion #${rec.id} → ${STATUS_EN[status]}`,
        description: parts.length
          ? parts.join(isAr ? " • " : " • ")
          : isAr
            ? "تعذر الوصول لديسكورد — الحالة محفوظة في اللوحة"
            : "Discord unreachable — saved in dashboard",
      });
      qc.invalidateQueries({ queryKey: [`/api/suggestions/data/${guildId}`] });
      setDetail((cur) => (cur && cur.messageId === rec.messageId ? { ...cur, status } : cur));
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر تغيير الحالة" : "Failed to change status",
        description: e?.response?.data?.error || undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  const resolveReview = async (reviewId: string, action: "approve" | "deny") => {
    if (readOnly) return;
    setBusyId(reviewId);
    try {
      await api.post("/suggestions/review/resolve", { guildId, reviewId, action });
      toast({
        title: action === "approve"
          ? isAr ? "تم قبول الاقتراح ونشره في ديسكورد" : "Approved & published"
          : isAr ? "تم رفض الاقتراح" : "Review denied",
      });
      qc.invalidateQueries({ queryKey: [`/api/suggestions/data/${guildId}`] });
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر تنفيذ العملية" : "Action failed",
        description: e?.response?.data?.error || undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading) return <PageShell loading />;

  const total = data?.counter || 0;
  const maxDay = Math.max(1, ...weekly.map((w) => w.count));
  const donutSegments = (SUGGESTION_STATUSES as SuggestionStatus[])
    .map((s) => ({ status: s, count: counts[s] || 0, color: statusColor(s) }))
    .filter((x) => x.count > 0);
  const donutTotal = donutSegments.reduce((a, b) => a + b.count, 0);

  const KPIs = [
    { key: "total", label: isAr ? "إجمالي الاقتراحات" : "Total", value: total, icon: "inbox" },
    { key: "pending", label: isAr ? STATUS_AR.pending : STATUS_EN.pending, value: counts.pending, icon: "progress-bar" },
    { key: "approved", label: isAr ? STATUS_AR.approved : STATUS_EN.approved, value: counts.approved, icon: "clipboard-check" },
    { key: "denied", label: isAr ? STATUS_AR.denied : STATUS_EN.denied, value: counts.denied, icon: "tab-close" },
    { key: "implemented", label: isAr ? STATUS_AR.implemented : STATUS_EN.implemented, value: counts.implemented, icon: "rocket" },
  ];

  return (
    <PageShell>
      <PageHeader
        title={isAr ? "إحصائيات الاقتراحات" : "Suggestions Statistics"}
        description={
          isAr
            ? "نظرة حية على الاقتراحات — الإحصائيات، طابور المراجعة، وإدارة الحالات"
            : "Live view of suggestions — stats, review queue and status management"
        }
        actions={
          <button
            type="button"
            onClick={() => refetch()}
            className="h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition-colors hover:brightness-110"
            style={{
              background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            <RefreshCw size={13} className={isRefetching ? "animate-spin" : ""} />
            {isAr ? "تحديث" : "Refresh"}
          </button>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {/* ── KPI row — horizontal swipe rail (drag/swipe right or left) ── */}
      <div
        className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        dir={isAr ? "rtl" : "ltr"}
      >
        {KPIs.map((k) => (
          <div
            key={k.key}
            className="p-4 rounded-2xl relative overflow-hidden shrink-0 w-[46%] sm:w-[220px] snap-start"
            style={{ background: colors.card, border: `1px solid ${colors.border}` }}
          >
            <div className="flex items-center gap-2 mb-2">
              <NucleoIcon name={k.icon} size={20} />
              <span className="text-[11px] font-semibold" style={{ color: colors.sub }}>{k.label}</span>
            </div>
            <div className="text-2xl font-extrabold tabular-nums" style={{ color: colors.text }}>
              {k.value.toLocaleString(isAr ? "ar-EG" : "en-US")}
            </div>
          </div>
        ))}
      </div>

      {/* ── charts row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard
          title={isAr ? "توزيع الحالات" : "Status distribution"}
          description={isAr ? "كل الاقتراحات المنشورة حسب الحالة الحالية" : "Published suggestions by current status"}
        >
          {donutTotal === 0 ? (
            <EmptyHint isAr={isAr} colors={colors} />
          ) : (
            <div className="flex items-center gap-6 flex-wrap">
              <Donut segments={donutSegments} total={donutTotal} size={132} />
              <div className="space-y-2 min-w-[140px]">
                {donutSegments.map((s) => (
                  <div key={s.status} className="flex items-center gap-2 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                    <span className="flex-1" style={{ color: colors.text }}>
                      {STATUS_EMOJI[s.status]} {isAr ? STATUS_AR[s.status] : STATUS_EN[s.status]}
                    </span>
                    <span className="font-bold tabular-nums" style={{ color: colors.sub }}>{s.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title={isAr ? "النشاط الأسبوعي" : "Weekly activity"}
          description={isAr ? "الاقتراحات المقدمة خلال آخر 7 أيام" : "Submissions over the last 7 days"}
        >
          <div className="flex items-end justify-between gap-2 h-[132px] pt-2" dir="ltr">
            {weekly.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] font-bold tabular-nums" style={{ color: d.count ? colors.text : colors.sub }}>
                  {d.count || ""}
                </span>
                <div
                  className="w-full max-w-[26px] rounded-t-lg transition-all"
                  style={{
                    height: `${(d.count / maxDay) * 82}%`,
                    minHeight: d.count ? 6 : 3,
                    background: d.count
                      ? isDark
                        ? "linear-gradient(180deg,rgba(255,255,255,0.85),rgba(255,255,255,0.35))"
                        : "linear-gradient(180deg,rgba(0,0,0,0.72),rgba(0,0,0,0.28))"
                      : isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)",
                  }}
                />
                <span className="text-[10px] font-medium" style={{ color: colors.sub }}>{d.label}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* ── top suggesters ── */}
      {topUsers.length > 0 && (
        <SectionCard
          title={isAr ? "أكثر الأعضاء اقتراحاً" : "Top suggesters"}
          description={isAr ? "الأعضاء الأكثر نشاطاً في نظام الاقتراحات" : "Most active members in the suggestion system"}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {topUsers.map((u, i) => (
              <div
                key={u.id}
                className="flex items-center gap-3 p-3 rounded-xl"
                style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
              >
                <div className="relative shrink-0">
                  <img
                    src={u.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.tag)}`}
                    alt={u.tag}
                    className="w-9 h-9 rounded-full object-cover"
                    style={{ border: `2px solid ${i === 0 ? (isDark ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.65)") : colors.border}` }}
                    loading="lazy"
                  />
                  <span
                    className="absolute -top-1.5 -inline-end-1 w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center text-white"
                    style={{ background: isDark ? ["rgba(255,255,255,0.55)", "rgba(255,255,255,0.30)", "rgba(255,255,255,0.18)", "rgba(255,255,255,0.12)", "rgba(255,255,255,0.12)"][i] : ["rgba(0,0,0,0.62)", "rgba(0,0,0,0.40)", "rgba(0,0,0,0.26)", "rgba(0,0,0,0.16)", "rgba(0,0,0,0.16)"][i], insetInlineEnd: -6 }}
                  >
                    {i + 1}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: colors.text }}>{u.tag}</div>
                  <div className="text-[10px]" style={{ color: colors.sub }}>
                    {isAr ? `${u.count} اقتراح • ${u.up} 👍` : `${u.count} suggestions • ${u.up} 👍`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* ── review queue ── */}
      {(data?.reviews?.length || 0) > 0 && (
        <SectionCard
          title={isAr ? "طابور المراجعة" : "Review queue"}
          description={isAr ? "اقتراحات بانتظار موافقة الفريق — اقبل أو ارفض مباشرة من هنا" : "Suggestions awaiting staff review — accept or deny right here"}
          icon={<NucleoIcon name="inbox" size={18} />}
        >
          <div className="space-y-3">
            {data!.reviews.map((r) => (
              <div
                key={r.reviewId}
                className="p-3.5 rounded-xl flex items-start gap-3 flex-wrap"
                style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px dashed ${colors.border}` }}
              >
                <img
                  src={avatarFor(r)}
                  alt={r.authorTag}
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                  loading="lazy"
                />
                <div className="flex-1 min-w-[180px]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: colors.text }}>{r.authorTag}</span>
                    <span className="text-[10px]" style={{ color: colors.sub }}>{timeAgo(r.createdAt, isAr)}</span>
                  </div>
                  <p className="text-xs mt-1 line-clamp-2" style={{ color: colors.sub }}>{r.content}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={readOnly || busyId === r.reviewId}
                    onClick={() => resolveReview(r.reviewId, "approve")}
                    className="h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1 text-white transition-colors disabled:opacity-40"
                    style={{ background: "#16A34A" }}
                  >
                    <Check size={12} />
                    {isAr ? "قبول ونشر" : "Approve"}
                  </button>
                  <button
                    type="button"
                    disabled={readOnly || busyId === r.reviewId}
                    onClick={() => resolveReview(r.reviewId, "deny")}
                    className="h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-40"
                    style={{ background: isDark ? "rgba(239,68,68,0.12)" : "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.4)", color: "#EF4444" }}
                  >
                    <X size={12} />
                    {isAr ? "رفض" : "Deny"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* ── management list ── */}
      <SectionCard
        title={isAr ? "إدارة الاقتراحات" : "Manage suggestions"}
        description={isAr ? "اقبل، ارفض، أو غيّر حالة أي اقتراح — التغيير يصل لديسكورد ويُسجّل في اللوغ" : "Accept, deny or re-status any suggestion — changes reach Discord and land in the log channel"}
        icon={<NucleoIcon name="msgs" size={18} />}
      >
        {/* filter row */}
        <div className="flex items-center gap-2 flex-wrap mb-4">
          <div className="inline-flex rounded-xl p-1 gap-1 flex-wrap" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.045)", border: `1px solid ${colors.border}` }}>
            {([["all", isAr ? "الكل" : "All"] as const, ...SUGGESTION_STATUSES.map((s) => [s, isAr ? STATUS_AR[s] : STATUS_EN[s]] as const)]).map(
              ([key, label]) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key as any)}
                    className="h-8 px-3 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5"
                    style={
                      active
                        ? { background: colors.card, color: colors.text, border: `1px solid ${colors.border}`, boxShadow: "0 1px 4px rgba(0,0,0,0.18)" }
                        : { color: colors.sub, border: "1px solid transparent" }
                    }
                  >
                    {key !== "all" && (
                      <span className="w-2 h-2 rounded-full" style={{ background: statusColor(key as SuggestionStatus) }} />
                    )}
                    {label}
                  </button>
                );
              },
            )}
          </div>
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search size={13} className="absolute top-1/2 -translate-y-1/2 start-3" style={{ color: colors.sub }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? "ابحث بالنص أو العضو أو الرقم…" : "Search text, member or #…"}
              className="h-9 w-full rounded-xl ps-9 pe-3 text-xs outline-none transition-colors focus:border-slate-400/60"
              style={{
                background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center">
            <NucleoIcon name="inbox" size={30} className="mx-auto mb-2 opacity-40" style={{ color: colors.sub }} />
            <p className="text-xs font-medium" style={{ color: colors.sub }}>
              {isAr ? "لا توجد اقتراحات — اجعل الأعضاء يرسلون في قناة الاقتراحات!" : "No suggestions yet — members can post in the suggestions channel!"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((rec) => (
              <div
                key={rec.messageId}
                className="p-3.5 rounded-xl transition-colors"
                style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
              >
                <div className="flex items-start gap-3">
                  <img
                    src={avatarFor(rec)}
                    alt={rec.authorTag}
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                    loading="lazy"
                    style={{ border: `2px solid ${statusColor(rec.status)}55` }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold" style={{ color: colors.text }}>
                        {rec.anonymous ? (isAr ? "اقتراح مجهول" : "Anonymous") : rec.authorTag}
                      </span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1"
                        style={{ background: `${statusColor(rec.status)}1f`, color: statusColor(rec.status), border: `1px solid ${statusColor(rec.status)}55` }}
                      >
                        {STATUS_EMOJI[rec.status]} {isAr ? STATUS_AR[rec.status] : STATUS_EN[rec.status]}
                      </span>
                      <span className="text-[10px] tabular-nums" style={{ color: colors.sub }}>#{rec.id}</span>
                      <span className="text-[10px]" style={{ color: colors.sub }}>{timeAgo(rec.createdAt, isAr)}</span>
                    </div>
                    <p className="text-xs mt-1.5 line-clamp-2 leading-relaxed" style={{ color: colors.sub }}>{rec.content}</p>
                    <div className="flex items-center gap-3 mt-2 flex-wrap">
                      <span className="text-[10px] font-bold tabular-nums" style={{ color: "#22C55E" }}>👍 {rec.votes?.up?.length || 0}</span>
                      <span className="text-[10px] font-bold tabular-nums" style={{ color: "#EF4444" }}>👎 {rec.votes?.down?.length || 0}</span>
                      {rec.imageUrl && (
                        <span className="text-[10px] flex items-center gap-1" style={{ color: colors.sub }}>
                          <ImageIcon size={10} /> {isAr ? "مرفقة" : "image"}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 relative">
                    <button
                      type="button"
                      disabled={readOnly || busyId === rec.messageId}
                      onClick={() => setStatusMenuFor(statusMenuFor === rec.messageId ? null : rec.messageId)}
                      className="h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors hover:brightness-110 disabled:opacity-40"
                      style={{
                        background: `${statusColor(rec.status)}1a`,
                        border: `1px solid ${statusColor(rec.status)}66`,
                        color: statusColor(rec.status),
                      }}
                    >
                      {isAr ? "تغيير الحالة" : "Set status"}
                      <ChevronDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetail(rec)}
                      className="h-8 px-3 rounded-lg text-xs font-semibold transition-colors hover:brightness-110"
                      style={{
                        background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                        border: `1px solid ${colors.border}`,
                        color: colors.text,
                      }}
                    >
                      {isAr ? "التفاصيل" : "Details"}
                    </button>

                    {/* status dropdown */}
                    {statusMenuFor === rec.messageId && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setStatusMenuFor(null)} />
                        <div
                          className="absolute z-50 top-10 end-0 w-44 p-1.5 rounded-xl shadow-2xl space-y-0.5"
                          style={{ background: isDark ? "#1B1C1F" : "#ffffff", border: `1px solid ${colors.border}` }}
                        >
                          {SUGGESTION_STATUSES.map((s) => (
                            <button
                              key={s}
                              type="button"
                              disabled={busyId === rec.messageId}
                              onClick={() => changeStatus(rec, s)}
                              className="w-full h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors hover:bg-white/10 disabled:opacity-40 text-start"
                              style={{ color: colors.text, background: rec.status === s ? `${statusColor(s)}14` : "transparent" }}
                            >
                              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: statusColor(s) }} />
                              {STATUS_EMOJI[s]} {isAr ? STATUS_AR[s] : STATUS_EN[s]}
                              {rec.status === s && <Check size={11} className="ms-auto" style={{ color: statusColor(s) }} />}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* ── detail modal ── */}
      {detail && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={() => setDetail(null)} />
          <div
            className="relative w-full max-w-lg max-h-[86vh] overflow-y-auto p-5 rounded-2xl shadow-2xl space-y-4"
            style={{ background: isDark ? "#17181B" : "#ffffff", border: `1px solid ${colors.border}` }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={avatarFor(detail)}
                  alt={detail.authorTag}
                  className="w-12 h-12 rounded-full object-cover"
                  style={{ border: `2px solid ${statusColor(detail.status)}` }}
                />
                <div>
                  <div className="text-sm font-extrabold" style={{ color: colors.text }}>
                    {isAr ? `اقتراح #${detail.id}` : `Suggestion #${detail.id}`}
                  </div>
                  <div className="text-[11px]" style={{ color: colors.sub }}>
                    {detail.anonymous ? (isAr ? "بواسطة مجهول" : "by anonymous") : `${isAr ? "بواسطة" : "by"} ${detail.authorTag}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-white/10"
                style={{ border: `1px solid ${colors.border}`, color: colors.sub }}
                aria-label={isAr ? "إغلاق" : "Close"}
              >
                <X size={14} />
              </button>
            </div>

            <div
              className="p-3.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap"
              style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", color: colors.text, border: `1px solid ${colors.border}` }}
            >
              {detail.content}
            </div>

            {detail.imageUrl && (
              <img
                src={detail.imageUrl}
                alt="attachment"
                className="w-full max-h-56 object-contain rounded-xl"
                style={{ border: `1px solid ${colors.border}` }}
                loading="lazy"
              />
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <DetailCell label={isAr ? "الأصوات المؤيدة" : "Upvotes"} value={`👍 ${detail.votes?.up?.length || 0}`} colors={colors} />
              <DetailCell label={isAr ? "الأصوات المعارضة" : "Downvotes"} value={`👎 ${detail.votes?.down?.length || 0}`} colors={colors} />
              <DetailCell label={isAr ? "تاريخ التقديم" : "Submitted"} value={new Date(detail.createdAt).toLocaleString(isAr ? "ar" : "en")} colors={colors} />
              <DetailCell label={isAr ? "معرف الرسالة" : "Message ID"} value={detail.messageId} mono colors={colors} />
              <DetailCell label={isAr ? "معرف العضو" : "Member ID"} value={detail.anonymous ? "—" : detail.authorId} mono colors={colors} />
              <DetailCell label={isAr ? "خيط النقاش" : "Thread"} value={detail.threadId ? (isAr ? "مفعّل" : "created") : isAr ? "لا يوجد" : "none"} colors={colors} />
            </div>

            <div>
              <div className="text-xs font-bold mb-2" style={{ color: colors.text }}>
                {isAr ? "تغيير الحالة — يُحدَّث الاقتراح في ديسكورد ويُسجَّل في اللوغ" : "Change status — updates Discord and logs the audit"}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SUGGESTION_STATUSES.map((s) => {
                  const active = detail.status === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={readOnly || busyId === detail.messageId}
                      onClick={() => changeStatus(detail, s)}
                      className="h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                      style={{
                        background: active ? statusColor(s) : `${statusColor(s)}14`,
                        color: active ? "#fff" : statusColor(s),
                        border: `1px solid ${statusColor(s)}66`,
                      }}
                    >
                      {STATUS_EMOJI[s]} {isAr ? STATUS_AR[s] : STATUS_EN[s]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

function DetailCell({ label, value, colors, mono }: { label: string; value: string; colors: any; mono?: boolean }) {
  return (
    <div className="p-2.5 rounded-xl min-w-0" style={{ background: "rgba(128,128,128,0.08)", border: "1px solid rgba(128,128,128,0.15)" }}>
      <div className="text-[10px] font-semibold mb-0.5" style={{ color: colors.sub }}>{label}</div>
      <div className={`text-[11px] font-bold truncate ${mono ? "font-mono" : ""}`} dir={mono ? "ltr" : undefined} style={{ color: colors.text }}>
        {value}
      </div>
    </div>
  );
}

function EmptyHint({ isAr, colors }: { isAr: boolean; colors: any }) {
  return (
    <div className="py-8 text-center">
      <NucleoIcon name="users" size={28} className="mx-auto mb-2 opacity-40" style={{ color: colors.sub }} />
      <p className="text-xs" style={{ color: colors.sub }}>
        {isAr ? "لا توجد اقتراحات منشورة بعد" : "No published suggestions yet"}
      </p>
    </div>
  );
}

/* SVG donut — hand-rolled, no deps */
function Donut({ segments, total, size }: { segments: { status: string; count: number; color: string }[]; total: number; size: number }) {
  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox="0 0 132 132" className="shrink-0">
      <circle cx="66" cy="66" r={R} fill="none" stroke="rgba(128,128,128,0.15)" strokeWidth="15" />
      {segments.map((s) => {
        const frac = s.count / total;
        const dash = frac * C;
        const el = (
          <circle
            key={s.status}
            cx="66"
            cy="66"
            r={R}
            fill="none"
            stroke={s.color}
            strokeWidth="15"
            strokeDasharray={`${dash} ${C - dash}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 66 66)"
            strokeLinecap="butt"
          />
        );
        offset += dash;
        return el;
      })}
      <text x="66" y="62" textAnchor="middle" fontSize="22" fontWeight="800" fill="currentColor" className="tabular-nums">
        {total}
      </text>
      <text x="66" y="80" textAnchor="middle" fontSize="10" fill="rgba(128,128,128,0.9)">
        اقتراح
      </text>
    </svg>
  );
}
