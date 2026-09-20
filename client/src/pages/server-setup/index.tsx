import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Trash2 } from "@/components/ui/glass-icons";
import { ArrowRightLeft, CheckCircle2, Cpu, Globe, MessageSquare, SettingsIcon, ShieldOff, Zap } from "@/components/ui/glass-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { UpgradeRequiredModal } from "@/components/dashboard";
import { useParams } from "wouter";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { BRAND_ORANGE } from "@/lib/brand";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { SectionCard } from "@/components/ui/section-card";
import {
  PageShell,
  PageHeader,
  SettingRow,
  SaveBar,
  TagMultiSelect,
  ProLockedArea,
} from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { DataTransferModal } from "@/components/billing/DataTransferModal";
import { DataDeletionModal } from "@/components/billing/DataDeletionModal";
import { useBillingApi } from "@/hooks/useBillingApi";
import type { SelectOption } from "@/components/ui/custom-select";
import { LanguageSelect } from "./components/LanguageSelect";
import {
  getServerSetupT,
  defaultServerSetup,
  normalizeServerSetup,
  serverSetupPayload,
  type ServerSetupConfig,
  type ResponseMethod,
} from "./constants";
type SubLevel = "free" | "PRO" | "MAX";
function subLevelOf(subscription: any): SubLevel {
  if (!subscription || subscription.status !== "active") return "free";
  if (subscription.plan === "max_monthly") return "MAX";
  if (subscription.plan === "monthly") return "PRO";
  return "free";
}
export default function ServerSetup() {
  const { isDark, colors } = useAppTheme();
  const { lang, isAr, t } = useTranslation();
  const tLocal = getServerSetupT(lang);
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_server_setup");
  const { toast } = useToast();
  const [showProModal, setShowProModal] = useState(false);
  const [proModalPlan, setProModalPlan] = useState<"PRO" | "MAX">("PRO");
  const [isSaving, setIsSaving] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const billingApi = useBillingApi(guildId);
  const { data: balance } = billingApi.useBalance();
  // `/settings/get` returns a map keyed by guildId; slice out this guild's entry.
  const normalize = useCallback(
    (raw: ServerSetupConfig) =>
      normalizeServerSetup(
        (raw as unknown as Record<string, any>)?.[guildId ?? ""],
      ),
    [guildId],
  );
  const {
    data: cfg,
    setData: setCfg,
    initial,
    loading: configLoading,
    commit: commitConfig,
  } = useGuildConfig<ServerSetupConfig>({
    endpoint: "/settings/get",
    defaultData: defaultServerSetup,
    enabled: Boolean(guildId),
    normalize,
  });
  const { dirty, commit: commitDirty } = useDirtyState(cfg, initial);
  const { channels: allChannels, loading: guildDataLoading } =
    useGuildData(guildId);
  const channelOptions = useMemo<SelectOption[]>(
    () =>
      allChannels
        .filter((c) => Number(c.type) === 0 || Number(c.type) === 5)
        .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [allChannels],
  );
  const subQuery = useQuery<any>({
    queryKey: ["subscription", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => {
      try {
        return (await api.get(`/subscriptions/${guildId}`)).data.subscription;
      } catch {
        return null;
      }
    },
  });
  const subscription = subQuery.data ?? null;
  const loadingSub = subQuery.isPending;
  const hasSub = !!subscription && subscription.status === "active";
  const subLevel = subLevelOf(subscription);
  // Model tier + data transfer are admin-gated (dormant in default mode —
  // the bespoke plan gating below is untouched).
  const { locked: modelTierLocked } = useGate("server-setup", "serversetup.modelTier");
  const { locked: dataTransferLocked } = useGate("server-setup", "serversetup.dataTransfer");

  const tiersQuery = useQuery<any>({
    queryKey: ["/api/billing/model-tiers"],
    queryFn: async () => {
      try {
        return (await api.get("/billing/model-tiers")).data.tiers;
      } catch {
        return [];
      }
    },
  });
  const allTiers = tiersQuery.data || [];

  const tierIcons: Record<string, string> = {
    lite: "/tiers/tier-lite.png",
    standard: "/tiers/tier-standard.png",
    pro: "/tiers/tier-pro.png",
    ultra: "/tiers/tier-ultra.png",
  };

  const plansQuery = useQuery<any>({
    queryKey: ["/api/billing/plans"],
    queryFn: async () => {
      try {
        return (await api.get("/billing/plans")).data.plans;
      } catch {
        return [];
      }
    },
  });
  const allPlans = plansQuery.data || [];
  const currentPlanCode = (cfg.plan || "free").toLowerCase();
  const currentPlanObj = allPlans.find((p: any) => p.code?.toLowerCase() === currentPlanCode);
  const allowedTierKeys: string[] = currentPlanObj?.features?.allowedModelTiers ||
    (currentPlanCode === "max" ? ["lite", "standard", "pro", "ultra"] : currentPlanCode === "pro" ? ["lite", "standard", "pro"] : ["lite"]);
  const tierUnlocked = (tier: string) => allowedTierKeys.includes(tier);
  // A tier the plan no longer supports (e.g. after a downgrade) cannot stay
  // selected — fall back to Automatic once plans/tiers have loaded.
  useEffect(() => {
    if (tiersQuery.isPending || plansQuery.isPending) return;
    if (cfg.preferredTier && cfg.preferredTier !== "auto" && !tierUnlocked(cfg.preferredTier)) {
      patch({ preferredTier: "auto" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiersQuery.isPending, plansQuery.isPending, currentPlanCode, cfg.preferredTier]);
  const persist = useCallback(
    async (c: ServerSetupConfig) => {
      if (!guildId) return;
      await api.post(`/settings/update`, serverSetupPayload(guildId, c));
    },
    [guildId],
  );
  const patch = (p: Partial<ServerSetupConfig>) =>
    setCfg((c) => ({ ...c, ...p }));
  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await persist(cfg);
      commitConfig(cfg);
      commitDirty(cfg);
      toast({ title: tLocal.saved });
    } catch {
      toast({ variant: "destructive", title: tLocal.error });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => {
    if (initial) setCfg(() => initial);
  };
  const onPlanChange = (plan: string) => {
    if (plan === "MAX" && subLevel !== "MAX") {
      setProModalPlan("MAX");
      setShowProModal(true);
      return;
    }
    if (plan === "PRO") {
      if (subLevel === "free") {
        setProModalPlan("PRO");
        setShowProModal(true);
        return;
      }
      if (subLevel === "MAX") return;
    }
    patch({ plan });
  };
  if (configLoading || guildDataLoading)
    return (
      <PageShell loading>
        <></>
      </PageShell>
    );
  const rm = cfg.responseMethod;
  const showExceptions = rm === "mention" || rm === "nickname";
  const selectTriggerCls = `w-full h-12 rounded-xl px-4 text-sm ${isAr ? "text-right" : "text-left"}`;
  const selectTriggerStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    borderColor: colors.border,
    color: colors.text,
  };
  const inputCls = `w-full h-12 rounded-xl px-4 text-sm outline-none transition-none ${isAr ? "text-right" : "text-left"}`;
  const inputStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  const planButtons: {
    id: string;
    label: string;
    styles?: React.CSSProperties;
  }[] = [
    { id: "free", label: tLocal.free },
    { id: "PRO", label: "PRO" },
    {
      id: "MAX",
      label: "MAX ∞",
      styles:
        cfg.plan === "MAX"
          ? { background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }
          : undefined,
    },
  ];
  return (
    <PageShell>
      {" "}
    <PageHeader
      title={tLocal.title}
      description={tLocal.desc}
    />{" "}
      {readOnly && <ReadOnlyBanner />}{" "}
      <SectionCard>
        {" "}
        <SettingRow
          label="Agent AI Chat"
          hint={t("enable_or_disable_ai")}
        >
          {" "}
          <Switch
            checked={cfg.enabled}
            disabled={readOnly}
            onCheckedChange={(v) => patch({ enabled: v })}
          />{" "}
        </SettingRow>{" "}
      </SectionCard>{" "}
      <SectionCard>
        {" "}
        <SettingRow
          label={tLocal.prefix}
          hint={tLocal.prefixDesc}
        >
          {" "}
          <Input
            value={cfg.prefix || ""}
            disabled={readOnly}
            onChange={(e) => patch({ prefix: e.target.value })}
            placeholder="!"
            maxLength={8}
            dir="ltr"
            style={inputStyle}
            className="w-28 h-10 text-center font-mono text-sm rounded-xl"
          />{" "}
        </SettingRow>{" "}
      </SectionCard>{" "}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {" "}
        <SectionCard
          title={tLocal.plan}
          description={tLocal.planDesc}
        >
          {" "}
          <div
            className="flex rounded-xl overflow-hidden"
            style={{
              border: `1px solid ${colors.border}`,
              background: isDark ? "rgba(255,255,255,0.02)" : "#ffffff",
            }}
          >
            {" "}
            {planButtons.map((p) => {
              const active = cfg.plan === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onPlanChange(p.id)}
                  disabled={loadingSub || readOnly}
                  className={`flex-1 py-3 text-sm font-medium transition-all ${active && p.id !== "MAX" ? "bg-muted text-foreground" : ""} ${active && p.id === "MAX" ? "text-white" : ""}`}
                  style={active ? p.styles || {} : { color: colors.sub }}
                >
                  {" "}
                  {p.label}{" "}
                </button>
              );
            })}{" "}
          </div>{" "}
          <div
            className={`text-xs mt-3 ${isAr ? "text-right" : "text-left"}`}
            style={{ color: colors.sub }}
          >
            {" "}
            {cfg.plan === "free"
              ? tLocal.freeDesc
              : cfg.plan === "MAX"
                ? tLocal.maxDesc
                : tLocal.proDesc}{" "}
          </div>{" "}
          <div
            className="flex items-center justify-between pt-3 mt-3"
            style={{ borderTop: `1px solid ${colors.border}` }}
          >
            {" "}
            {loadingSub ? (
              <div
                className="flex items-center gap-2 text-xs"
                style={{ color: colors.sub }}
              >
                <Loader2 className="w-3 h-3 animate-spin" />
              </div>
            ) : hasSub ? (
              <div className="flex items-center gap-2">
                {" "}
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />{" "}
                <span className="text-xs" style={{ color: colors.sub }}>
                  {tLocal.activeSub}
                </span>{" "}
                {subscription?.expiresAt && (
                  <span className="text-xs" style={{ color: colors.sub }}>
                    ·{" "}
                    {new Date(subscription.expiresAt).toLocaleDateString(
                      isAr ? "ar-SA" : "en-US",
                    )}
                  </span>
                )}{" "}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {" "}
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: colors.border }}
                />{" "}
                <span className="text-xs" style={{ color: colors.sub }}>
                  {tLocal.noSub}
                </span>{" "}
              </div>
            )}{" "}
            {!hasSub && (
              <button
                onClick={() => setShowProModal(true)}
                className="text-xs underline underline-offset-2 transition-colors hover:opacity-80"
                style={{ color: BRAND_ORANGE }}
              >
                {" "}
                {tLocal.upgrade}{" "}
              </button>
            )}{" "}
          </div>{" "}
        </SectionCard>{" "}
        <SectionCard
          title={tLocal.lang}
          description={tLocal.langDesc}
        >
          {" "}
          <LanguageSelect
            value={cfg.language}
            onChange={(v) => patch({ language: v })}
            isAr={isAr}
          />{" "}
        </SectionCard>
      </div>

      {/* Model Tier (Intelligence Level) Selection */}
      <ProLockedArea locked={modelTierLocked} plan="PRO" feature="مستوى الذكاء المتقدم">
      <SectionCard
        title={tLocal.tier}
        description={tLocal.tierDesc}
        >
        <div className="space-y-3">
          <Select
            value={cfg.preferredTier || "auto"}
            onValueChange={(v) => patch({ preferredTier: v })}
            disabled={readOnly}
          >
            <SelectTrigger
              className={selectTriggerCls}
              style={selectTriggerStyle}
            >
              <SelectValue placeholder={tLocal.autoTier} />
            </SelectTrigger>
            <SelectContent
              style={{
                background: colors.card,
                borderColor: colors.border,
                color: colors.text,
              }}
            >
              <SelectItem value="auto">
                {tLocal.autoTier}
              </SelectItem>
              {allTiers.map((t: any) => {
                const unlocked = tierUnlocked(t.tier);
                // Locks are monochrome and quiet: a small lock glyph plus the
                // minimum plan that unlocks the tier (ultra needs MAX).
                const requiredPlan = t.tier === "ultra" ? "MAX" : "PRO";
                return (
                  <SelectItem key={t.tier} value={t.tier} disabled={!unlocked}>
                    <span className={`flex items-center gap-2 ${unlocked ? "" : "opacity-60"}`}>
                      {tierIcons[t.tier] && (
                        <img
                          src={tierIcons[t.tier]}
                          alt=""
                          className="tier-glyph w-5 h-5 object-contain"
                        />
                      )}
                      {t.label || t.tier.toUpperCase()} {isAr ? `(مضاعف الاستهلاك ×${t.multiplier})` : `(Multiplier ×${t.multiplier})`}
                      {!unlocked && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-medium"
                          style={{ color: colors.sub }}
                        >
                          <Lock className="w-3 h-3" />
                          {requiredPlan}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          <p className="text-xs" style={{ color: colors.sub }}>
            {isAr
              ? "يتم اختيار أفضل وأسرع نموذج متاح أوتوماتيكياً ضمن الفئة المحددة لتوفير أفضل أداء بأقل تكلفة."
              : "The bot automatically routes to the fastest and healthiest model within your selected tier."}
          </p>
        </div>
      </SectionCard>
      </ProLockedArea>
      <SectionCard
        title={tLocal.response}
        description={tLocal.responseDesc}
        >
        {" "}
        <div className="space-y-4">
          {" "}
          <Select
            value={rm}
            onValueChange={(v) =>
              patch({ responseMethod: v as ResponseMethod })
            }
          >
            {" "}
            <SelectTrigger
              className={selectTriggerCls}
              style={selectTriggerStyle}
            >
              {" "}
              <SelectValue
                placeholder={
                  isAr ? "اختر طريقة الرد" : "Select response method"
                }
              />{" "}
            </SelectTrigger>{" "}
            <SelectContent
              style={{
                background: colors.card,
                borderColor: colors.border,
                color: colors.text,
              }}
            >
              {" "}
              <SelectItem value="mention" className="py-3">
                {tLocal.mention}
              </SelectItem>{" "}
              <SelectItem value="channel" className="py-3">
                {tLocal.channel}
              </SelectItem>{" "}
              <SelectItem value="nickname" className="py-3">
                {tLocal.nickname}
              </SelectItem>{" "}
            </SelectContent>{" "}
          </Select>{" "}
          {rm === "channel" && (
            <div className="space-y-2 pt-1">
              {" "}
              <label
                className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`}
                style={{ color: colors.sub }}
              >
                {isAr ? "اختر القناة" : "Select Channel"}
              </label>{" "}
              <Select
                value={cfg.responseChannel}
                onValueChange={(v) => patch({ responseChannel: v })}
              >
                {" "}
                <SelectTrigger
                  className={selectTriggerCls.replace("h-12", "h-11")}
                  style={selectTriggerStyle}
                >
                  {" "}
                  <SelectValue
                    placeholder={isAr ? "اختر القناة" : "Select Channel"}
                  />{" "}
                </SelectTrigger>{" "}
                <SelectContent
                  style={{
                    background: colors.card,
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                >
                  {" "}
                  {channelOptions.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}{" "}
                </SelectContent>{" "}
              </Select>{" "}
            </div>
          )}{" "}
          {rm === "nickname" && (
            <div className="space-y-2 pt-1">
              {" "}
              <label
                className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`}
                style={{ color: colors.sub }}
              >
                {isAr ? "الكنية المخصصة" : "Custom Nickname"}
              </label>{" "}
              <input
                type="text"
                value={cfg.responseNickname}
                onChange={(e) => patch({ responseNickname: e.target.value })}
                placeholder={isAr ? "مثال: Dodo" : "e.g. Dodo"}
                className={inputCls}
                style={inputStyle}
              />{" "}
            </div>
          )}{" "}
          {showExceptions && (
            <div
              className="space-y-5 pt-3"
              style={{ borderTop: `1px solid ${colors.border}` }}
            >
              {" "}
              <div className="space-y-2">
                {" "}
                <div
                  className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}
                >
                  {" "}
                  <CheckCircle2
                    className="w-3.5 h-3.5"
                    style={{ color: "#4ade80" }}
                  />{" "}
                  <label
                    className="text-[10px] uppercase tracking-widest"
                    style={{ color: colors.sub }}
                  >
                    {tLocal.allowedChannels}
                  </label>{" "}
                </div>{" "}
                <p
                  className={`text-[10px] ${isAr ? "text-right" : "text-left"}`}
                  style={{ color: colors.sub }}
                >
                  {tLocal.allowedDesc}
                </p>{" "}
                <TagMultiSelect
                  value={cfg.allowedChannels}
                  onChange={(next) => patch({ allowedChannels: next })}
                  options={channelOptions}
                  placeholder={isAr ? "أضف قناة..." : "Add channel..."}
                  disabled={readOnly}
                />{" "}
              </div>{" "}
              <div className="space-y-2">
                {" "}
                <div
                  className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}
                >
                  {" "}
                  <ShieldOff
                    className="w-3.5 h-3.5"
                    style={{ color: "#f87171" }}
                  />{" "}
                  <label
                    className="text-[10px] uppercase tracking-widest"
                    style={{ color: colors.sub }}
                  >
                    {tLocal.blockedChannels}
                  </label>{" "}
                </div>{" "}
                <p
                  className={`text-[10px] ${isAr ? "text-right" : "text-left"}`}
                  style={{ color: colors.sub }}
                >
                  {tLocal.blockedDesc}
                </p>{" "}
                <TagMultiSelect
                  value={cfg.blockedChannels}
                  onChange={(next) => patch({ blockedChannels: next })}
                  options={channelOptions}
                  placeholder={isAr ? "أضف قناة..." : "Add channel..."}
                  disabled={readOnly}
                />{" "}
              </div>{" "}
            </div>
          )}{" "}
        </div>{" "}
      </SectionCard>{" "}
      {/* Server Data: transfer + deletion */}
      <ProLockedArea locked={dataTransferLocked} plan="PRO" feature="نقل بيانات السيرفر">
      <SectionCard
        className="relative overflow-hidden"
      >
        <div
          className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            isAr ? "sm:flex-row-reverse" : ""
          }`}
        >
          <div className={isAr ? "text-right" : "text-left"}>
            <h4 className="text-sm font-bold" style={{ color: colors.text }}>
              {isAr ? "نقل بيانات السيرفر" : "Server Data Transfer"}
            </h4>
            <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
              {isAr
                ? "نقل الرصيد والاشتراك وإعدادات البوت بالكامل إلى سيرفر ديسكورد آخر (مرة كل 14 يومًا)."
                : "Move AI balance, subscription, and configuration to another Discord server (once every 14 days)."}
            </p>
          </div>
          <button
            onClick={() => setIsTransferOpen(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold transition-all hover:opacity-90 flex items-center gap-2 shrink-0 shadow-sm"
            style={{ background: "hsl(var(--brand))", color: "hsl(var(--brand-foreground))" }}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>{isAr ? "نقل البيانات" : "Transfer Data"}</span>
          </button>
        </div>
      </SectionCard>
      </ProLockedArea>

      <SectionCard
        className="relative overflow-hidden"
      >
        <div
          className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            isAr ? "sm:flex-row-reverse" : ""
          }`}
        >
          <div className={isAr ? "text-right" : "text-left"}>
            <h4 className="text-sm font-bold" style={{ color: colors.text }}>
              {isAr ? "حذف بيانات السيرفر نهائيًا" : "Permanent Server Data Deletion"}
            </h4>
            <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
              {isAr
                ? "مسح كافة السجلات والرصيد والاشتراكات ومحادثات الـ AI نهائيًا وفق معاي GDPR."
                : "Permanently purge all records, balances, subscriptions, and AI memory per GDPR guidelines."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsDeleteOpen(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 shrink-0 shadow-sm"
            style={{ 
              background: "transparent",
              borderColor: colors.border,
              color: colors.text 
            }}
          >
            <Trash2 className="w-3.5 h-3.5" style={{ color: "#ef4444" }} />
            <span>{isAr ? "حذف البيانات" : "Delete Data"}</span>
          </button>
        </div>
      </SectionCard>

      {!readOnly && (
        <SaveBar
          dirty={dirty}
          saving={isSaving}
          onSave={handleSave}
          onReset={reset}
        />
      )}{" "}
      {guildId && (
        <>
          <DataTransferModal
            isOpen={isTransferOpen}
            onClose={() => setIsTransferOpen(false)}
            guildId={guildId}
            currentBalance={balance?.balance || 0}
            currentPlan={subscription?.planCode || subscription?.plan || "Free"}
          />
          <DataDeletionModal
            isOpen={isDeleteOpen}
            onClose={() => setIsDeleteOpen(false)}
            guildId={guildId}
          />
        </>
      )}{" "}
      {showProModal && (
        <UpgradeRequiredModal
          plan={proModalPlan}
          feature={isAr ? "إعدادات السيرفر المتقدمة" : "Advanced server setup"}
          onClose={() => setShowProModal(false)}
        />
      )}{" "}
    </PageShell>
  );
}
