import { Zap, Shield } from "@/components/ui/glass-icons";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useParams } from "wouter";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { PageShell, PageHeader, SaveBar, ProLockedArea } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { BRAND_ORANGE } from "@/lib/brand";
import {
  RULES,
  DEFAULT_SETTINGS,
  normalizeProtection,
  type ProtectionConfig,
} from "./constants";
import { ProtectionRule } from "./components/ProtectionRule";
import { WhitelistSection } from "./components/WhitelistSection";
import { AutoRestoreSection } from "./components/AutoRestoreSection";
import { LogChannelSection } from "./components/LogChannelSection";

// Anti-nuke guards (channel/role create+delete) share ONE gate id.
const ANTI_NUKE_IDS = ["antiChannelCreate", "antiChannelDelete", "antiRoleDelete"];

export default function Protection() {
  const { isDark, colors } = useAppTheme();
  const { t } = useTranslation();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_protection");
  const { hasProAccess: protectionPro, loading: protectionPlanLoading } = useGuildPlan(guildId);
  const premiumLocked = !protectionPlanLoading && !protectionPro;
  const { locked: aiNsfwFreed } = useGate("protection", "protection.aiNsfw", false);
  const { locked: autoRestoreFreed } = useGate("protection", "protection.autoRestore", false);
  // Admin-overridable gates (dormant while mode === "default").
  const { locked: antiRaidLocked } = useGate("protection", "protection.antiRaid", false);
  const { locked: antiNukeLocked } = useGate("protection", "protection.antiNuke", false);
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const {
    data: settings,
    setData: setSettings,
    initial,
    loading: configLoading,
    commit: commitConfig,
    error: configError,
  } = useGuildConfig<ProtectionConfig>({
    endpoint: `/protection/${guildId}`,
    defaultData: DEFAULT_SETTINGS,
    enabled: Boolean(guildId),
    normalize: normalizeProtection,
  });
  const { dirty: hasChanges, commit: commitDirty } = useDirtyState(
    settings,
    initial,
  );
  const { roles, channels, loading: guildDataLoading } = useGuildData(guildId);
  const { data: guildInfo } = useQuery<any>({
    queryKey: ["guild-info", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => (await api.get(`/guilds/${guildId}`)).data,
  });
  const { data: backups = [] } = useQuery<any[]>({
    queryKey: ["protection-backups", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => (await api.get(`/rollback/${guildId}`)).data ?? [],
  });
  useEffect(() => {
    if (initial) setShowIntro(!initial.activated);
    else if (configError) setShowIntro(true);
  }, [initial, configError]);
  const guildData = { roles, members: guildInfo?.members ?? [] };
  const tLocal = {
    title: t("server_protection"),
    desc: t("full_customization_for_your"),
    rules: t("protection_rules"),
    mainToggle: t("enable_protection_system"),
    mainToggleDesc: t("turn_all_protection_features"),
    whitelist: t("exceptions_whitelist"),
    whitelistDesc: t("roles_and_users_ignored"),
  };
  const persist = async () => {
    await api.post(`/protection/update`, {
      guildId,
      settings: { ...settings, activated: true },
    });
  };
  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await persist();
      const next = { ...settings, activated: true };
      setSettings(next);
      commitConfig(next);
      commitDirty(next);
      toast({
        title: t("saved"),
        description: t("protection_settings_saved_successfully"),
      });
    } catch {
      toast({
        variant: "destructive",
        title: t("error"),
        description: t("failed_to_save_settings"),
      });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => {
    if (initial) setSettings(() => initial);
  };
  const updateSetting = (path: string, value: any) => {
    const keys = path.split(".");
    setSettings((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      let current = next;
      for (let i = 0; i < keys.length - 1; i++) current = current[keys[i]];
      current[keys[keys.length - 1]] = value;
      return next;
    });
  };
  if (configLoading || guildDataLoading) return <PageShell loading />;
  if (showIntro) {
    const IntroIcon = ({
      Icon,
      title,
      desc,
    }: {
      Icon: any;
      title: string;
      desc: string;
    }) => (
      <div
        className="flex items-start gap-4 p-4 rounded-2xl transition-colors"
        style={{
          border: `1px solid ${colors.border}`,
          background: colors.card,
        }}
      >
        {" "}
        <div className="mt-1">
          <Icon className="w-5 h-5" style={{ color: BRAND_ORANGE }} />
        </div>{" "}
        <div className="space-y-1 text-right">
          <h4 className="font-medium" style={{ color: colors.text }}>
            {title}
          </h4>
          <p className="text-sm leading-relaxed" style={{ color: colors.sub }}>
            {desc}
          </p>
        </div>{" "}
      </div>
    );
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
      >
        {" "}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[440px]"
        >
          {" "}
          <div className="space-y-8">
            {" "}
            <div className="space-y-2 text-center">
              {" "}
              <h1
                className="text-4xl font-semibold tracking-tight"
                style={{ color: colors.text }}
              >
                {tLocal.title}
              </h1>{" "}
              <p
                className="text-lg leading-relaxed"
                style={{ color: colors.sub }}
              >
                {t("advanced_ai_system_to")}
              </p>{" "}
            </div>{" "}
            <div className="space-y-4">
              {" "}
              <IntroIcon
                Icon={Zap}
                title={t("smart_spam_detection")}
                desc={t("analyze_message_patterns_and")}
              />{" "}
              <IntroIcon
                Icon={Shield}
                title={t("core_structure_protection")}
                desc={t("monitor_channel_and_role")}
              />{" "}
            </div>{" "}
            <div className="pt-4">
              {" "}
              <Button
                onClick={() => {
                  setShowIntro(false);
                  handleSave();
                }}
                disabled={readOnly}
                className="w-full h-14 rounded-full text-lg font-medium transition-all active:scale-[0.98]"
                style={{ background: BRAND_ORANGE, color: "#fff" }}
              >
                {" "}
                {t("activate_protection_now")}{" "}
              </Button>{" "}
            </div>{" "}
          </div>{" "}
        </motion.div>{" "}
      </div>
    );
  }
  return (
    <PageShell>
      {" "}
      <PageHeader
        title={tLocal.title}
        description={tLocal.desc}
      />{" "}
      {readOnly && <ReadOnlyBanner />}{" "}
      <div className="space-y-6" dir="rtl">
        {" "}
        <div
          className="flex items-center justify-between p-5 rounded-2xl transition-all"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="text-right">
            {" "}
            <h3 className="font-medium text-sm" style={{ color: colors.text }}>
              {tLocal.mainToggle}
            </h3>{" "}
            <p className="text-xs" style={{ color: colors.sub }}>
              {tLocal.mainToggleDesc}
            </p>{" "}
          </div>{" "}
          <Switch
            checked={settings.enabled}
            disabled={readOnly}
            onCheckedChange={(v) => updateSetting("enabled", v)}
            data-testid="switch-main-protection"
            className="data-[state=checked]:bg-orange-500"
          />{" "}
        </div>{" "}
        <div className="space-y-3">
          {" "}
          <p
            className="text-[10px] font-bold uppercase tracking-widest px-1 text-right"
            style={{ color: colors.sub }}
          >
            {tLocal.rules}
          </p>{" "}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {" "}
            {RULES.map((rule) => {
              const ruleLocked =
                (!aiNsfwFreed && premiumLocked && rule.id === "antiNSFW") ||
                (rule.id === "antiRaid" && antiRaidLocked) ||
                (ANTI_NUKE_IDS.includes(rule.id) && antiNukeLocked);
              const ruleFeature =
                rule.id === "antiNSFW"
                  ? `${rule.title} — AI`
                  : rule.id === "antiRaid"
                    ? "الحماية من الغزو"
                    : ANTI_NUKE_IDS.includes(rule.id)
                      ? "حماية القنوات والرتب"
                      : rule.title;
              return (
                <ProLockedArea
                  key={rule.id}
                  locked={ruleLocked}
                  feature={ruleFeature}
                >
                  <ProtectionRule
                    ruleId={rule.id}
                    ruleSettings={(settings as any)[rule.id]}
                    onUpdate={updateSetting}
                    colors={colors}
                    isDark={isDark}
                  />
                </ProLockedArea>
              );
            })}{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-3">
          {" "}
          <p
            className="text-[10px] font-bold uppercase tracking-widest px-1 text-right"
            style={{ color: colors.sub }}
          >
            {tLocal.whitelist}
          </p>{" "}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {" "}
            <WhitelistSection
              settings={settings}
              guildData={guildData}
              onUpdate={updateSetting}
              colors={colors}
              isDark={isDark}
              t={tLocal}
            />{" "}
            <ProLockedArea
              locked={autoRestoreFreed}
              feature={"Auto-Restore — استعادة السيرفر تلقائياً"}
            >
              <AutoRestoreSection
                settings={settings}
                backups={backups}
                onUpdate={updateSetting}
                colors={colors}
                isDark={isDark}
              />{" "}
            </ProLockedArea>
          </div>{" "}
        </div>{" "}
        <LogChannelSection
          settings={settings}
          channels={channels}
          onUpdate={updateSetting}
          colors={colors}
          isDark={isDark}
        />{" "}
      </div>{" "}
      {!readOnly && (
        <SaveBar
          dirty={hasChanges}
          saving={isSaving}
          onSave={handleSave}
          onReset={reset}
        />
      )}{" "}
    </PageShell>
  );
}
