import { useMemo, useState } from "react";
import { useParams } from "wouter";

import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useTabParam } from "@/hooks/useTabParam";
import { useAppTheme } from "@/lib/use-app-theme";
import { useQuery } from "@tanstack/react-query";
import { PageShell, PageHeader, SubTabs, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Switch } from "@/components/ui/switch";
import {
  LogConfig, defaultLogConfig, normalizeLogConfig,
  SERVERLOGS_CHANNEL_TYPES, SERVERLOGS_I18N, type ServerLogsLang,
} from "./constants";
import { GeneralTab, ChannelsTab, EventsTab, IgnoresTab, PresetsTab, HealthTab } from "./components/tabs";

const SERVERLOGS_TABS = ["general", "channels", "events", "ignores", "presets", "health"] as const;
type Tab = (typeof SERVERLOGS_TABS)[number];
interface Entity { id: string; name: string; type?: number; color?: number }

export default function ServerLogs() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { lang, isAr } = useTranslation();
  const t = SERVERLOGS_I18N[(lang as ServerLogsLang)] ?? SERVERLOGS_I18N.en;
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_logs");
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useTabParam<Tab>(SERVERLOGS_TABS, "general");
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<LogConfig>({
    endpoint: `/logs/${guildId}`,
    defaultData: defaultLogConfig,
    enabled: Boolean(guildId),
    normalize: normalizeLogConfig,
  });
  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  const { roles, channels: allChannels, loading: guildDataLoading } = useGuildData(guildId);
  const channels = useMemo<Entity[]>(
    () => allChannels.filter((c) => SERVERLOGS_CHANNEL_TYPES.includes(Number(c.type))).map((c) => ({ id: c.id, name: c.name, type: Number(c.type) })),
    [allChannels],
  );
  const roleEntities = useMemo<Entity[]>(() => roles.map((r) => ({ id: r.id, name: r.name, color: r.color })), [roles]);

  const healthQuery = useQuery<{ warnings?: string[] } | null>({
    queryKey: ["logs-status", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => { try { return (await api.get(`/logs/status/${guildId}`)).data; } catch { return null; } },
  });

  const update = (updater: (c: LogConfig) => LogConfig) => setConfig(updater);

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post(`/logs/update`, { guildId, settings: config });
      commit(config);
      commitDirty(config);
      healthQuery.refetch();
      toast({ title: t.saveSuccess });
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Failed to update logs config." });
    } finally {
      setIsSaving(false);
    }
  };

  const reset = () => { if (initial) setConfig(() => initial); };

  const testErrorText = (code?: string) => {
    switch (code) {
      case "disabled": return isAr ? "نظام السجلات معطل — فعّله أولاً ثم اضغط حفظ." : "Logging system is disabled — enable it and save first.";
      case "no_channels": return isAr ? "لم تحدد أي قناة لاستقبال اللوجات بعد." : "No log channels are mapped yet.";
      case "channel_missing": return isAr ? "القناة المحفوظة لم تعد موجودة — أعد تحديد القنوات." : "The saved channel no longer exists — re-map your channels.";
      case "missing_permissions": return isAr ? "البوت لا يملك صلاحية الكتابة في قناة اللوج." : "The bot cannot write in the log channel (missing permissions).";
      case "guild_not_found": return isAr ? "البوت لا يرى هذا السيرفر حالياً." : "The bot cannot see this guild right now.";
      case "timeout": return isAr ? "انتهت مهلة الرد من البوت." : "The bot did not respond in time.";
      default: return isAr ? "فشل الإرسال — تحقق من إعدادات القنوات وصلاحيات البوت." : "Dispatch failed — check channel mapping and bot permissions.";
    }
  };

  const triggerTestLog = async () => {
    setIsTesting(true);
    try {
      const { data } = await api.post(`/logs/test`, { guildId });
      if (data?.success) {
        toast({
          title: t.testSuccess,
          description: data.channel
            ? (isAr ? `وصل اللوج التجريبي إلى القناة ${data.channel}` : `Delivered to ${data.channel}`)
            : undefined,
        });
      } else {
        toast({ variant: "destructive", title: t.testFailed, description: testErrorText(data?.error) });
      }
    } catch {
      toast({ variant: "destructive", title: t.testFailed });
    } finally {
      setIsTesting(false);
    }
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(config, null, 2));
    const a = document.createElement("a");
    a.setAttribute("href", dataStr);
    a.setAttribute("download", `drox_logs_${guildId}.json`);
    a.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly || !e.target.files?.[0]) return;
    const reader = new FileReader();
    reader.readAsText(e.target.files[0], "UTF-8");
    reader.onload = (event) => {
      try {
        const parsed = normalizeLogConfig(JSON.parse(String(event.target?.result)));
        setConfig(() => parsed);
        toast({ title: isAr ? "تم الاستيراد" : "Imported", description: isAr ? "اضغط حفظ لتطبيق الإعدادات." : "Click Save to apply." });
      } catch {
        toast({ variant: "destructive", title: "Import Failed", description: "Invalid JSON format." });
      }
    };
  };

  if (loading || guildDataLoading) return <PageShell loading />;

  const tabs = (Object.keys(t.tabs) as Tab[]).map((key) => ({ key, label: t.tabs[key] }));
  const tabProps = { config, setConfig: update, channels, roles: roleEntities, readOnly, t, isAr };

  return (
    <PageShell>
      <PageHeader
        title={t.title}
        actions={
          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs" style={{ color: config.enabled ? colors.text : colors.sub }}>
              {config.enabled ? (isAr ? "نشط" : "Active") : (isAr ? "معطل" : "Disabled")}
            </span>
            <Switch
              checked={config.enabled}
              disabled={readOnly}
              onCheckedChange={(v) => update((c) => ({ ...c, enabled: v }))}
              className="data-[state=checked]:bg-orange-500"
            />
          </div>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      <SubTabs tabs={tabs} active={activeTab} onChange={(k) => setActiveTab(k as Tab)} />

      {activeTab === "general" && <GeneralTab {...tabProps} />}
      {activeTab === "channels" && <ChannelsTab {...tabProps} />}
      {activeTab === "events" && <EventsTab {...tabProps} />}
      {activeTab === "ignores" && <IgnoresTab {...tabProps} />}
      {activeTab === "presets" && (
        <PresetsTab
          {...tabProps}
          onApplied={(key) =>
            toast({
              title: `${t.presets[key as keyof typeof t.presets]} ${isAr ? "تم تحميله" : "loaded"}`,
              description: isAr ? "اضغط حفظ لتطبيق الإعدادات." : "Click Save to apply.",
            })
          }
        />
      )}
      {activeTab === "health" && (
        <HealthTab
          {...tabProps}
          healthStatus={healthQuery.data ?? null}
          isTesting={isTesting}
          onTest={triggerTestLog}
          onExport={handleExport}
          onImport={handleImport}
        />
      )}

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}
