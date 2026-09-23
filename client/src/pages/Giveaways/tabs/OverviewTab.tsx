import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw,
  Plus,
  Trophy,
  Gift,
  Clock,
  Users,
  Sparkles,
  Trash2,
  Dice5,
  CheckCircle,
  Hash,
  AlertCircle,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useAppTheme } from "@/lib/use-app-theme";
import { SectionCard } from "@/components/dashboard";
import { NucleoIcon } from "@/components/sidebar/nucleoIcons";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import type { GiveawayRecord, GiveawaySettings } from "@shared/config/giveaways-defaults";

interface GiveawaysDataResponse {
  enabled: boolean;
  settings: GiveawaySettings;
  active: GiveawayRecord[];
  ended: GiveawayRecord[];
  stats: {
    total: number;
    active: number;
    ended: number;
    winners: number;
  };
}

export function OverviewTab({
  guildId,
  readOnly,
}: {
  guildId: string;
  readOnly: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { toast } = useToast();
  const qc = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Form state for creating a giveaway
  const [formPrize, setFormPrize] = useState("");
  const [formChannel, setFormChannel] = useState<string>("");
  const [formDurationMinutes, setFormDurationMinutes] = useState(60);
  const [formWinnersCount, setFormWinnersCount] = useState(1);
  const [formRequiredRole, setFormRequiredRole] = useState<string>("");
  const [formEntryMode, setFormEntryMode] = useState<"reaction" | "button" | "both">("reaction");
  const [formMinInvites, setFormMinInvites] = useState(0);
  const [formMinAccountAgeDays, setFormMinAccountAgeDays] = useState(0);
  const [formMinServerDays, setFormMinServerDays] = useState(0);
  const [formAutoReroll, setFormAutoReroll] = useState(true);

  const { channels: allChannels, roles } = useGuildData(guildId);

  const channelOptions = useMemo<SelectOption[]>(
    () =>
      allChannels
        .filter((c) => [0, 5].includes(Number(c.type)))
        .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [allChannels],
  );

  const roleOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: isAr ? "الجميع (بدون قيد)" : "Everyone (No restriction)" },
      ...roles.map((r) => ({ value: r.id, label: `@${r.name}` })),
    ],
    [roles, isAr],
  );

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<GiveawaysDataResponse>({
    queryKey: [`/api/giveaways/data/${guildId}`],
    queryFn: async () => {
      const res = await api.get(`/giveaways/data/${guildId}`);
      return res.data;
    },
    enabled: Boolean(guildId),
    refetchInterval: 15_000,
  });

  // Default the create-form entry mode from the guild's SetupTab defaults
  // (previously hardcoded to "reaction", ignoring the "Button only" setting).
  useEffect(() => {
    const mode = (data as any)?.settings?.defaults?.entryMode;
    if (mode === "button" || mode === "both" || mode === "reaction") setFormEntryMode(mode);
  }, [(data as any)?.settings?.defaults?.entryMode]);

  const handleStartGiveaway = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !formPrize.trim()) return;

    const channelId = formChannel || data?.settings?.channels?.giveaway || channelOptions[0]?.value;
    if (!channelId) {
      toast({
        variant: "destructive",
        title: isAr ? "تنبيه" : "Notice",
        description: isAr ? "يرجى تحديد قناة لنشر السحب" : "Please select a channel for the giveaway",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post("/giveaways/start", {
        guildId,
        channelId,
        prize: formPrize.trim(),
        durationMinutes: Number(formDurationMinutes) || 60,
        winnersCount: Number(formWinnersCount) || 1,
        requiredRoleId: formRequiredRole || null,
        entryMode: formEntryMode,
        requirements: {
          minInvites: Number(formMinInvites) || 0,
          minAccountAgeDays: Number(formMinAccountAgeDays) || 0,
          minServerDays: Number(formMinServerDays) || 0,
          requiredRoleId: formRequiredRole || null,
        },
        autoRerollIneligible: formAutoReroll,
      });

      toast({
        title: isAr ? "تم بدء السحب بنجاح! 🎉" : "Giveaway started successfully! 🎉",
        description: isAr
          ? `تم نشر السحب على "${formPrize}" في القناة المحددة.`
          : `Giveaway for "${formPrize}" has been posted.`,
      });

      setCreateOpen(false);
      setFormPrize("");
      setFormMinInvites(0);
      setFormMinAccountAgeDays(0);
      setFormMinServerDays(0);
      setFormAutoReroll(true);
      qc.invalidateQueries({ queryKey: [`/api/giveaways/data/${guildId}`] });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "فشل بدء السحب" : "Failed to start giveaway",
        description: err?.response?.data?.error || err?.message || "Error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEndEarly = async (messageId: string) => {
    if (readOnly) return;
    setBusyActionId(messageId);
    try {
      const res = await api.post("/giveaways/end", { guildId, messageId });
      const winners = res.data?.winners || [];
      toast({
        title: isAr ? "تم إنهاء السحب واختيار الفائزين! 🏆" : "Giveaway ended and winners picked! 🏆",
        description: winners.length > 0
          ? isAr
            ? `الفائزون: ${winners.map((w: any) => w.username).join(", ")}`
            : `Winners: ${winners.map((w: any) => w.username).join(", ")}`
          : isAr ? "لم يشارك أحد في السحب." : "No entries found.",
      });
      qc.invalidateQueries({ queryKey: [`/api/giveaways/data/${guildId}`] });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "حدث خطأ" : "Error",
        description: err?.response?.data?.error || err?.message,
      });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleReroll = async (messageId: string) => {
    if (readOnly) return;
    setBusyActionId(`reroll_${messageId}`);
    try {
      const res = await api.post("/giveaways/reroll", { guildId, messageId });
      const newWinner = res.data?.newWinner;
      toast({
        title: isAr ? "تمت إعادة السحب! 🎲" : "Giveaway rerolled! 🎲",
        description: newWinner
          ? isAr
            ? `الفائز الجديد: ${newWinner.username}`
            : `New winner: ${newWinner.username}`
          : isAr ? "تم اختيار فائز جديد" : "New winner picked",
      });
      qc.invalidateQueries({ queryKey: [`/api/giveaways/data/${guildId}`] });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذرت إعادة السحب" : "Reroll failed",
        description: err?.response?.data?.error || err?.message,
      });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (readOnly) return;
    const confirmText = isAr
      ? "هل أنت متأكد من حذف هذا السحب ورسالته من الديسكورد؟"
      : "Are you sure you want to delete this giveaway and its message from Discord?";
    if (!window.confirm(confirmText)) return;

    setBusyActionId(`del_${messageId}`);
    try {
      await api.delete(`/giveaways/${guildId}/${messageId}`);
      toast({
        title: isAr ? "تم حذف السحب" : "Giveaway deleted",
      });
      qc.invalidateQueries({ queryKey: [`/api/giveaways/data/${guildId}`] });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "حدث خطأ أثناء الحذف" : "Delete failed",
        description: err?.response?.data?.error || err?.message,
      });
    } finally {
      setBusyActionId(null);
    }
  };

  const stats = data?.stats || { total: 0, active: 0, ended: 0, winners: 0 };

  const KPIs = [
    {
      key: "total",
      label: isAr ? "إجمالي السحوبات" : "Total Giveaways",
      value: stats.total,
      icon: "award",
      color: "#5865F2",
    },
    {
      key: "active",
      label: isAr ? "السحوبات النشطة" : "Active Giveaways",
      value: stats.active,
      icon: "flame",
      color: "#F59E0B",
    },
    {
      key: "ended",
      label: isAr ? "السحوبات المنتهية" : "Ended Draws",
      value: stats.ended,
      icon: "clipboard-check",
      color: "#10B981",
    },
    {
      key: "winners",
      label: isAr ? "إجمالي الفائزين" : "Total Winners",
      value: stats.winners,
      icon: "star",
      color: "#8B5CF6",
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Top Action & Refresh Header ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold" style={{ color: colors.text }}>
            {isAr ? "نظرة عامة على السحوبات" : "Giveaways Overview"}
          </h2>
          <p className="text-xs font-medium mt-0.5" style={{ color: colors.sub }}>
            {isAr
              ? "متابعة السحوبات النشطة، إدارة المشتركين، وإجراء السحوبات مباشرة"
              : "Monitor active giveaways, manage participants, and draw winners directly"}
          </p>
        </div>

        <div className="flex items-center gap-2">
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

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                setFormChannel(data?.settings?.channels?.giveaway || channelOptions[0]?.value || "");
                setFormDurationMinutes(data?.settings?.defaults?.durationMinutes || 60);
                setFormWinnersCount(data?.settings?.defaults?.winnersCount || 1);
                setCreateOpen(true);
              }}
              className="h-9 px-4 rounded-xl flex items-center gap-1.5 text-xs font-bold text-white transition-all hover:scale-[1.02] active:scale-[0.98] shadow-sm"
              style={{ background: "#5865F2" }}
            >
              <Plus size={15} />
              {isAr ? "بدء سحب جديد" : "Start Giveaway"}
            </button>
          )}
        </div>
      </div>

      {/* ── KPI Grid ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" dir={isAr ? "rtl" : "ltr"}>
        {KPIs.map((k) => (
          <div
            key={k.key}
            className="p-4 sm:p-5 rounded-2xl relative overflow-hidden transition-all hover:scale-[1.01]"
            style={{ background: colors.card, border: `1px solid ${colors.border}` }}
          >
            <div className="flex items-center gap-2 mb-2">
              <NucleoIcon name={k.icon} size={20} />
              <span className="text-[11px] sm:text-xs font-semibold" style={{ color: colors.sub }}>
                {k.label}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums" style={{ color: colors.text }}>
              {isLoading ? "…" : k.value.toLocaleString(isAr ? "ar-EG" : "en-US")}
            </div>
          </div>
        ))}
      </div>

      {/* ── Active Giveaways Section ── */}
      <SectionCard
        title={isAr ? "السحوبات النشطة الحالية" : "Current Active Giveaways"}
        description={
          isAr
            ? "السحوبات الجارية حالياً في قنوات السيرفر وتستقبل المشاركات"
            : "Ongoing giveaways in Discord channels accepting entries"
        }
      >
        {isLoading ? (
          <div className="p-8 text-center text-xs font-medium" style={{ color: colors.sub }}>
            {isAr ? "جارٍ التحميل…" : "Loading giveaways…"}
          </div>
        ) : !data?.active || data.active.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <div
              className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
              style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" }}
            >
              <Gift size={22} style={{ color: colors.sub }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: colors.text }}>
              {isAr ? "لا توجد سحوبات نشطة حالياً" : "No active giveaways right now"}
            </p>
            <p className="text-xs" style={{ color: colors.sub }}>
              {isAr
                ? "يمكنك بدء سحب جديد بالضغط على زر 'بدء سحب جديد' أعلاه"
                : "Click 'Start Giveaway' button above to create one"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.active.map((g) => {
              const channelObj = allChannels.find((c) => c.id === g.channelId);
              const endsAtDate = new Date(g.endsAt);
              const isPast = endsAtDate.getTime() < Date.now();
              const isBusy = busyActionId === g.messageId;

              return (
                <div
                  key={g.messageId}
                  className="p-4 rounded-2xl border transition-all flex flex-col justify-between"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                    borderColor: colors.border,
                  }}
                >
                  <div className="space-y-2.5">
                    {/* Header: Prize + Tag */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{ background: "rgba(88,101,242,0.15)", color: "#5865F2" }}
                        >
                          <Gift size={16} />
                        </div>
                        <span className="font-bold text-base" style={{ color: colors.text }}>
                          {g.prize}
                        </span>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1"
                        style={{
                          background: isPast ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)",
                          color: isPast ? "#EF4444" : "#F59E0B",
                        }}
                      >
                        <Clock size={11} />
                        {isPast
                          ? isAr ? "انتهى الوقت" : "Time ended"
                          : isAr ? "جارٍ" : "Active"}
                      </span>
                    </div>

                    {/* Metadata chips */}
                    <div className="flex items-center flex-wrap gap-2 text-xs" style={{ color: colors.sub }}>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border" style={{ borderColor: colors.border }}>
                        <Hash size={12} />
                        {channelObj ? channelObj.name : g.channelId}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border" style={{ borderColor: colors.border }}>
                        <Trophy size={12} />
                        {isAr ? `${g.winnersCount} فائز` : `${g.winnersCount} winners`}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border" style={{ borderColor: colors.border }}>
                        {g.entryMode === "button" ? "🔘 زر فقط" : g.entryMode === "both" ? "🔘🎉 زر + تفاعل" : "🎉 تفاعل"}
                      </span>
                      {Boolean(g.requirements?.minInvites) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-blue-400" style={{ borderColor: colors.border }}>
                          ✉️ {g.requirements?.minInvites} {isAr ? "دعوة" : "invites"}
                        </span>
                      )}
                      {Boolean(g.requirements?.minAccountAgeDays) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-amber-400" style={{ borderColor: colors.border }}>
                          ⏳ {g.requirements?.minAccountAgeDays} {isAr ? "يوم عمر" : "days age"}
                        </span>
                      )}
                      {Boolean(g.requirements?.minServerDays) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-emerald-400" style={{ borderColor: colors.border }}>
                          🛡️ {g.requirements?.minServerDays} {isAr ? "يوم بالسيرفر" : "days server"}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border" style={{ borderColor: colors.border }}>
                        <Clock size={12} />
                        {new Date(g.endsAt).toLocaleTimeString(isAr ? "ar-EG" : "en-US", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  {!readOnly && (
                    <div className="pt-4 mt-3 border-t flex items-center justify-end gap-2" style={{ borderColor: colors.border }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(g.messageId)}
                        className="h-8 px-3 rounded-xl text-xs font-semibold flex items-center gap-1 text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                        {isAr ? "إلغاء وحذف" : "Cancel"}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleEndEarly(g.messageId)}
                        className="h-8 px-3.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
                        style={{ background: "#5865F2" }}
                      >
                        <Sparkles size={13} />
                        {isBusy
                          ? isAr ? "جارٍ السحب…" : "Drawing…"
                          : isAr ? "إنهاء واختيار فائز" : "Pick Winner"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* ── Past Giveaways History Section ── */}
      <SectionCard
        title={isAr ? "سجل السحوبات السابقة" : "Past Giveaways History"}
        description={
          isAr
            ? "نتائج السحوبات السابقة مع أسماء الفائزين وإمكانية إعادة السحب"
            : "Past giveaway results with winners list and reroll options"
        }
      >
        {!data?.ended || data.ended.length === 0 ? (
          <div className="py-8 text-center text-xs" style={{ color: colors.sub }}>
            {isAr ? "لا توجد سحوبات منتهية مسجلة بعد" : "No ended giveaways in record yet"}
          </div>
        ) : (
          <div className="space-y-3">
            {data.ended.slice(0, 10).map((g) => {
              const channelObj = allChannels.find((c) => c.id === g.channelId);
              const winners = g.winners || [];
              const isRerolling = busyActionId === `reroll_${g.messageId}`;

              return (
                <div
                  key={g.messageId}
                  className="p-3.5 rounded-xl border flex items-center justify-between gap-4 flex-wrap"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
                    borderColor: colors.border,
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: "rgba(16,185,129,0.15)", color: "#10B981" }}
                    >
                      <CheckCircle size={18} />
                    </div>
                    <div>
                      <div className="font-bold text-sm" style={{ color: colors.text }}>
                        {g.prize}
                      </div>
                      <div className="text-xs flex items-center flex-wrap gap-2 mt-0.5" style={{ color: colors.sub }}>
                        <span>#{channelObj ? channelObj.name : g.channelId}</span>
                        <span>•</span>
                        <span>
                          {new Date(g.endedAt || g.endsAt).toLocaleDateString(isAr ? "ar-EG" : "en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <span>•</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded border" style={{ borderColor: colors.border }}>
                          {g.entryMode === "button" ? "🔘 زر" : g.entryMode === "both" ? "🔘🎉 زر + تفاعل" : "🎉 تفاعل"}
                        </span>
                        {Boolean(g.disqualified && g.disqualified.length > 0) && (
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 font-semibold cursor-help"
                            title={g.disqualified?.map((d: any) => `${d.username}: ${d.reason}`).join("\n")}
                          >
                            ⚠️ {isAr ? `تم استبعاد ${g.disqualified?.length} لعدم استيفاء الشروط` : `${g.disqualified?.length} disqualified`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Winners Badge */}
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-[11px] font-semibold" style={{ color: colors.sub }}>
                        {isAr ? "الفائزون" : "Winners"}:
                      </div>
                      <div className="text-xs font-bold" style={{ color: colors.text }}>
                        {winners.length > 0
                          ? winners.map((w) => w.username).join(", ")
                          : isAr ? "لا يوجد فائز" : "No winners"}
                      </div>
                    </div>

                    {!readOnly && (
                      <button
                        type="button"
                        disabled={isRerolling}
                        onClick={() => handleReroll(g.messageId)}
                        className="h-8 px-3 rounded-xl text-xs font-semibold flex items-center gap-1 border transition-colors hover:bg-white/5 disabled:opacity-50"
                        style={{ borderColor: colors.border, color: colors.text }}
                      >
                        <Dice5 size={13} className={isRerolling ? "animate-spin" : ""} />
                        {isAr ? "إعادة السحب" : "Reroll"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* ── Start Giveaway Modal ── */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div
            className="w-full max-w-md rounded-2xl p-5 border shadow-2xl space-y-4"
            style={{ background: isDark ? "#17181C" : "#ffffff", borderColor: colors.border }}
            dir={isAr ? "rtl" : "ltr"}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: colors.border }}>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(88,101,242,0.15)", color: "#5865F2" }}>
                  <Gift size={16} />
                </div>
                <h3 className="font-bold text-base" style={{ color: colors.text }}>
                  {isAr ? "بدء سحب جديد" : "Start New Giveaway"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleStartGiveaway} className="space-y-4">
              {/* Prize */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold" style={{ color: colors.text }}>
                  {isAr ? "اسم الجائزة *" : "Prize Name *"}
                </label>
                <input
                  type="text"
                  required
                  value={formPrize}
                  onChange={(e) => setFormPrize(e.target.value)}
                  placeholder={isAr ? "مثال: حساب نيترو 1 شهر" : "e.g. Nitro 1 Month"}
                  className="w-full h-10 px-3 rounded-xl text-sm border outline-none transition-colors focus:border-[#5865F2]"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                />
              </div>

              {/* Channel */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold" style={{ color: colors.text }}>
                  {isAr ? "قناة النشر *" : "Post Channel *"}
                </label>
                <CustomSelect
                  value={formChannel}
                  onChange={(v) => setFormChannel(v)}
                  options={channelOptions}
                  placeholder={isAr ? "اختر قناة…" : "Select channel…"}
                  searchPlaceholder={isAr ? "ابحث عن قناة…" : "Search channel…"}
                  emptyLabel={isAr ? "لا توجد قنوات" : "No channels"}
                />
              </div>

              {/* Duration & Winners Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold" style={{ color: colors.text }}>
                    {isAr ? "المدة (بالدقائق)" : "Duration (Mins)"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formDurationMinutes}
                    onChange={(e) => setFormDurationMinutes(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full h-10 px-3 rounded-xl text-sm border outline-none text-center font-bold"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                      borderColor: colors.border,
                      color: colors.text,
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold" style={{ color: colors.text }}>
                    {isAr ? "عدد الفائزين" : "Winners Count"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={formWinnersCount}
                    onChange={(e) => setFormWinnersCount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full h-10 px-3 rounded-xl text-sm border outline-none text-center font-bold"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                      borderColor: colors.border,
                      color: colors.text,
                    }}
                  />
                </div>
              </div>

              {/* Required Role */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold" style={{ color: colors.text }}>
                  {isAr ? "الرتبة المطلوبة للاشتراك (اختياري)" : "Required Role (Optional)"}
                </label>
                <CustomSelect
                  value={formRequiredRole}
                  onChange={(v) => setFormRequiredRole(v)}
                  options={roleOptions}
                  placeholder={isAr ? "الجميع (بدون قيد)" : "Everyone"}
                  searchPlaceholder={isAr ? "ابحث عن رتبة…" : "Search role…"}
                  emptyLabel={isAr ? "لا توجد رتب" : "No roles"}
                />
              </div>

              {/* Entry Mode */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold" style={{ color: colors.text }}>
                  {isAr ? "طريقة الدخول في السحب" : "Entry Mode"}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormEntryMode("reaction")}
                    className={`h-9 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border transition-all ${
                      formEntryMode === "reaction"
                        ? "bg-[#5865F2] text-white border-[#5865F2]"
                        : "border-border hover:bg-white/5"
                    }`}
                  >
                    <span>🎉</span>
                    <span>{isAr ? "تفاعل" : "Reaction"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormEntryMode("button")}
                    className={`h-9 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border transition-all ${
                      formEntryMode === "button"
                        ? "bg-[#5865F2] text-white border-[#5865F2]"
                        : "border-border hover:bg-white/5"
                    }`}
                  >
                    <span>🔘</span>
                    <span>{isAr ? "زر فقط" : "Button"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormEntryMode("both")}
                    className={`h-9 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border transition-all ${
                      formEntryMode === "both"
                        ? "bg-[#5865F2] text-white border-[#5865F2]"
                        : "border-border hover:bg-white/5"
                    }`}
                  >
                    <span>🔘🎉</span>
                    <span>{isAr ? "زر + تفاعل" : "Both"}</span>
                  </button>
                </div>
              </div>

              {/* Optional Requirements */}
              <div className="p-3 rounded-xl border space-y-2.5" style={{ borderColor: colors.border, background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)" }}>
                <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: colors.text }}>
                  <span>📋</span>
                  <span>{isAr ? "شروط الفوز الإضافية (اختياري)" : "Extra Requirements (Optional)"}</span>
                </span>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground">
                      {isAr ? "الدعوات" : "Invites"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formMinInvites}
                      onChange={(e) => setFormMinInvites(Math.max(0, parseInt(e.target.value) || 0))}
                      placeholder="0"
                      className="w-full h-8 px-2 rounded-lg text-xs border outline-none text-center font-bold"
                      style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)", borderColor: colors.border, color: colors.text }}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground">
                      {isAr ? "عمر الحساب (أيام)" : "Age (Days)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formMinAccountAgeDays}
                      onChange={(e) => setFormMinAccountAgeDays(Math.max(0, parseInt(e.target.value) || 0))}
                      placeholder="0"
                      className="w-full h-8 px-2 rounded-lg text-xs border outline-none text-center font-bold"
                      style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)", borderColor: colors.border, color: colors.text }}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground">
                      {isAr ? "بالسيرفر (أيام)" : "In Server (Days)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formMinServerDays}
                      onChange={(e) => setFormMinServerDays(Math.max(0, parseInt(e.target.value) || 0))}
                      placeholder="0"
                      className="w-full h-8 px-2 rounded-lg text-xs border outline-none text-center font-bold"
                      style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)", borderColor: colors.border, color: colors.text }}
                    />
                  </div>
                </div>

                {/* Auto Reroll Option */}
                <div className="pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: colors.border }}>
                  <div className="text-right">
                    <div className="text-xs font-bold" style={{ color: colors.text }}>
                      {isAr ? "إعادة السحب التلقائي إذا لم يستوفِ الشروط" : "Auto-Reroll If Ineligible"}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {isAr ? "سحب فائز بديل فوراً إذا كان الفائز غير مؤهل للشروط" : "Pick alternative winner if candidate is not eligible"}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formAutoReroll}
                    onChange={(e) => setFormAutoReroll(e.target.checked)}
                    className="w-4 h-4 rounded text-[#5865F2] focus:ring-[#5865F2]"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-3 border-t flex items-center justify-end gap-2" style={{ borderColor: colors.border }}>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 px-4 rounded-xl text-xs font-semibold border transition-colors hover:bg-white/5"
                  style={{ borderColor: colors.border, color: colors.sub }}
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !formPrize.trim()}
                  className="h-9 px-5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
                  style={{ background: "#5865F2" }}
                >
                  <Sparkles size={14} />
                  {isSubmitting
                    ? isAr ? "جارٍ الإطلاق…" : "Launching…"
                    : isAr ? "إطلاق السحب الآن" : "Launch Giveaway"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
