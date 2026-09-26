import React, { useMemo, useState } from "react";
import { useParams, useSearch, useLocation } from "wouter";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useGuildData } from "@/hooks/useGuildData";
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
  BarChart3,
  Users,
  MessageSquare,
  Settings,
  Sparkles,
} from "@/components/ui/glass-icons";

import { OverviewTab } from "./tabs/OverviewTab";
import { InvitesTab } from "./tabs/InvitesTab";
import { WelcomeTab } from "./tabs/WelcomeTab";
import { SettingsTab } from "./tabs/SettingsTab";
import {
  defaultInviteTrackerSettings,
  type InviteTrackerSettings,
} from "./types";

// Module-level normalize — MUST NOT be an inline arrow. An inline closure would
// get a fresh reference every render and (via the sync effect) reset the user's
// unsaved edits, which made the enable/disable toggle snap back by itself.
const normalizeInviteSettings = (raw: any): InviteTrackerSettings => ({
  ...defaultInviteTrackerSettings,
  ...(raw || {}),
  welcomeContentJson:
    raw?.welcomeContentJson || defaultInviteTrackerSettings.welcomeContentJson,
});

export default function InviteTrackerPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const search = useSearch();
  const [, setLocation] = useLocation();
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { toast } = useToast();

  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_invite_tracker");

  const [isSaving, setIsSaving] = useState(false);

  // Tab routing: ?tab=overview | ?tab=invites | ?tab=welcome | ?tab=settings
  const activeTab = useMemo(() => {
    try {
      const q = new URLSearchParams((search as string) || "").get("tab");
      if (q === "invites" || q === "welcome" || q === "settings" || q === "overview") {
        return q;
      }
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

  // Guild config hook
  const {
    data: config,
    setData: setConfig,
    initial,
    loading,
    commit,
  } = useGuildConfig<InviteTrackerSettings>({
    endpoint: `/guilds/${guildId}/invites/settings`,
    defaultData: defaultInviteTrackerSettings,
    enabled: Boolean(guildId),
    normalize: normalizeInviteSettings,
  });

  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  // Guild channels and roles for selectors
  const { channels, roles } = useGuildData(guildId);

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post(`/guilds/${guildId}/invites/settings`, config);
      commit(config);
      commitDirty(config);
      toast({
        title: isAr ? "تم حفظ إعدادات متتبع الدعوات بنجاح! 🚀" : "Invite tracker settings saved successfully",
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

  const subTabs: SubTab[] = useMemo(
    () => [
      {
        key: "overview",
        label: isAr ? "نظرة عامة والصدارة" : "Overview & Leaderboard",
        icon: <BarChart3 size={17} />,
      },
      {
        key: "invites",
        label: isAr ? "قائمة الدعوات" : "Invites",
        icon: <Users size={17} />,
      },
      {
        key: "welcome",
        label: isAr ? "رسالة الترحيب بالدعوة" : "Welcome Message",
        icon: <MessageSquare size={17} />,
      },
      {
        key: "settings",
        label: isAr ? "الإعدادات والقواعد" : "Settings & Rules",
        icon: <Settings size={17} />,
      },
    ],
    [isAr]
  );

  return (
    <PageShell loading={loading}>
      <PageHeader
        title={isAr ? "متتبع الدعوات والترحيب" : "Invite Tracker & Welcome"}
        description={
          isAr
            ? "نظام متكامل لتتبع روابط دعوة الأعضاء، إحصائيات الداعين، مكافحة الحسابات الوهمية، رتب المكافآت، ورسائل ترحيب ذكية"
            : "Complete invite tracking system with member leaderboard, anti-fake rules, reward roles, and smart welcome notifications"
        }
        actions={
          <div className="flex items-center gap-2.5">
            <span
              className="text-xs font-semibold tracking-wide"
              style={{ color: config.enabled ? colors.text : colors.sub }}
            >
              {config.enabled
                ? isAr ? "النظام نشط" : "Tracker Active"
                : isAr ? "النظام معطل" : "Tracker Disabled"}
            </span>
            <Switch
              checked={config.enabled}
              disabled={readOnly}
              onCheckedChange={(val) => setConfig((prev) => ({ ...prev, enabled: val }))}
              className="data-[state=checked]:bg-[#5865F2]"
            />
          </div>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {/* ── Sub Navigation Tabs ── */}
      <div className="mb-6">
        <SubTabs
          tabs={subTabs}
          active={activeTab}
          onChange={handleTabChange}
        />
      </div>

      {/* ── Active Tab View with Motion ── */}
      {guildId && (
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="mt-6"
        >
          {activeTab === "overview" && (
            <OverviewTab
              guildId={guildId}
              onNavigateToInvites={() => handleTabChange("invites")}
            />
          )}

          {activeTab === "invites" && (
            <InvitesTab guildId={guildId} readOnly={readOnly} />
          )}

          {activeTab === "welcome" && (
            <WelcomeTab
              guildId={guildId}
              config={config}
              channels={channels || []}
              readOnly={readOnly}
              onChange={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {activeTab === "settings" && (
            <SettingsTab
              config={config}
              roles={roles || []}
              readOnly={readOnly}
              onChange={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
            />
          )}
        </motion.div>
      )}

      {/* ── Persistent Save Bar ── */}
      <SaveBar
        dirty={dirty}
        loading={isSaving}
        onSave={handleSave}
        onDiscard={handleReset}
      />
    </PageShell>
  );
}
