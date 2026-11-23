import React, { useEffect, useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { SectionCard } from "@/components/dashboard";
import { api } from "@/lib/api";
import {
  Users,
  Search,
  Sparkles,
  Gift,
  RotateCcw,
  SlidersHorizontal,
  ShieldAlert,
} from "@/components/ui/glass-icons";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  X,
  Loader2,
  Trash2,
} from "lucide-react";
import type { MemberInvitePoints } from "../types";

export function InvitesTab({
  guildId,
  readOnly,
}: {
  guildId: string;
  readOnly?: boolean;
}) {
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { colors, isDark } = useAppTheme();
  const { toast } = useToast();

  const [members, setMembers] = useState<MemberInvitePoints[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchType, setSearchType] = useState<"all" | "id" | "username" | "name">("all");
  const [page, setPage] = useState(0);
  const limit = 20;

  // Copied user ID tracker
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Selected member for adjust modal
  const [selectedMember, setSelectedMember] = useState<MemberInvitePoints | null>(null);
  const [bonusDelta, setBonusDelta] = useState<string>("1");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Manual Add Modal (for any user ID)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [targetUserId, setTargetUserId] = useState("");
  const [newBonusAmount, setNewBonusAmount] = useState("5");

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/guilds/${guildId}/invites/members`, {
        params: {
          search: search.trim() || undefined,
          searchType,
          limit,
          offset: page * limit,
        },
      });
      if (res.data) {
        setMembers(res.data.members || []);
        setTotalCount(res.data.totalCount || 0);
      }
    } catch (err: any) {
      console.error("Failed to fetch invite members:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMembers();
    }, 250);
    return () => clearTimeout(timer);
  }, [guildId, search, searchType, page]);

  const handleCopyId = (userId: string) => {
    navigator.clipboard.writeText(userId);
    setCopiedId(userId);
    toast({
      title: isAr ? "تم نسخ معرف العضو بنجاح" : "User ID copied",
    });
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleAdjustBonus = async () => {
    if (!selectedMember || readOnly) return;
    const bonus = parseInt(bonusDelta, 10);
    if (isNaN(bonus) || bonus === 0) {
      toast({
        variant: "destructive",
        title: isAr ? "يرجى إدخال عدد صحيح" : "Please enter a valid number",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post(`/guilds/${guildId}/invites/members/${selectedMember.userId}`, {
        action: "bonus",
        bonus,
      });
      toast({
        title: isAr ? "تم تحديث نقاط الدعوات بنجاح! ✨" : "Invite points updated",
      });
      setSelectedMember(null);
      fetchMembers();
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر التعديل" : "Failed to update",
        description: err?.response?.data?.error || err?.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPoints = async (userId: string) => {
    if (readOnly) return;
    const confirmed = window.confirm(
      isAr
        ? "هل أنت متأكد من تصفير دعوات هذا العضو؟ سيتم إعادة جميع عداداته للصفر."
        : "Are you sure you want to reset this member's invites to zero?"
    );
    if (!confirmed) return;

    try {
      await api.post(`/guilds/${guildId}/invites/members/${userId}`, {
        action: "reset",
      });
      toast({
        title: isAr ? "تمت إعادة ضبط دعوات العضو بنجاح" : "Member invites reset",
      });
      fetchMembers();
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر تصفير النقاط" : "Failed to reset",
        description: err?.response?.data?.error || err?.message,
      });
    }
  };

  const handleAddManualBonus = async () => {
    if (!targetUserId.trim() || readOnly) return;
    const bonus = parseInt(newBonusAmount, 10);
    if (isNaN(bonus) || bonus === 0) return;

    setIsSubmitting(true);
    try {
      await api.post(`/guilds/${guildId}/invites/members/${targetUserId.trim()}`, {
        action: "bonus",
        bonus,
      });
      toast({
        title: isAr ? "تمت إضافة الدعوات بنجاح! 🚀" : "Bonus invites added",
      });
      setIsAddModalOpen(false);
      setTargetUserId("");
      fetchMembers();
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر إضافة الدعوات" : "Failed to add bonus",
        description: err?.response?.data?.error || err?.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalPages = Math.ceil(totalCount / limit) || 1;
  const quickDeltas = [1, 5, 10, 25, -1, -5];
  const quickAddDeltas = [1, 5, 10, 20, 50];

  return (
    <div className="space-y-6">
      <SectionCard
        title={isAr ? "إدارة دعوات الأعضاء" : "Manage Member Invites"}
        description={
          isAr
            ? "استعراض تفاصيل دعوات كل عضو، البحث بالمعرّف أو الاسم، وإضافة نقاط بونص تشجيعية أو تصفير السجل"
            : "Search members, inspect invite breakdowns, award bonus invites, or reset counts"
        }
        icon={<Users size={20} />}
        actions={
          !readOnly && (
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="h-9 px-3.5 rounded-[10px] border text-xs font-semibold flex items-center gap-2 transition-all hover:brightness-110 active:scale-95"
              style={{
                background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                borderColor: colors.border,
                color: colors.text,
              }}
              title={isAr ? "إضافة دعوات لعضو" : "Add Member Invites"}
            >
              <div
                className="w-5 h-5 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                  color: colors.text,
                }}
              >
                <Plus size={14} />
              </div>
              <span>{isAr ? "إضافة دعوات لعضو" : "Add Member Invites"}</span>
            </button>
          )
        }
      >
        {/* ── Search & Filter Bar ── */}
        <div className="space-y-2.5 mb-5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <div className="absolute right-3.5 sm:right-auto sm:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
                <Search size={16} />
              </div>
              <input
                type="text"
                placeholder={
                  searchType === "id"
                    ? isAr
                      ? "أدخل معرف العضو (Discord ID)..."
                      : "Enter member Discord ID..."
                    : searchType === "username"
                    ? isAr
                      ? "أدخل اسم المستخدم (Username)..."
                      : "Enter username..."
                    : searchType === "name"
                    ? isAr
                      ? "أدخل الاسم المعروض أو اللقب..."
                      : "Enter display name / nickname..."
                    : isAr
                    ? "ابحث بالمعرّف (ID)، اسم المستخدم، أو الاسم..."
                    : "Search by ID, username, or display name..."
                }
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                className="w-full pr-10 pl-9 sm:pr-9 sm:pl-10 py-2.5 rounded-xl border text-sm transition-all outline-none focus:ring-1 focus:ring-white/20"
                style={{
                  background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(0);
                  }}
                  className="absolute left-3 sm:left-auto sm:right-3 top-1/2 -translate-y-1/2 p-1 rounded-[10px] text-muted-foreground hover:text-foreground"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div
              className="flex items-center justify-between sm:justify-start px-3.5 py-2 rounded-xl border text-xs font-semibold shrink-0"
              style={{
                borderColor: colors.border,
                color: colors.sub,
                background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
              }}
            >
              <span>
                {isAr ? "إجمالي الأعضاء:" : "Total Members:"}{" "}
                <strong className="font-mono text-sm mr-1" style={{ color: colors.text }}>{totalCount}</strong>
              </span>
            </div>
          </div>

          {/* Search Options Selector */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium ml-1" style={{ color: colors.sub }}>
              {isAr ? "البحث بواسطة:" : "Search by:"}
            </span>
            {[
              { type: "all" as const, labelAr: "الكل", labelEn: "All" },
              { type: "id" as const, labelAr: "المعرّف (ID)", labelEn: "Discord ID" },
              { type: "username" as const, labelAr: "اسم المستخدم", labelEn: "Username" },
              { type: "name" as const, labelAr: "الاسم المستعار", labelEn: "Display Name" },
            ].map((opt) => {
              const isActive = searchType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => {
                    setSearchType(opt.type);
                    setPage(0);
                  }}
                  className="px-2.5 py-1 rounded-[10px] border text-xs font-medium transition-all active:scale-95"
                  style={{
                    background: isActive
                      ? isDark
                        ? "rgba(255,255,255,0.1)"
                        : "rgba(0,0,0,0.08)"
                      : isDark
                      ? "rgba(255,255,255,0.02)"
                      : "rgba(0,0,0,0.02)",
                    borderColor: isActive ? colors.text : colors.border,
                    color: isActive ? colors.text : colors.sub,
                  }}
                >
                  {isAr ? opt.labelAr : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Loading State ── */}
        {loading ? (
          <div className="space-y-3 py-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-16 rounded-2xl bg-muted/60 animate-pulse w-full border"
                style={{ borderColor: colors.border }}
              />
            ))}
          </div>
        ) : members.length === 0 ? (
          /* ── Empty State ── */
          <div className="py-12 text-center space-y-3">
            <div
              className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center shadow-inner"
              style={{
                background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
                color: colors.sub,
                border: `1px solid ${colors.border}`,
              }}
            >
              <Users size={28} />
            </div>
            <p className="font-bold text-sm" style={{ color: colors.text }}>
              {isAr ? "لم يتم العثور على أي سجلات دعوات" : "No invite records found"}
            </p>
            <p className="text-xs max-w-sm mx-auto" style={{ color: colors.sub }}>
              {search
                ? isAr
                  ? "لا توجد نتائج مطابقة لبحثك، يرجى التأكد من كتابة الـ User ID بشكل صحيح."
                  : "No results matched your search."
                : isAr
                ? "لم يقم أي عضو بدعوة أحد حتى الآن في هذا السيرفر."
                : "No members have invited anyone yet."}
            </p>
          </div>
        ) : (
          <div>
            {/* ── Mobile Layout: Responsive Member Cards (hidden on desktop) ── */}
            <div className="block sm:hidden space-y-3">
              {members.map((member) => (
                <div
                  key={member.userId}
                  className="p-4 rounded-2xl border transition-all duration-200"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
                    borderColor: colors.border,
                  }}
                >
                  {/* Card Header: Avatar ID + Net Badge */}
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {member.user?.avatar ? (
                        <img
                          src={member.user.avatar}
                          alt={member.user.username || member.userId}
                          className="w-9 h-9 rounded-xl object-cover shrink-0 border"
                          style={{ borderColor: colors.border }}
                        />
                      ) : (
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0"
                          style={{
                            background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                            color: colors.text,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          {member.user?.username
                            ? member.user.username.slice(0, 2).toUpperCase()
                            : member.userId.slice(-4)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="font-bold text-xs truncate"
                            style={{ color: colors.text }}
                          >
                            {member.user?.displayName || member.user?.username || member.userId}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyId(member.userId)}
                            className="p-1 rounded-[10px] text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                            title={isAr ? "نسخ المعرف" : "Copy ID"}
                          >
                            {copiedId === member.userId ? (
                              <Check size={12} className="text-emerald-500" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>
                        <span className="text-[10px] font-mono block truncate" style={{ color: colors.sub }}>
                          {member.user?.username ? `@${member.user.username} • ` : ""}
                          {member.userId}
                        </span>
                      </div>
                    </div>

                    {/* Net Badge */}
                    <span
                      className="px-2.5 py-1 rounded-xl text-xs font-black font-mono shrink-0 shadow-sm"
                      style={{
                        background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                        color: colors.text,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      {member.net} {isAr ? "صافي" : "net"}
                    </span>
                  </div>

                  {/* 4 Stats Grid */}
                  <div
                    className="grid grid-cols-4 gap-1.5 p-2 rounded-xl mb-3 text-center"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                      border: `1px solid ${colors.border}`,
                    }}
                  >
                    <div>
                      <span className="text-[10px] block font-medium" style={{ color: colors.sub }}>
                        {isAr ? "حقيقي" : "Reg"}
                      </span>
                      <span className="text-xs font-bold font-mono text-emerald-500">
                        +{member.regular}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-medium" style={{ color: colors.sub }}>
                        {isAr ? "بونص" : "Bonus"}
                      </span>
                      <span
                        className={`text-xs font-bold font-mono ${
                          member.bonus > 0
                            ? "text-orange-400"
                            : member.bonus < 0
                            ? "text-red-500"
                            : "text-muted-foreground"
                        }`}
                      >
                        {member.bonus > 0 ? `+${member.bonus}` : member.bonus}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-medium" style={{ color: colors.sub }}>
                        {isAr ? "مغادرة" : "Leaves"}
                      </span>
                      <span className="text-xs font-bold font-mono text-rose-500">
                        -{member.leaves}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block font-medium" style={{ color: colors.sub }}>
                        {isAr ? "وهمي" : "Fake"}
                      </span>
                      <span className="text-xs font-bold font-mono text-amber-500">
                        {member.fake}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Actions */}
                  {!readOnly && (
                    <div className="flex items-center gap-2 pt-1 border-t" style={{ borderColor: colors.border }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMember(member);
                          setBonusDelta("1");
                        }}
                        className="flex-1 py-1.5 px-3 rounded-[10px] border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all hover:brightness-110 active:scale-95"
                        style={{
                          borderColor: colors.border,
                          color: colors.text,
                          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                        }}
                      >
                        <SlidersHorizontal size={13} className="text-muted-foreground" />
                        <span>{isAr ? "تعديل البونص" : "Adjust"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPoints(member.userId)}
                        className="py-1.5 px-3 rounded-[10px] border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all hover:brightness-110 active:scale-95"
                        style={{
                          borderColor: colors.border,
                          color: "#EF4444",
                          background: isDark ? "rgba(239,68,68,0.08)" : "rgba(239,68,68,0.04)",
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>{isAr ? "تصفير" : "Reset"}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* ── Desktop Layout: Sleek Glass Table (hidden on mobile) ── */}
            <div className="hidden sm:block overflow-x-auto rounded-2xl border" style={{ borderColor: colors.border }}>
              <table className="w-full text-right border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs font-bold tracking-wider"
                    style={{
                      borderColor: colors.border,
                      background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
                      color: colors.sub,
                    }}
                  >
                    <th className="py-3 px-4">{isAr ? "العضو" : "Member"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "حقيقي" : "Regular"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "بونص" : "Bonus"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "مغادرة" : "Leaves"}</th>
                    <th className="py-3 px-4 text-center">{isAr ? "وهمي" : "Fake"}</th>
                    <th className="py-3 px-4 text-center font-black">{isAr ? "الصافي" : "Net"}</th>
                    {!readOnly && <th className="py-3 px-4 text-center">{isAr ? "الإجراءات" : "Actions"}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: colors.border }}>
                  {members.map((member) => (
                    <tr
                      key={member.userId}
                      className="transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {member.user?.avatar ? (
                            <img
                              src={member.user.avatar}
                              alt={member.user.username || member.userId}
                              className="w-9 h-9 rounded-xl object-cover shrink-0 border"
                              style={{ borderColor: colors.border }}
                            />
                          ) : (
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0"
                              style={{
                                background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                                color: colors.text,
                                border: `1px solid ${colors.border}`,
                              }}
                            >
                              {member.user?.username
                                ? member.user.username.slice(0, 2).toUpperCase()
                                : member.userId.slice(-4)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="font-bold text-sm truncate"
                                style={{ color: colors.text }}
                              >
                                {member.user?.displayName || member.user?.username || member.userId}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyId(member.userId)}
                                className="p-1 rounded-[10px] text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                title={isAr ? "نسخ الـ ID" : "Copy ID"}
                              >
                                {copiedId === member.userId ? (
                                  <Check size={13} className="text-emerald-500" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            </div>
                            <span className="text-[11px] font-mono block truncate" style={{ color: colors.sub }}>
                              {member.user?.username ? `@${member.user.username} • ` : ""}
                              {member.userId}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-semibold text-emerald-500 font-mono">
                          +{member.regular}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`font-semibold font-mono ${
                            member.bonus > 0
                              ? "text-orange-400"
                              : member.bonus < 0
                              ? "text-red-500"
                              : "text-muted-foreground"
                          }`}
                        >
                          {member.bonus > 0 ? `+${member.bonus}` : member.bonus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-semibold text-rose-500 font-mono">
                          -{member.leaves}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-semibold text-amber-500 font-mono">
                          {member.fake}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-black font-mono shadow-sm"
                          style={{
                            background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                            color: colors.text,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          {member.net}
                        </span>
                      </td>
                      {!readOnly && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMember(member);
                                setBonusDelta("1");
                              }}
                              className="px-2.5 py-1.5 rounded-[10px] border text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 hover:brightness-110 active:scale-95"
                              style={{
                                borderColor: colors.border,
                                color: colors.text,
                                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                              }}
                              title={isAr ? "تعديل نقاط البونص" : "Adjust Bonus"}
                            >
                              <SlidersHorizontal size={13} className="text-muted-foreground" />
                              <span>{isAr ? "بونص" : "Bonus"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResetPoints(member.userId)}
                              className="p-1.5 rounded-[10px] border text-xs transition-all duration-150 hover:brightness-110 active:scale-95"
                              style={{
                                borderColor: colors.border,
                                color: colors.sub,
                                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                              }}
                              title={isAr ? "تصفير الدعوات" : "Reset Invites"}
                            >
                              <RotateCcw size={14} className="hover:text-rose-500 transition-colors" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t mt-4" style={{ borderColor: colors.border }}>
            <span className="text-xs font-medium" style={{ color: colors.sub }}>
              {isAr ? `صفحة ${page + 1} من ${totalPages}` : `Page ${page + 1} of ${totalPages}`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="p-2 rounded-[10px] border text-xs font-semibold disabled:opacity-40 transition-all hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
                style={{ borderColor: colors.border, color: colors.text }}
              >
                <ChevronRight size={16} />
              </button>
              <button
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="p-2 rounded-xl border text-xs font-semibold disabled:opacity-40 transition-all hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
                style={{ borderColor: colors.border, color: colors.text }}
              >
                <ChevronLeft size={16} />
              </button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* ── Adjust Bonus Modal ── */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="w-full max-w-md p-6 rounded-3xl border shadow-2xl space-y-5"
            style={{
              background: isDark ? "#12141A" : "#FFFFFF",
              borderColor: colors.border,
            }}
          >
            <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: colors.border }}>
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-inner"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                  }}
                >
                  <Gift size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base" style={{ color: colors.text }}>
                    {isAr ? "تعديل نقاط البونص (Bonus)" : "Adjust Bonus Points"}
                  </h3>
                  <span className="text-xs font-mono" style={{ color: colors.sub }}>
                    {selectedMember.user?.username
                      ? `@${selectedMember.user.username} • `
                      : ""}
                    {selectedMember.userId}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="p-1.5 rounded-[10px] border text-muted-foreground hover:text-foreground"
                style={{ borderColor: colors.border }}
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold block" style={{ color: colors.text }}>
                {isAr ? "عدد الدعوات المراد إضافتها أو خصمها:" : "Bonus to add or subtract:"}
              </label>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-1.5 mb-2">
                {quickDeltas.map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => setBonusDelta(String(delta))}
                    className="px-2.5 py-1 rounded-[10px] border text-xs font-mono font-bold transition-all hover:scale-105 active:scale-95"
                    style={{
                      borderColor: colors.border,
                      background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                      color: delta > 0 ? (isDark ? "#FB923C" : "#EA580C") : "#EF4444",
                    }}
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>

              <input
                type="number"
                value={bonusDelta}
                onChange={(e) => setBonusDelta(e.target.value)}
                placeholder="+5 أو -2"
                className="w-full px-4 py-2.5 rounded-xl border text-lg font-mono font-bold outline-none focus:ring-1 focus:ring-white/20"
                style={{
                  background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />
              <span className="text-[11px] block" style={{ color: colors.sub }}>
                {isAr
                  ? "أدخل رقماً موجباً (مثل 5) للإضافة، أو سالباً (مثل -2) للخصم."
                  : "Enter a positive number (e.g. 5) to add, or negative (e.g. -2) to deduct."}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="px-4 py-2.5 rounded-[10px] border text-xs font-bold transition-all hover:bg-black/5 dark:hover:bg-white/5"
                style={{ borderColor: colors.border, color: colors.sub }}
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleAdjustBonus}
                className="px-5 py-2.5 rounded-[10px] text-xs font-bold text-white transition-all hover:brightness-110 active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
                style={{ backgroundColor: "#5865F2" }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>{isAr ? "جاري الحفظ..." : "Saving..."}</span>
                  </>
                ) : (
                  <span>{isAr ? "تطبيق التعديل" : "Apply"}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add New Member Bonus Modal ── */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="w-full max-w-md p-6 rounded-3xl border shadow-2xl space-y-5"
            style={{
              background: isDark ? "#12141A" : "#FFFFFF",
              borderColor: colors.border,
            }}
          >
            <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: colors.border }}>
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-inner"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                  }}
                >
                  <Plus size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base" style={{ color: colors.text }}>
                    {isAr ? "إضافة دعوات لعضو محدد" : "Add Invites to Member"}
                  </h3>
                  <span className="text-xs" style={{ color: colors.sub }}>
                    {isAr ? "منح نقاط دعوات إضافية (Bonus)" : "Grant manual bonus points"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-[10px] border text-muted-foreground hover:text-foreground"
                style={{ borderColor: colors.border }}
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold block mb-1.5" style={{ color: colors.text }}>
                  {isAr ? "معرف العضو (Discord User ID):" : "Member Discord User ID:"}
                </label>
                <input
                  type="text"
                  placeholder="e.g. 123456789012345678"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border text-sm font-mono outline-none focus:ring-1 focus:ring-white/20"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold block" style={{ color: colors.text }}>
                    {isAr ? "عدد الدعوات الإضافية:" : "Bonus Amount:"}
                  </label>
                  <div className="flex gap-1">
                    {quickAddDeltas.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => setNewBonusAmount(String(amount))}
                        className="px-2 py-0.5 rounded-[10px] border text-[11px] font-mono font-bold transition-all hover:scale-105"
                        style={{
                          borderColor: colors.border,
                          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                          color: colors.text,
                        }}
                      >
                        +{amount}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  value={newBonusAmount}
                  onChange={(e) => setNewBonusAmount(e.target.value)}
                  placeholder="5"
                  className="w-full px-4 py-2.5 rounded-xl border text-base font-mono font-bold outline-none focus:ring-1 focus:ring-white/20"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2.5 rounded-[10px] border text-xs font-bold transition-all hover:bg-black/5 dark:hover:bg-white/5"
                style={{ borderColor: colors.border, color: colors.sub }}
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={isSubmitting || !targetUserId.trim()}
                onClick={handleAddManualBonus}
                className="px-5 py-2.5 rounded-[10px] text-xs font-bold text-white transition-all hover:brightness-110 active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
                style={{ backgroundColor: "#5865F2" }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>{isAr ? "جاري الإضافة..." : "Adding..."}</span>
                  </>
                ) : (
                  <span>{isAr ? "إضافة النقاط" : "Add Points"}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

