import React, { useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { SectionCard } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import {
  ShieldCheck,
  Award,
  Sparkles,
  ShieldAlert,
  Calendar,
  Trophy,
} from "@/components/ui/glass-icons";
import {
  Plus,
  Trash2,
  Info,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Check,
} from "lucide-react";
import type { InviteTrackerSettings } from "../types";

export function SettingsTab({
  config,
  roles,
  readOnly,
  onChange,
}: {
  config: InviteTrackerSettings;
  roles: Array<{ id: string; name: string; color?: number }>;
  readOnly?: boolean;
  onChange: (patch: Partial<InviteTrackerSettings>) => void;
}) {
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { colors, isDark } = useAppTheme();

  const [newTierRole, setNewTierRole] = useState("");
  const [newTierThreshold, setNewTierThreshold] = useState("10");

  const rewardRoles = config.rewardRoles || [];

  const handleAddTier = () => {
    if (!newTierRole || readOnly) return;
    const threshold = parseInt(newTierThreshold, 10);
    if (isNaN(threshold) || threshold <= 0) return;

    const existing = rewardRoles.filter((r) => r.roleId !== newTierRole);
    const updated = [...existing, { roleId: newTierRole, threshold }].sort(
      (a, b) => a.threshold - b.threshold
    );

    onChange({ rewardRoles: updated });
    setNewTierRole("");
    setNewTierThreshold("10");
  };

  const handleRemoveTier = (roleId: string) => {
    if (readOnly) return;
    const updated = rewardRoles.filter((r) => r.roleId !== roleId);
    onChange({ rewardRoles: updated });
  };

  const quickDays = [
    { days: 0, labelAr: "معطل (0)", labelEn: "Off (0)" },
    { days: 1, labelAr: "يوم (1)", labelEn: "1 day" },
    { days: 3, labelAr: "3 أيام", labelEn: "3 days" },
    { days: 7, labelAr: "أسبوع (7)", labelEn: "7 days" },
    { days: 14, labelAr: "أسبوعين (14)", labelEn: "14 days" },
    { days: 30, labelAr: "شهر (30)", labelEn: "30 days" },
  ];

  const quickMilestones = [5, 10, 15, 25, 50];

  const getRoleColor = (roleId?: string | null) => {
    if (!roleId) return "#5865F2";
    const found = roles.find((r) => r.id === roleId);
    if (found && found.color && found.color > 0) {
      return `#${found.color.toString(16).padStart(6, "0")}`;
    }
    return "#5865F2";
  };

  return (
    <div className="space-y-6">
      {/* ── Main System Toggle ── */}
      <SectionCard
        title={isAr ? "نظام متتبع الدعوات العام" : "Master Invite Tracker System"}
        description={
          isAr
            ? "تفعيل أو تعطيل تتبع الدعوات بالكامل داخل السيرفر وحساب النقاط"
            : "Enable or disable global invite tracking and points calculation in this server"
        }
        icon={<ShieldCheck size={20} />}
      >
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border transition-all"
          style={{
            borderColor: colors.border,
            background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm block" style={{ color: colors.text }}>
                {isAr ? "تشغيل متتبع الدعوات (Invite Tracker)" : "Enable Invite Tracker"}
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  background: config.enabled ? "rgba(34,197,94,0.15)" : "rgba(148,163,184,0.15)",
                  color: config.enabled ? "#22C55E" : colors.sub,
                  border: `1px solid ${config.enabled ? "rgba(34,197,94,0.3)" : colors.border}`,
                }}
              >
                {config.enabled ? (isAr ? "نشط" : "Active") : (isAr ? "معطل" : "Disabled")}
              </span>
            </div>
            <p className="text-xs" style={{ color: colors.sub }}>
              {isAr
                ? "يقوم البوت بمراقبة روابط الدعوة وتسجيل الداعي لكل عضو جديد ينضم للسيرفر واحتساب الإحصائيات"
                : "The bot will monitor server invite links, track inviters, and compute leaderboards"}
            </p>
          </div>
          <Switch
            checked={config.enabled}
            disabled={readOnly}
            onCheckedChange={(val) => onChange({ enabled: val })}
            className="data-[state=checked]:bg-[#5865F2]"
          />
        </div>
      </SectionCard>

      {/* ── Anti-Fake & Leaves Detection ── */}
      <SectionCard
        title={isAr ? "قواعد الحماية ومكافحة الوهمي (Anti-Fake)" : "Anti-Fake & Leaves Protection"}
        description={
          isAr
            ? "تحديد الحسابات الوهمية أو الجديدة لمنع التحايل، والتحكم في احتساب مغادرة الأعضاء"
            : "Define anti-fake rules to prevent farming and configure penalty on member departures"
        }
        icon={<ShieldAlert size={20} />}
      >
        <div className="space-y-6">
          {/* Min Account Age */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold flex items-center gap-1.5" style={{ color: colors.text }}>
                <Calendar size={14} className="text-muted-foreground" />
                <span>
                  {isAr
                    ? "الحد الأدنى لعمر حساب العضو المنضم:"
                    : "Minimum Member Account Age:"}
                </span>
              </label>
              <span
                className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg border"
                style={{
                  background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {config.minAccountAgeDays} {isAr ? "يوم" : "days"}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="number"
                min={0}
                max={365}
                disabled={readOnly}
                value={config.minAccountAgeDays}
                onChange={(e) =>
                  onChange({ minAccountAgeDays: Math.max(0, parseInt(e.target.value, 10) || 0) })
                }
                className="w-full sm:w-28 px-3.5 py-2 rounded-xl border text-sm font-mono font-bold outline-none focus:ring-1 focus:ring-white/20"
                style={{
                  background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />
              <div className="flex flex-wrap gap-1.5">
                {quickDays.map((item) => {
                  const isSelected = config.minAccountAgeDays === item.days;
                  return (
                    <button
                      key={item.days}
                      type="button"
                      disabled={readOnly}
                      onClick={() => onChange({ minAccountAgeDays: item.days })}
                      className="px-3 py-1.5 rounded-[10px] border text-xs font-semibold transition-all duration-150 active:scale-95"
                      style={{
                        background: isSelected
                          ? isDark
                            ? "rgba(255,255,255,0.1)"
                            : "rgba(0,0,0,0.08)"
                          : "transparent",
                        borderColor: isSelected ? colors.text : colors.border,
                        color: isSelected ? colors.text : colors.sub,
                      }}
                    >
                      {isAr ? item.labelAr : item.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="p-3.5 rounded-xl border flex items-start gap-2.5 text-xs leading-relaxed"
              style={{
                borderColor: colors.border,
                background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
                color: colors.sub,
              }}
            >
              <Info size={16} className="shrink-0 text-muted-foreground mt-0.5" />
              <span>
                {isAr
                  ? "أي حساب ينضم إلى السيرفر وكان تاريخ إنشائه أقل من هذه المدة سيُصنف تلقائياً كـ (وهمي Fake) وسيتم استبعاده من احتساب نقاط الداعي الصالحة."
                  : "Accounts younger than this threshold are marked as Fake and excluded from the inviter's valid net invite score."}
              </span>
            </div>
          </div>

          <hr style={{ borderColor: colors.border }} />

          {/* Count Leaves */}
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border transition-all"
            style={{
              borderColor: colors.border,
              background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
            }}
          >
            <div className="space-y-1">
              <span className="font-bold text-sm block" style={{ color: colors.text }}>
                {isAr ? "خصم النقاط عند مغادرة العضو (Count Leaves)" : "Count Leaves Penalty"}
              </span>
              <p className="text-xs" style={{ color: colors.sub }}>
                {isAr
                  ? "عندما يغادر عضو من السيرفر، يتم خصم نقطة من رصيد الداعي الذي دعاه تلقائياً لتحديث الصافي"
                  : "Deduct a point from the inviter whenever a member they invited leaves the server"}
              </p>
            </div>
            <Switch
              checked={config.countLeaves}
              disabled={readOnly}
              onCheckedChange={(val) => onChange({ countLeaves: val })}
              className="data-[state=checked]:bg-[#5865F2]"
            />
          </div>

          {/* Formula capsule */}
          <div
            className="p-3 rounded-xl border flex items-center justify-between gap-3 text-xs font-mono"
            style={{
              borderColor: colors.border,
              background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
            }}
          >
            <span className="text-muted-foreground font-sans">
              {isAr ? "معادلة احتساب الصافي:" : "Net Score Formula:"}
            </span>
            <span className="font-bold" style={{ color: colors.text }}>
              Net = Regular + Bonus - Leaves
            </span>
          </div>
        </div>
      </SectionCard>

      {/* ── Reward Roles Management ── */}
      <SectionCard
        title={isAr ? "رتب المكافآت التلقائية (Reward Roles)" : "Invite Reward Roles"}
        description={
          isAr
            ? "منح رتب تلقائية للأعضاء الداعين عند وصولهم إلى عدد دعوات معين (مثال: رتبة داعي مميز عند 5 دعوات)"
            : "Automatically assign roles to inviters when they reach specific net invite milestones"
        }
        icon={<Award size={20} />}
      >
        <div className="space-y-6">
          {/* Quick Primary Role Setting */}
          <div
            className="p-4 sm:p-5 rounded-2xl border space-y-4"
            style={{
              borderColor: colors.border,
              background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy size={18} className="text-amber-500" />
                <span className="text-xs font-bold" style={{ color: colors.text }}>
                  {isAr ? "رتبة المكافأة الأساسية (المستوى الأول):" : "Primary Reward Role (Tier 1):"}
                </span>
              </div>
              {config.rewardRoleId && (
                <div className="flex items-center gap-1.5">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: getRoleColor(config.rewardRoleId) }}
                  />
                  <span className="text-xs font-semibold" style={{ color: colors.text }}>
                    {roles.find((r) => r.id === config.rewardRoleId)?.name || "Role"}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold block mb-1.5" style={{ color: colors.sub }}>
                  {isAr ? "الرتبة:" : "Role:"}
                </label>
                <select
                  disabled={readOnly}
                  value={config.rewardRoleId || ""}
                  onChange={(e) => onChange({ rewardRoleId: e.target.value || null })}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm appearance-none outline-none focus:ring-2 focus:ring-orange-500/20 font-medium"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.03)" : "#FFFFFF",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                >
                  <option value="">{isAr ? "بدون رتبة (معطل)" : "No role (Disabled)"}</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1.5" style={{ color: colors.sub }}>
                  {isAr ? "الحد الأدنى لعدد الدعوات (Threshold):" : "Invites Threshold:"}
                </label>
                <input
                  type="number"
                  min={1}
                  disabled={readOnly || !config.rewardRoleId}
                  value={config.rewardThreshold || 5}
                  onChange={(e) =>
                    onChange({ rewardThreshold: Math.max(1, parseInt(e.target.value, 10) || 1) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono font-bold outline-none focus:ring-2 focus:ring-orange-500/20 disabled:opacity-50"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Multi-Tier Milestones Ladder */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold block" style={{ color: colors.text }}>
                {isAr ? "مستويات إضافية متعددة (Milestone Ladder):" : "Multi-Tier Milestones Ladder:"}
              </span>
              <span className="text-xs font-mono" style={{ color: colors.sub }}>
                {rewardRoles.length} {isAr ? "مستويات مضافة" : "tiers added"}
              </span>
            </div>

            {rewardRoles.length > 0 ? (
              <div className="space-y-2.5">
                {rewardRoles.map((tier, index) => {
                  const roleObj = roles.find((r) => r.id === tier.roleId);
                  const roleColor = getRoleColor(tier.roleId);
                  return (
                    <div
                      key={tier.roleId}
                      className="flex items-center justify-between p-3.5 rounded-2xl border transition-all hover:shadow-sm"
                      style={{
                        borderColor: colors.border,
                        background: isDark ? "rgba(255,255,255,0.02)" : "#FFFFFF",
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Milestone Step Pill */}
                        <div
                          className="px-3 py-1 rounded-xl text-xs font-black font-mono flex items-center gap-1.5 shrink-0"
                          style={{
                            background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                            color: colors.text,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          <span>🎯</span>
                          <span>{tier.threshold} {isAr ? "دعوة" : "invites"}</span>
                        </div>

                        {/* Connector Arrow */}
                        <span className="text-muted-foreground text-xs shrink-0">
                          {isAr ? "←" : "→"}
                        </span>

                        {/* Role Chip */}
                        <div
                          className="px-3 py-1 rounded-xl border text-xs font-bold flex items-center gap-2 truncate"
                          style={{
                            background: `${roleColor}12`,
                            borderColor: `${roleColor}35`,
                            color: colors.text,
                          }}
                        >
                          <div
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: roleColor }}
                          />
                          <span className="truncate">@{roleObj?.name || tier.roleId}</span>
                        </div>
                      </div>

                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTier(tier.roleId)}
                          className="p-1.5 rounded-[10px] border text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                          style={{ borderColor: colors.border }}
                          title={isAr ? "حذف المستوى" : "Remove Tier"}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                className="p-4 rounded-2xl border border-dashed text-center text-xs"
                style={{ borderColor: colors.border, color: colors.sub }}
              >
                {isAr
                  ? "لا توجد مستويات إضافية بعد. يمكنك إضافة رتب متعددة عند 10، 25، 50 دعوة..."
                  : "No additional tiers added yet. You can reward members as they hit 10, 25, 50 invites..."}
              </div>
            )}

            {/* Add Tier Inline Bar */}
            {!readOnly && (
              <div
                className="p-3.5 rounded-2xl border space-y-3"
                style={{
                  borderColor: colors.border,
                  background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
                }}
              >
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <select
                    value={newTierRole}
                    onChange={(e) => setNewTierRole(e.target.value)}
                    className="w-full sm:w-1/2 px-3.5 py-2 rounded-xl border text-xs outline-none font-medium"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.03)" : "#FFFFFF",
                      borderColor: colors.border,
                      color: colors.text,
                    }}
                  >
                    <option value="">{isAr ? "اختر رتبة المكافأة..." : "Select reward role..."}</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        @{r.name}
                      </option>
                    ))}
                  </select>

                  <div className="relative w-full sm:w-1/3">
                    <input
                      type="number"
                      placeholder={isAr ? "عدد الدعوات" : "Invites required"}
                      value={newTierThreshold}
                      onChange={(e) => setNewTierThreshold(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border text-xs font-mono font-bold outline-none"
                      style={{
                        background: isDark ? "rgba(255,255,255,0.03)" : "#FFFFFF",
                        borderColor: colors.border,
                        color: colors.text,
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!newTierRole}
                    onClick={handleAddTier}
                    className="w-full sm:w-auto px-4 py-2 rounded-[10px] text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-all duration-200 hover:brightness-110 active:scale-95 disabled:opacity-50 shrink-0"
                    style={{ backgroundColor: "#5865F2" }}
                  >
                    <Plus size={14} />
                    <span>{isAr ? "إضافة مستوى" : "Add Tier"}</span>
                  </button>
                </div>

                {/* Quick Threshold Presets */}
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="text-[11px]" style={{ color: colors.sub }}>
                    {isAr ? "مقترحات سريعة:" : "Quick suggestions:"}
                  </span>
                  {quickMilestones.map((milestone) => (
                    <button
                      key={milestone}
                      type="button"
                      onClick={() => setNewTierThreshold(String(milestone))}
                      className="px-2 py-0.5 rounded-[10px] border text-[11px] font-mono font-bold hover:scale-105 transition-all"
                      style={{
                        borderColor: colors.border,
                        background: isDark ? "rgba(255,255,255,0.04)" : "#FFFFFF",
                        color: colors.text,
                      }}
                    >
                      {milestone}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

