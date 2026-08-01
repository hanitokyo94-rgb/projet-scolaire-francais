import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { Trophy } from "lucide-react";
import { api } from "@/lib/api";
import {
  TABS,
  DEFAULT_SETTINGS,
  normalizeServerLevel,
  type ServerLevelConfig,
} from "./constants";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { BRAND_ORANGE } from "@/lib/brand";
import { useServerLevelSettings } from "./useServerLevelSettings";
import { MainTab } from "./components/MainTab";
import { XpTab } from "./components/XpTab";
import { RewardsTab } from "./components/RewardsTab";
import { MessagesTab } from "./components/MessagesTab";
import { ExclusionsTab } from "./components/ExclusionsTab";
import { MultipliersTab } from "./components/MultipliersTab";
export default function Serverlevel() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_levels");
  const { toast } = useToast();
  const { lang, t } = useTranslation();
  const [tab, setTab] = useState("main");
  const [isSaving, setIsSaving] = useState(false);
  const {
    data: settings,
    setData: setSettings,
    initial,
    loading: configLoading,
    commit: commitConfig,
  } = useGuildConfig<ServerLevelConfig>({
    endpoint: `/levels/${guildId}`,
    defaultData: DEFAULT_SETTINGS,
    enabled: Boolean(guildId),
    normalize: normalizeServerLevel,
  });
  const { dirty: hasChanges, commit: commitDirty } = useDirtyState(
    settings,
    initial,
  );
  const { roles, channels, loading: guildDataLoading } = useGuildData(guildId);
  const {
    setNotif,
    addRewardRole,
    updateRewardRole,
    removeRewardRole,
    addRoleMultiplier,
    updateRoleMultiplier,
    removeRoleMultiplier,
    addChannelMultiplier,
    updateChannelMultiplier,
    removeChannelMultiplier,
    toggleExclusion,
  } = useServerLevelSettings(setSettings);
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const inputStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  const selectStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    borderColor: colors.border,
    color: colors.text,
  };
  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post(`/levels/${guildId}`, settings);
      commitConfig(settings);
      commitDirty(settings);
      toast({ title: t("saved_1") });
    } catch {
      toast({ variant: "destructive", title: t("save_error") });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => {
    if (initial) setSettings(() => initial);
  };
  if (configLoading || guildDataLoading) return <PageShell loading />;
  const textChannels = channels.filter(
    (c: any) => Number(c.type) === 0 || Number(c.type) === 5,
  );
  const voiceChannels = channels.filter((c: any) => Number(c.type) === 2);
  const filteredRoles = roles.filter((r: any) => r.name !== "@everyone");
  return (
    <PageShell>
      {" "}
      <PageHeader
        icon={<Trophy className="w-5 h-5" />}
        title={t("level_system")}
        description={t("xp_reward_roles_messages")}
      />{" "}
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-4">
        {" "}
        {readOnly && <ReadOnlyBanner />} {/* Enable Toggle */}{" "}
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between p-5 rounded-2xl"
          style={cardStyle}
        >
          {" "}
          <div className="space-y-0.5">
            {" "}
            <h3 className="font-medium text-sm">
              {t("enable_level_system")}
            </h3>{" "}
            <p className="text-xs" style={{ color: colors.sub }}>
              {t("enable_or_disable_xp")}
            </p>{" "}
          </div>{" "}
          <Switch
            checked={settings.enabled}
            onCheckedChange={(v) =>
              setSettings((s: any) => ({ ...s, enabled: v }))
            }
            className="data-[state=checked]:bg-orange-500"
          />{" "}
        </motion.div>{" "}
        {/* Tabs */}{" "}
        <div className="flex overflow-x-auto gap-1 pb-1 scrollbar-none">
          {" "}
          {TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className="flex-shrink-0 px-4 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap"
              style={{
                background:
                  tab === item.id
                    ? BRAND_ORANGE
                    : isDark
                      ? "rgba(255,255,255,0.05)"
                      : "#EBEBEB",
                color: tab === item.id ? "white" : colors.sub,
              }}
            >
              {" "}
              {lang === "ar"
                ? item.label
                : lang === "fr" && item.id === "main"
                  ? "Principal"
                  : lang === "fr" && item.id === "xp"
                    ? "Configuration XP"
                    : lang === "fr" && item.id === "rewards"
                      ? "Rôles"
                      : lang === "fr" && item.id === "messages"
                        ? "Messages"
                        : lang === "fr" && item.id === "exclusions"
                          ? "Exclusions"
                          : lang === "fr" && item.id === "multipliers"
                            ? "Multiplicateurs"
                            : item.labelEn}{" "}
            </button>
          ))}{" "}
        </div>{" "}
        <AnimatePresence mode="wait">
          {" "}
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            {" "}
            {tab === "main" && (
              <MainTab settings={settings} cardStyle={cardStyle} />
            )}{" "}
            {tab === "xp" && (
              <XpTab settings={settings} setSettings={setSettings} />
            )}{" "}
            {tab === "rewards" && (
              <RewardsTab
                settings={settings}
                filteredRoles={filteredRoles}
                cardStyle={cardStyle}
                selectStyle={selectStyle}
                inputStyle={inputStyle}
                addRewardRole={addRewardRole}
                updateRewardRole={updateRewardRole}
                removeRewardRole={removeRewardRole}
              />
            )}{" "}
            {tab === "messages" && (
              <MessagesTab
                settings={settings}
                setNotif={setNotif}
                channels={channels}
                cardStyle={cardStyle}
              />
            )}{" "}
            {tab === "exclusions" && (
              <ExclusionsTab
                settings={settings}
                filteredRoles={filteredRoles}
                textChannels={textChannels}
                voiceChannels={voiceChannels}
                toggleExclusion={toggleExclusion}
                cardStyle={cardStyle}
              />
            )}{" "}
            {tab === "multipliers" && (
              <MultipliersTab
                settings={settings}
                filteredRoles={filteredRoles}
                textChannels={textChannels}
                addRoleMultiplier={addRoleMultiplier}
                updateRoleMultiplier={updateRoleMultiplier}
                removeRoleMultiplier={removeRoleMultiplier}
                addChannelMultiplier={addChannelMultiplier}
                updateChannelMultiplier={updateChannelMultiplier}
                removeChannelMultiplier={removeChannelMultiplier}
                cardStyle={cardStyle}
                selectStyle={selectStyle}
                inputStyle={inputStyle}
              />
            )}{" "}
          </motion.div>{" "}
        </AnimatePresence>{" "}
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
