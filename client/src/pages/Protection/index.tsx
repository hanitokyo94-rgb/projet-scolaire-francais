import { Zap, Shield } from "lucide-react";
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
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { BRAND_ORANGE } from "@/lib/brand";
import { RULES, DEFAULT_SETTINGS, normalizeProtection, type ProtectionConfig } from "./constants";
import { ProtectionRule } from "./components/ProtectionRule";
import { WhitelistSection } from "./components/WhitelistSection";
import { AutoRestoreSection } from "./components/AutoRestoreSection";
import { LogChannelSection } from "./components/LogChannelSection";

export default function Protection() {
  const { isDark, colors } = useAppTheme();
  const { _ } = useTranslation();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_protection");
  const { toast } = useToast();

  const [isSaving, setIsSaving] = useState(false);
  const [showIntro, setShowIntro] = useState(false);

  const {
    data: settings, setData: setSettings, initial, loading: configLoading,
    commit: commitConfig, error: configError,
  } = useGuildConfig<ProtectionConfig>({
    endpoint: `/protection/${guildId}`,
    defaultData: DEFAULT_SETTINGS,
    enabled: Boolean(guildId),
    normalize: normalizeProtection,
  });
  const { dirty: hasChanges, commit: commitDirty } = useDirtyState(settings, initial);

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

  const t = {
    title: _("حماية السيرفر", "Server Protection"),
    desc: _("تخصيص كامل لأمن وإدارة سيرفرك.", "Full customization for your server's security and management."),
    rules: _("قواعد الحماية", "Protection Rules"),
    mainToggle: _("تفعيل نظام الحماية", "Enable Protection System"),
    mainToggleDesc: _("تشغيل أو إيقاف كافة ميزات الحماية.", "Turn all protection features on or off."),
    whitelist: _("الاستثناءات (Whitelist)", "Exceptions (Whitelist)"),
    whitelistDesc: _("الرتب والمستخدمين الذين يتجاهلهم نظام الحماية.", "Roles and users ignored by the protection system."),
  };

  const persist = async () => {
    await api.post(`/protection/update`, { guildId, settings: { ...settings, activated: true } });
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
      toast({ title: _("تم الحفظ", "Saved"), description: _("تم حفظ إعدادات الحماية بنجاح", "Protection settings saved successfully") });
    } catch {
      toast({ variant: "destructive", title: _("خطأ", "Error"), description: _("فشل حفظ الإعدادات", "Failed to save settings") });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => { if (initial) setSettings(() => initial); };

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

  if (configLoading || guildDataLoading) return <PageShell maxWidth="xl" loading />;

  if (showIntro) {
    const IntroIcon = ({ Icon, title, desc }: { Icon: any; title: string; desc: string }) => (
      <div className="flex items-start gap-4 p-4 rounded-2xl transition-colors" style={{ border: `1px solid ${colors.border}`, background: colors.card }}>
        <div className="mt-1"><Icon className="w-5 h-5" style={{ color: BRAND_ORANGE }} /></div>
        <div className="space-y-1 text-right"><h4 className="font-medium" style={{ color: colors.text }}>{title}</h4><p className="text-sm leading-relaxed" style={{ color: colors.sub }}>{desc}</p></div>
      </div>
    );
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: colors.bg }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[440px]">
          <div className="space-y-8">
            <div className="space-y-2 text-center">
              <h1 className="text-4xl font-semibold tracking-tight" style={{ color: colors.text }}>{t.title}</h1>
              <p className="text-lg leading-relaxed" style={{ color: colors.sub }}>{_("نظام ذكاء اصطناعي متطور لمراقبة سيرفرك ومنع التخريب تلقائياً وبدقة عالية.", "Advanced AI system to monitor your server and automatically prevent sabotage with high precision.")}</p>
            </div>
            <div className="space-y-4">
              <IntroIcon Icon={Zap} title={_("التعرف الذكي على السبام", "Smart spam detection")} desc={_("تحليل أنماط الرسائل ومنع الإزعاج والروابط الضارة فوراً.", "Analyze message patterns and block spam and malicious links instantly.")} />
              <IntroIcon Icon={Shield} title={_("حماية الهيكل الأساسي", "Core structure protection")} desc={_("مراقبة التغييرات في القنوات والرتب ومنع العمليات التخريبية الجماعية.", "Monitor channel and role changes and prevent mass destructive actions.")} />
            </div>
            <div className="pt-4">
              <Button onClick={() => { setShowIntro(false); handleSave(); }} disabled={readOnly}
                className="w-full h-14 rounded-full text-lg font-medium transition-all active:scale-[0.98]" style={{ background: BRAND_ORANGE, color: "#fff" }}>
                {_("تفعيل الحماية الآن", "Activate Protection Now")}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <PageShell maxWidth="xl">
      <PageHeader icon={<Shield className="w-5 h-5" />} title={t.title} description={t.desc} />

      {readOnly && <ReadOnlyBanner />}

      <div className="space-y-3" dir="rtl">
        <div className="flex items-center justify-between p-5 rounded-2xl transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
          <div className="text-right">
            <h3 className="font-medium text-sm" style={{ color: colors.text }}>{t.mainToggle}</h3>
            <p className="text-xs" style={{ color: colors.sub }}>{t.mainToggleDesc}</p>
          </div>
          <Switch checked={settings.enabled} disabled={readOnly} onCheckedChange={(v) => updateSetting("enabled", v)}
            data-testid="switch-main-protection" className="data-[state=checked]:bg-orange-500" />
        </div>

        <p className="text-[10px] font-bold uppercase tracking-widest px-1 pt-4 text-right" style={{ color: colors.sub }}>{t.rules}</p>

        {RULES.map((rule) => (
          <ProtectionRule key={rule.id} ruleId={rule.id}
            ruleSettings={(settings as any)[rule.id]} onUpdate={updateSetting} colors={colors} isDark={isDark} />
        ))}

        <p className="text-[10px] font-bold uppercase tracking-widest px-1 pt-4 text-right" style={{ color: colors.sub }}>{t.whitelist}</p>
        <WhitelistSection settings={settings} guildData={guildData} onUpdate={updateSetting} colors={colors} isDark={isDark} t={t} />

        <div className="pt-4" />
        <AutoRestoreSection settings={settings} backups={backups} onUpdate={updateSetting} colors={colors} isDark={isDark} />

        <div className="pt-4" />
        <LogChannelSection settings={settings} channels={channels} onUpdate={updateSetting} colors={colors} isDark={isDark} />
      </div>

      {!readOnly && <SaveBar dirty={hasChanges} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}
