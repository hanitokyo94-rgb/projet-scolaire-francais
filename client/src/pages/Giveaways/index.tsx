import React, { useMemo, useState } from "react";
import { useParams, useSearch, useLocation } from "wouter";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  PageShell,
  PageHeader,
  SaveBar,
  SubTabs,
  type SubTab,
} from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Switch } from "@/components/ui/switch";
import {
  defaultGiveawaySettings,
  mergeGiveawaySettings,
  type GiveawaySettings,
} from "@shared/config/giveaways-defaults";

import { OverviewTab } from "./tabs/OverviewTab";
import { SetupTab } from "./tabs/SetupTab";
import { CustomizeMessageTab } from "./tabs/CustomizeMessageTab";

export default function GiveawaysPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const search = useSearch();
  const [, setLocation] = useLocation();
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { toast } = useToast();

  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_giveaways");

  const [isSaving, setIsSaving] = useState(false);

  // Tab routing: ?tab=overview | ?tab=setup | ?tab=message
  const activeTab = useMemo(() => {
    try {
      const q = new URLSearchParams((search as string) || "").get("tab");
      if (q === "setup" || q === "message" || q === "overview") return q;
      return "overview";
    } catch {
      return "overview";
    }
  }, [search]);

  const handleTabChange = (nextTab: string) => {
    const params = new URLSearchParams((search as string) || "");
    params.set("tab", nextTab);
    setLocation(`?${params.toString()}`);
  };

  // Guild configuration with dirty state tracking
  const {
    data: config,
    setData: setConfig,
    initial,
    loading,
    commit,
  } = useGuildConfig<GiveawaySettings>({
    endpoint: `/giveaways/settings/${guildId}`,
    defaultData: defaultGiveawaySettings(),
    enabled: Boolean(guildId),
    normalize: mergeGiveawaySettings,
  });

  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post("/giveaways/settings/update", { guildId, settings: config });
      commit(config);
      commitDirty(config);
      toast({
        title: isAr ? "تم حفظ إعدادات السحوبات بنجاح" : "Giveaway settings saved successfully",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر حفظ الإعدادات" : "Save failed",
        description: err?.response?.data?.error || err?.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (initial) setConfig(() => initial);
  };

  if (loading) return <PageShell loading />;

  const subTabs: SubTab[] = [
    { key: "overview", label: isAr ? "الإحصائيات والسحوبات" : "Overview & Draws" },
    { key: "setup", label: isAr ? "إعدادات النظام" : "Setup" },
    { key: "message", label: isAr ? "تخصيص الرسالة" : "Customize Message" },
  ];

  const headerDesc =
    activeTab === "overview"
      ? isAr
        ? "متابعة السحوبات النشطة، إدارة المشتركين، وإجراء السحوبات مباشرة"
        : "Live statistics, active giveaways, and drawing management"
      : activeTab === "setup"
        ? isAr
          ? "القنوات، الصلاحيات، القيم الافتراضية، وسلوكيات نظام السحوبات"
          : "Channels, roles, default duration, and system behavior settings"
        : isAr
          ? "تخصيص شكل رسالة السحب (ايمبيد، V2، نص، أو صورة) والمتغيرات الديناميكية"
          : "Customize giveaway message format, embeds, and dynamic placeholders";

  return (
    <PageShell>
      <PageHeader
        title={isAr ? "نظام السحوبات (Giveaways)" : "Giveaways System"}
        description={headerDesc}
        actions={
          <div className="flex items-center gap-2">
            <span
              className="font-semibold text-xs"
              style={{ color: config.enabled ? colors.text : colors.sub }}
            >
              {config.enabled
                ? isAr ? "النظام نشط" : "Active"
                : isAr ? "النظام معطل" : "Disabled"}
            </span>
            <Switch
              checked={config.enabled}
              disabled={readOnly}
              onCheckedChange={(v) => {
                setConfig((c) => ({ ...c, enabled: v }));
              }}
              className="data-[state=checked]:bg-[#5865F2]"
            />
          </div>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {/* ── SubTabs Bar ── */}
      <SubTabs
        tabs={subTabs}
        active={activeTab}
        onChange={handleTabChange}
      />

      {/* ── Tab Content ── */}
      <div className="mt-6">
        {activeTab === "overview" && (
          <OverviewTab guildId={guildId || ""} readOnly={readOnly} />
        )}

        {activeTab === "setup" && (
          <SetupTab
            guildId={guildId || ""}
            config={config}
            set={setConfig}
            readOnly={readOnly}
          />
        )}

        {activeTab === "message" && (
          <CustomizeMessageTab
            config={config}
            set={setConfig}
            readOnly={readOnly}
          />
        )}
      </div>

      {/* ── Save Bar for changes in Setup / Message tabs ── */}
      {/* SaveBar's prop is `dirty` (not `open`) — `open` was silently ignored
          so the floating save/discard bar never appeared on this page. */}
      <SaveBar
        dirty={dirty && !readOnly}
        saving={isSaving}
        onSave={handleSave}
        onReset={handleReset}
      />
    </PageShell>
  );
}
