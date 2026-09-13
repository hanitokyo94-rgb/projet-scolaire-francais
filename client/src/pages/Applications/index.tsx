import { useCallback, useMemo, useState } from "react";
import { useParams, useLocation, useSearch } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, ClipboardList, Inbox, LayoutPanelLeft } from "@/components/ui/glass-icons";
import { api, getApiErrorCode, getApiErrorMessage } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { ReadOnlyBanner } from "@/components/permission-gate";
import {
  PageShell,
  PageHeader,
  SaveBar,
  SubTabs,
  UpgradeRequiredModal,
  ErrorState,
  type SubTab,
} from "@/components/dashboard";

import { PanelsTab } from "./tabs/PanelsTab";
import { SubmissionsTab } from "./tabs/SubmissionsTab";
import { AnalyticsTab } from "./tabs/AnalyticsTab";
import { PanelEditorShell } from "./components/panel/PanelEditorShell";
import { useApplicationsStats } from "./api";
import { useFreeLimit } from "@/hooks/use-premium-gates";
import {
  APPLICATIONS_CHANNEL_TYPES,
  APPLICATIONS_TABS,
  MAX_BUTTONS,
  PANEL_TABS,
  newButton,
  newPanel,
  newQuestion,
  normalizeApplicationsConfig,
  starterPanelMessage,
  type AppTab,
  type PanelTab,
} from "./constants";
import { panelFromTemplate, type PanelTemplate } from "./templates";
import type { ApplicationsConfigClient, Entity, Panel, PanelButton } from "./types";

const DEFAULT_CONFIG: ApplicationsConfigClient = { panels: [] };

/** Discord's channel/role endpoints return either a bare array or `{channels|roles}`. */
function toEntities(payload: unknown, key: "channels" | "roles"): Entity[] {
  const raw = Array.isArray(payload)
    ? payload
    : ((payload as Record<string, unknown>)?.[key] as unknown[]) ?? [];
  return (raw as { id: string; name: string; type?: number }[]).filter(Boolean);
}

export default function ApplicationsPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const { t, isAr } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const perms = usePermissions(guildId);
  const readOnly = !perms.canManage("manage_applications");

  // ── Routing: `?tab=` picks the sub-page, `?panel=` opens the editor ──
  // Both params are written through one navigate call: `useTabParam` and a second
  // setter would each close over the same stale `search` and one write would be lost.
  const search = useSearch();
  const [location, navigate] = useLocation();

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const rawTab = params.get("tab") as AppTab | null;
  const tab: AppTab = rawTab && APPLICATIONS_TABS.includes(rawTab) ? rawTab : "panels";
  const selectedPanelId = params.get("panel");
  const rawPanelTab = params.get("ptab") as PanelTab | null;
  const panelTab: PanelTab =
    rawPanelTab && PANEL_TABS.includes(rawPanelTab) ? rawPanelTab : "general";
  const openButtonId = params.get("btn");

  const goTo = useCallback(
    (
      next: {
        tab?: AppTab;
        panel?: string | null;
        ptab?: PanelTab | null;
        btn?: string | null;
      },
      opts?: { replace?: boolean },
    ) => {
      const p = new URLSearchParams(search);
      if (next.tab !== undefined) {
        if (next.tab === "panels") p.delete("tab");
        else p.set("tab", next.tab);
      }
      if (next.panel !== undefined) {
        if (next.panel === null) {
          // Leaving the panel must also drop everything scoped to it, or a stale
          // `?ptab=buttons&btn=…` would reopen a button inside the next panel.
          p.delete("panel");
          p.delete("ptab");
          p.delete("btn");
        } else p.set("panel", next.panel);
      }
      if (next.ptab !== undefined) {
        if (next.ptab === null || next.ptab === "general") p.delete("ptab");
        else p.set("ptab", next.ptab);
      }
      if (next.btn !== undefined) {
        if (next.btn === null) p.delete("btn");
        else p.set("btn", next.btn);
      }
      const qs = p.toString();
      navigate(qs ? `${location}?${qs}` : location, { replace: opts?.replace ?? false });
    },
    [search, location, navigate],
  );

  // ── Config ──
  const {
    data: config,
    setData: setConfig,
    initial,
    loading,
    error,
    reload,
    commit,
    reset,
  } = useGuildConfig<ApplicationsConfigClient>({
    endpoint: `/applications/${guildId}`,
    defaultData: DEFAULT_CONFIG,
    enabled: !!guildId,
    normalize: normalizeApplicationsConfig,
  });

  const { dirty, commit: commitDirty } = useDirtyState(config, initial);
  const [saving, setSaving] = useState(false);
  const [sendingPanelId, setSendingPanelId] = useState<string | null>(null);
  const [upgradeRequest, setUpgradeRequest] = useState<{
    plan: "PRO" | "MAX";
    feature: string;
  } | null>(null);

  const panels = config.panels;

  // ── Discord metadata ──
  const { data: channels = [] } = useQuery<Entity[]>({
    queryKey: ["guild-channels", guildId],
    enabled: !!guildId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await api.get(`/guilds/${guildId}/channels`);
      return toEntities(res.data, "channels").filter((c) =>
        APPLICATIONS_CHANNEL_TYPES.includes((c as { type?: number }).type ?? 0),
      );
    },
  });

  const { data: roles = [] } = useQuery<Entity[]>({
    queryKey: ["guild-roles", guildId],
    enabled: !!guildId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await api.get(`/guilds/${guildId}/roles`);
      return toEntities(res.data, "roles");
    },
  });

  const { data: stats } = useApplicationsStats(guildId);

  const currentPlan = String(stats?.plan || "free").toLowerCase();
  const requiredPlan = currentPlan === "monthly" || currentPlan === "pro" ? "MAX" : "PRO";
  // Plan-driven limits overlaid by admin-tunable premium gates: an override
  // wins (or lifts) the plan value; -1 / page-freed → unlimited (null).
  const gatePanelLimit = useFreeLimit("applications.panels", stats?.panelLimit ?? -1, "applications");
  const gateButtonLimit = useFreeLimit("applications.buttons", stats?.buttonLimit ?? -1, "applications");
  const panelLimit = gatePanelLimit === Number.POSITIVE_INFINITY ? null : gatePanelLimit;
  const buttonLimit = gateButtonLimit === Number.POSITIVE_INFINITY ? null : gateButtonLimit;
  const showUpgrade = (feature: string, plan: "PRO" | "MAX" = requiredPlan) =>
    setUpgradeRequest({ feature, plan });

  const selectedPanel = useMemo(
    () => (panels ?? []).find((p) => p.id === selectedPanelId) ?? null,
    [panels, selectedPanelId],
  );

  const openButton = useMemo(
    () => selectedPanel?.buttons?.find((b) => b.id === openButtonId) ?? null,
    [selectedPanel, openButtonId],
  );

  // ── Mutations (local only — nothing persists until Save) ──
  const patchPanel = useCallback(
    <K extends keyof Panel>(key: K, value: Panel[K]) => {
      if (readOnly || !selectedPanelId) return;
      setConfig((prev) => ({
        ...prev,
        panels: prev.panels.map((p) => (p.id === selectedPanelId ? { ...p, [key]: value } : p)),
      }));
    },
    [readOnly, selectedPanelId, setConfig],
  );

  /** Replaces the selected panel's button list. All button edits funnel here. */
  const setButtons = useCallback(
    (updater: (buttons: PanelButton[]) => PanelButton[]) => {
      if (readOnly || !selectedPanelId) return;
      setConfig((prev) => ({
        ...prev,
        panels: prev.panels.map((p) =>
          p.id === selectedPanelId ? { ...p, buttons: updater(p.buttons) } : p,
        ),
      }));
    },
    [readOnly, selectedPanelId, setConfig],
  );

  const patchButton = useCallback(
    <K extends keyof PanelButton>(key: K, value: PanelButton[K]) => {
      if (!openButtonId) return;
      setButtons((buttons) =>
        buttons.map((b) => (b.id === openButtonId ? { ...b, [key]: value } : b)),
      );
    },
    [openButtonId, setButtons],
  );

  const handleAddButton = useCallback(() => {
    if (!selectedPanel) return;
    if (buttonLimit !== null && selectedPanel.buttons.length >= buttonLimit) {
      showUpgrade(isAr ? "إضافة أزرار أكثر إلى لوحة التقديم" : "Adding more buttons to this application panel");
      return;
    }
    // Discord's ceiling is absolute; the plan limit is only advisory client-side
    // (the server 403 is the authority), so only this cap blocks the click.
    if (selectedPanel.buttons.length >= MAX_BUTTONS) return;
    const created = newButton({ label: t("apply") });
    setButtons((buttons) => [...buttons, created]);
    goTo({ ptab: "buttons", btn: created.id });
  }, [selectedPanel, buttonLimit, setButtons, goTo, t, isAr, requiredPlan]);

  const handleDeleteButton = useCallback(
    (buttonId: string) => {
      if (readOnly) return;
      if (!window.confirm(t("app_delete_button_confirm"))) return;
      setButtons((buttons) => buttons.filter((b) => b.id !== buttonId));
      if (openButtonId === buttonId) goTo({ btn: null }, { replace: true });
    },
    [readOnly, t, setButtons, openButtonId, goTo],
  );

  const handleReorderButton = useCallback(
    (buttonId: string, direction: -1 | 1) => {
      setButtons((buttons) => {
        const from = buttons.findIndex((b) => b.id === buttonId);
        const to = from + direction;
        if (from === -1 || to < 0 || to >= buttons.length) return buttons;
        const next = [...buttons];
        [next[from], next[to]] = [next[to], next[from]];
        return next;
      });
    },
    [setButtons],
  );

  const addPanel = useCallback(
    (panel: Panel) => {
      if (readOnly) return;
      if (panelLimit !== null && panels.length >= panelLimit) {
        showUpgrade(isAr ? "إنشاء لوحات تقديم إضافية" : "Creating additional application panels");
        return;
      }
      setConfig((prev) => ({ ...prev, panels: [...prev.panels, panel] }));
      // Open the new panel straight away — it needs a channel before it does anything.
      goTo({ tab: "panels", panel: panel.id });
    },
    [readOnly, setConfig, goTo, panelLimit, panels.length, isAr, requiredPlan],
  );

  const handleCreateBlank = useCallback(() => {
    const name = t("new_application");
    addPanel(
      newPanel({
        name,
        // An empty message renders as a bare accent bar in Discord, so a blank
        // panel still starts from real copy the author can edit down.
        message: starterPanelMessage(name, isAr),
        // A panel with no buttons does nothing, so a blank one starts with one.
        buttons: [newButton({ label: t("apply") })],
      }),
    );
  }, [addPanel, t, isAr]);

  const handleCreateFromTemplate = useCallback(
    (tpl: PanelTemplate) => {
      addPanel(panelFromTemplate(tpl, isAr));
    },
    [addPanel, isAr],
  );

  const handleDuplicate = useCallback(
    (panelId: string) => {
      if (readOnly) return;
      if (panelLimit !== null && panels.length >= panelLimit) {
        showUpgrade(isAr ? "إنشاء لوحات تقديم إضافية" : "Creating additional application panels");
        return;
      }
      setConfig((prev) => {
        const source = (prev.panels ?? []).find((p) => p.id === panelId);
        if (!source) return prev;
        // `newPanel`/`newButton` mint the fresh ids; the spreads must not carry
        // the source's over them, and every question needs its own new id too.
        const { id: _panelId, messageId: _messageId, ...rest } = source;
        const clone = newPanel({
          ...rest,
          name: `${source.name} (${t("app_copy_suffix")})`,
          buttons: source.buttons.map((b) => {
            const { id: _buttonId, ...button } = b;
            return newButton({
              ...button,
              // A duplicate must not inherit the original's block list — those
              // bans belong to the button the moderator applied them on.
              blockedUsers: [],
              questions: b.questions.map((q) => newQuestion(q.text, q.type, q.required)),
            });
          }),
        });
        return { ...prev, panels: [...prev.panels, clone] };
      });
    },
    [readOnly, setConfig, t, panelLimit, panels.length, isAr, requiredPlan],
  );

  const handleDelete = useCallback(
    (panelId: string) => {
      if (readOnly) return;
      if (!window.confirm(t("app_delete_panel_confirm"))) return;
      setConfig((prev) => ({ ...prev, panels: prev.panels.filter((p) => p.id !== panelId) }));
      if (selectedPanelId === panelId) goTo({ panel: null }, { replace: true });
    },
    [readOnly, setConfig, t, selectedPanelId, goTo],
  );

  // ── Save ──
  const handleSave = async () => {
    if (readOnly || saving) return;
    setSaving(true);
    try {
      const res = await api.post("/applications/update", {
        guildId,
        settings: { panels },
      });
      const saved = normalizeApplicationsConfig(res.data?.config ?? { panels });
      setConfig(saved);
      // Two independent baselines: useGuildConfig's `initial` and useDirtyState's
      // `baseline`. Both must be committed or the SaveBar stays up after a save.
      commit(saved);
      commitDirty(saved);
      queryClient.invalidateQueries({ queryKey: ["applications-stats", guildId] });
      toast({ title: t("settings_saved_successfully") });
    } catch (err) {
      // The server enforces the panel limit; the client only reports it.
      if (getApiErrorCode(err) === "PLAN_LIMIT_REACHED") {
        showUpgrade(isAr ? "هذه الميزة في Applications" : "This Applications feature");
      } else {
        toast({ variant: "destructive", title: t("save_failed"), description: getApiErrorMessage(err) });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendPanel = async () => {
    if (readOnly || !selectedPanel) return;
    setSendingPanelId(selectedPanel.id);
    try {
      await api.post("/applications/send-panel", { guildId, panelId: selectedPanel.id });
      toast({ title: t("panel_sent_successfully") });
    } catch (err) {
      toast({
        variant: "destructive",
        title: t("send_failed"),
        description: getApiErrorMessage(err),
      });
    } finally {
      setSendingPanelId(null);
    }
  };

  // ── Render ──
  const tabs: SubTab[] = [
    { key: "panels", label: t("panels") },
    { key: "submissions", label: t("app_submissions") },
    { key: "analytics", label: t("app_analytics") },
  ];

  const description =
    tab === "submissions"
      ? t("app_submissions_desc")
      : tab === "analytics"
        ? t("app_analytics_desc")
        : t("create_and_manage_multiple");

  // No `maxWidth`: this page's panel editor puts the Discord message beside its
  // settings, and a 5xl cap left both columns cramped with the rest of the
  // viewport empty. PageShell falls back to `w-full`.
  if (loading) return <PageShell loading />;

  return (
    <PageShell>
      <PageHeader
        title={t("applications_system")}
        description={description}
      />

      {readOnly && <ReadOnlyBanner />}

      <SubTabs
        tabs={tabs}
        active={tab}
        onChange={(key) => goTo({ tab: key as AppTab, panel: null })}
      />

      {error ? (
        <ErrorState description={getApiErrorMessage(error)} onRetry={() => reload()} />
      ) : tab === "submissions" ? (
        <SubmissionsTab guildId={guildId} panels={panels} />
      ) : tab === "analytics" ? (
        <AnalyticsTab guildId={guildId} />
      ) : selectedPanel ? (
        <PanelEditorShell
          panel={selectedPanel}
          patch={patchPanel}
          channels={channels}
          roles={roles}
          guildId={guildId}
          readOnly={readOnly}
          tab={panelTab}
          onTabChange={(next) => goTo({ ptab: next, btn: null })}
          openButton={openButton}
          patchButton={patchButton}
          onOpenButton={(id) => goTo({ ptab: "buttons", btn: id })}
          onAddButton={handleAddButton}
          onDeleteButton={handleDeleteButton}
          onReorderButton={handleReorderButton}
          buttonLimit={buttonLimit}
          onBack={() => goTo({ panel: null })}
          onDelete={() => handleDelete(selectedPanel.id)}
          onSendPanel={handleSendPanel}
          sending={sendingPanelId === selectedPanel.id}
        />
      ) : (
        <PanelsTab
          panels={panels}
          channels={channels}
          stats={stats}
          onOpen={(id) => goTo({ panel: id })}
          onCreateBlank={handleCreateBlank}
          onCreateFromTemplate={handleCreateFromTemplate}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
          readOnly={readOnly}
        />
      )}

      {!readOnly && <SaveBar dirty={dirty} onSave={handleSave} onReset={reset} saving={saving} />}
      {upgradeRequest && (
        <UpgradeRequiredModal
          plan={upgradeRequest.plan}
          feature={upgradeRequest.feature}
          onClose={() => setUpgradeRequest(null)}
        />
      )}
    </PageShell>
  );
}
