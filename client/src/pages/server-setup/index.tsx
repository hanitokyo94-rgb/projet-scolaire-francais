import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Globe, MessageSquare, Zap, ShieldOff, CheckCircle2, Settings as SettingsIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import ProModal from "@/pages/pro-page";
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
import { PageShell, PageHeader, SectionCard, SettingRow, SaveBar, TagMultiSelect } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import type { SelectOption } from "@/components/ui/custom-select";
import { LanguageSelect } from "./components/LanguageSelect";
import {
  getServerSetupT, defaultServerSetup, normalizeServerSetup, serverSetupPayload,
  type ServerSetupConfig, type ResponseMethod,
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
  const { lang, isAr, _ } = useTranslation();
  const t = getServerSetupT(lang);

  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_server_setup");
  const { toast } = useToast();

  const [showProModal, setShowProModal] = useState(false);
  const [proModalPlan, setProModalPlan] = useState<"PRO" | "MAX">("PRO");
  const [isSaving, setIsSaving] = useState(false);

  // `/settings/get` returns a map keyed by guildId; slice out this guild's entry.
  const normalize = useCallback(
    (raw: ServerSetupConfig) => normalizeServerSetup((raw as unknown as Record<string, any>)?.[guildId ?? ""]),
    [guildId],
  );
  const {
    data: cfg, setData: setCfg, initial, loading: configLoading, commit: commitConfig,
  } = useGuildConfig<ServerSetupConfig>({
    endpoint: "/settings/get",
    defaultData: defaultServerSetup,
    enabled: Boolean(guildId),
    normalize,
  });
  const { dirty, commit: commitDirty } = useDirtyState(cfg, initial);

  const { channels: allChannels, loading: guildDataLoading } = useGuildData(guildId);
  const channelOptions = useMemo<SelectOption[]>(
    () => allChannels
      .filter((c) => Number(c.type) === 0 || Number(c.type) === 5)
      .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [allChannels],
  );

  const subQuery = useQuery<any>({
    queryKey: ["subscription", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => {
      try { return (await api.get(`/subscriptions/${guildId}`)).data.subscription; }
      catch { return null; }
    },
  });
  const subscription = subQuery.data ?? null;
  const loadingSub = subQuery.isPending;
  const hasSub = !!subscription && subscription.status === "active";
  const subLevel = subLevelOf(subscription);

  const persist = useCallback(async (c: ServerSetupConfig) => {
    if (!guildId) return;
    await api.post(`/settings/update`, serverSetupPayload(guildId, c));
  }, [guildId]);

  const patch = (p: Partial<ServerSetupConfig>) => setCfg((c) => ({ ...c, ...p }));

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await persist(cfg);
      commitConfig(cfg);
      commitDirty(cfg);
      toast({ title: t.saved });
    } catch {
      toast({ variant: "destructive", title: t.error });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => { if (initial) setCfg(() => initial); };

  const onPlanChange = (plan: string) => {
    if (plan === "MAX" && subLevel !== "MAX") { setProModalPlan("MAX"); setShowProModal(true); return; }
    if (plan === "PRO") {
      if (subLevel === "free") { setProModalPlan("PRO"); setShowProModal(true); return; }
      if (subLevel === "MAX") return;
    }
    patch({ plan });
  };

  if (configLoading || guildDataLoading) return <PageShell maxWidth="xl" loading />;

  const rm = cfg.responseMethod;
  const showExceptions = rm === "mention" || rm === "nickname";
  const selectTriggerCls = `w-full h-12 rounded-xl px-4 text-sm ${isAr ? "text-right" : "text-left"}`;
  const selectTriggerStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };
  const inputCls = `w-full h-12 rounded-xl px-4 text-sm outline-none transition-all ${isAr ? "text-right" : "text-left"}`;
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };

  const planButtons: { id: string; label: string; styles?: React.CSSProperties }[] = [
    { id: "free", label: t.free },
    { id: "PRO", label: "PRO" },
    { id: "MAX", label: "MAX ∞", styles: cfg.plan === "MAX" ? { background: "linear-gradient(135deg, #7c3aed, #4f46e5)" } : undefined },
  ];

  return (
    <PageShell maxWidth="xl">
      <PageHeader
        title={t.title}
        description={t.desc}
        icon={<SettingsIcon className="w-5 h-5" />}
      />

      {readOnly && <ReadOnlyBanner />}

      <SectionCard accent={cfg.enabled}>
        <SettingRow
          label="Agent AI Chat"
          hint={_("تفعيل أو تعطيل استجابات الذكاء الاصطناعي.", "Enable or disable AI responses.")}
          icon={<Zap className="w-[18px] h-[18px]" style={{ color: cfg.enabled ? BRAND_ORANGE : colors.sub }} />}
          iconColor={cfg.enabled ? BRAND_ORANGE : colors.sub}
        >
          <Switch checked={cfg.enabled} disabled={readOnly} onCheckedChange={(v) => patch({ enabled: v })} className="data-[state=checked]:bg-orange-500" />
        </SettingRow>
      </SectionCard>

      <SectionCard title={t.plan} description={t.planDesc}>
        <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}`, background: isDark ? "rgba(255,255,255,0.02)" : "#F5F5F5" }}>
          {planButtons.map((p) => {
            const active = cfg.plan === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onPlanChange(p.id)}
                disabled={loadingSub || readOnly}
                className={`flex-1 py-3 text-sm font-medium transition-all ${active && p.id !== "MAX" ? "bg-orange-500 text-white" : ""} ${active && p.id === "MAX" ? "text-white" : ""}`}
                style={active ? (p.styles || {}) : { color: colors.sub }}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className={`text-xs mt-3 ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
          {cfg.plan === "free" ? t.freeDesc : cfg.plan === "MAX" ? t.maxDesc : t.proDesc}
        </div>
        <div className="flex items-center justify-between pt-3 mt-3" style={{ borderTop: `1px solid ${colors.border}` }}>
          {loadingSub ? (
            <div className="flex items-center gap-2 text-xs" style={{ color: colors.sub }}><Loader2 className="w-3 h-3 animate-spin" /></div>
          ) : hasSub ? (
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-xs" style={{ color: colors.sub }}>{t.activeSub}</span>
              {subscription?.expiresAt && <span className="text-xs" style={{ color: colors.sub }}>· {new Date(subscription.expiresAt).toLocaleDateString(isAr ? "ar-SA" : "en-US")}</span>}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: colors.border }} />
              <span className="text-xs" style={{ color: colors.sub }}>{t.noSub}</span>
            </div>
          )}
          {!hasSub && (
            <button onClick={() => setShowProModal(true)} className="text-xs underline underline-offset-2 transition-colors hover:opacity-80" style={{ color: BRAND_ORANGE }}>
              {t.upgrade}
            </button>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title={t.lang}
        description={t.langDesc}
        icon={<Globe className="w-[18px] h-[18px]" />}
        iconColor={colors.sub}
      >
        <LanguageSelect value={cfg.language} onChange={(v) => patch({ language: v })} isAr={isAr} />
      </SectionCard>

      <SectionCard
        title={t.response}
        description={t.responseDesc}
        icon={<MessageSquare className="w-[18px] h-[18px]" />}
        iconColor={colors.sub}
      >
        <div className="space-y-4">
          <Select value={rm} onValueChange={(v) => patch({ responseMethod: v as ResponseMethod })}>
            <SelectTrigger className={selectTriggerCls} style={selectTriggerStyle}>
              <SelectValue placeholder={isAr ? "اختر طريقة الرد" : "Select response method"} />
            </SelectTrigger>
            <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
              <SelectItem value="mention" className="py-3">{t.mention}</SelectItem>
              <SelectItem value="channel" className="py-3">{t.channel}</SelectItem>
              <SelectItem value="nickname" className="py-3">{t.nickname}</SelectItem>
            </SelectContent>
          </Select>

          {rm === "channel" && (
            <div className="space-y-2 pt-1">
              <label className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{isAr ? "اختر القناة" : "Select Channel"}</label>
              <Select value={cfg.responseChannel} onValueChange={(v) => patch({ responseChannel: v })}>
                <SelectTrigger className={selectTriggerCls.replace("h-12", "h-11")} style={selectTriggerStyle}>
                  <SelectValue placeholder={isAr ? "اختر القناة" : "Select Channel"} />
                </SelectTrigger>
                <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                  {channelOptions.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {rm === "nickname" && (
            <div className="space-y-2 pt-1">
              <label className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{isAr ? "الكنية المخصصة" : "Custom Nickname"}</label>
              <input type="text" value={cfg.responseNickname} onChange={(e) => patch({ responseNickname: e.target.value })} placeholder={isAr ? "مثال: Dodo" : "e.g. Dodo"} className={inputCls} style={inputStyle} />
            </div>
          )}

          {showExceptions && (
            <div className="space-y-5 pt-3" style={{ borderTop: `1px solid ${colors.border}` }}>
              <div className="space-y-2">
                <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                  <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#4ade80" }} />
                  <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>{t.allowedChannels}</label>
                </div>
                <p className={`text-[10px] ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.allowedDesc}</p>
                <TagMultiSelect
                  value={cfg.allowedChannels}
                  onChange={(next) => patch({ allowedChannels: next })}
                  options={channelOptions}
                  placeholder={isAr ? "أضف قناة..." : "Add channel..."}
                  disabled={readOnly}
                />
              </div>
              <div className="space-y-2">
                <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                  <ShieldOff className="w-3.5 h-3.5" style={{ color: "#f87171" }} />
                  <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>{t.blockedChannels}</label>
                </div>
                <p className={`text-[10px] ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.blockedDesc}</p>
                <TagMultiSelect
                  value={cfg.blockedChannels}
                  onChange={(next) => patch({ blockedChannels: next })}
                  options={channelOptions}
                  placeholder={isAr ? "أضف قناة..." : "Add channel..."}
                  disabled={readOnly}
                />
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}

      {showProModal && <ProModal lang={lang} onClose={() => setShowProModal(false)} planType={proModalPlan} />}
    </PageShell>
  );
}
