import { useEffect, useRef } from "react";
import { useParams, useLocation, useSearch } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import {
  PageShell,
  PageHeader,
  SubTabs,
  UpgradeRequiredModal,
} from "@/components/dashboard";
import { useFreeLimit } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import TicketOverview from "./TicketOverview";
import TicketList from "./TicketList";
import TicketPanel from "./TicketPanel";
import { normalizeTicketConfig } from "./constants";
import { useState } from "react";
import { BarChart3, Ticket } from "@/components/ui/glass-icons";
import { type SubTab } from "@/components/dashboard";
import { useGuildData } from "@/hooks/useGuildData";

export default function TicketSettings() {
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_tickets");
  const { lang, isAr, t } = useTranslation();
  const { toast } = useToast();

  // ── URL-driven navigation ─────────────────────────────────────────────────
  const search = useSearch();
  const [, navigate] = useLocation();

  // Parse ?tab= (panels | overview) and ?panel= (panel id or "new")
  const params = new URLSearchParams(search);
  const rawTab = params.get("tab");
  const activeTab: "panels" | "overview" = rawTab === "overview" ? "overview" : "panels";
  const selectedPanelId = params.get("panel"); // null = list, "new" = create, "<id>" = edit

  const goTo = (next: { tab?: "panels" | "overview"; panel?: string | null }) => {
    const p = new URLSearchParams(search);
    if (next.tab !== undefined) {
      if (next.tab === "panels") p.delete("tab");
      else p.set("tab", next.tab);
    }
    if (next.panel !== undefined) {
      if (next.panel === null) p.delete("panel");
      else p.set("panel", next.panel);
    }
    // Whenever navigating to a tab, close any open panel editor
    if (next.tab !== undefined) p.delete("panel");
    const qs = p.toString();
    navigate(qs ? `?${qs}` : window.location.pathname);
  };

  // Keep the ?tab= in sync if the URL changes externally (sidebar link etc.)
  const searchRef = useRef(search);
  useEffect(() => {
    searchRef.current = search;
  }, [search]);

  // ── Upgrade modal state ───────────────────────────────────────────────────
  const [upgradeRequest, setUpgradeRequest] = useState<{
    plan: "PRO" | "MAX";
    feature: string;
  } | null>(null);

  // ── Baseline config for editing ───────────────────────────────────────────
  const [baselineConfig, setBaselineConfig] = useState<any | null>(null);

  // ── Queries ───────────────────────────────────────────────────────────────
  const panelsQuery = useQuery<any[]>({
    queryKey: ["tickets-panels", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => (await api.get(`/tickets/${guildId}`)).data || [],
  });

  const subQuery = useQuery<any>({
    queryKey: ["tickets-subscription", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => {
      try {
        return (
          (await api.get(`/subscriptions/${guildId}`)).data?.subscription || null
        );
      } catch {
        return null;
      }
    },
  });

  const statsQuery = useQuery<any>({
    queryKey: ["tickets-stats", guildId],
    enabled: Boolean(guildId) && activeTab === "overview",
    queryFn: async () => {
      try {
        return (await api.get(`/tickets/${guildId}/stats`)).data;
      } catch {
        return null;
      }
    },
  });

  const panels = panelsQuery.data || [];
  const { channels } = useGuildData(guildId);
  const subscription = subQuery.data;
  const hasActiveSubscription = subscription?.status === "active";
  const isMaxActive = hasActiveSubscription && subscription?.plan === "max_monthly";
  const isProActive = hasActiveSubscription && subscription?.plan === "monthly";

  const ticketPanelLimit = useFreeLimit(
    "tickets.panels",
    isMaxActive ? Infinity : isProActive ? 3 : 1,
    "tickets"
  );
  const requiredUpgradePlan = isProActive ? "MAX" : "PRO";

  // ── Handlers ──────────────────────────────────────────────────────────────
  const openNew = () => {
    if (panels.length >= ticketPanelLimit) {
      setUpgradeRequest({
        plan: requiredUpgradePlan,
        feature: isAr ? "إنشاء لوحة تذاكر إضافية" : "Creating an additional ticket panel",
      });
      return;
    }
    setBaselineConfig(null);
    goTo({ panel: "new" });
  };

  const openEdit = (panel: any) => {
    const normalized = normalizeTicketConfig(panel, panels.length);
    normalized.id = panel.id;
    setBaselineConfig(normalized);
    goTo({ panel: panel.id });
  };

  const deletePanel = async (id: string) => {
    if (readOnly) return;
    try {
      await api.delete(`/tickets/${guildId}/${id}`);
      panelsQuery.refetch();
      toast({ title: t("deleted") });
    } catch {
      toast({ variant: "destructive", title: "Error" });
    }
  };

  // ── Tab definitions ───────────────────────────────────────────────────────
  const tabs: SubTab[] = [
    { key: "panels", label: isAr ? "اللوحات" : "Panels", icon: <Ticket className="w-4 h-4" /> },
    { key: "overview", label: isAr ? "الإحصائيات" : "Overview", icon: <BarChart3 className="w-4 h-4" /> },
  ];

  // ── Loading ───────────────────────────────────────────────────────────────
  const isEditorOpen = selectedPanelId !== null;
  const isLoading = panelsQuery.isPending || subQuery.isPending;
  // The overview tab's stats are part of the page's INITIAL load — gate them
  // here through the ONE shared PageShell skeleton instead of letting the
  // page frame appear first and then load again with an inner skeleton.
  const isOverviewLoading = activeTab === "overview" && statsQuery.isPending;

  if ((isLoading || isOverviewLoading) && !isEditorOpen) return <PageShell loading maxWidth="5xl" />;

  // The panel being edited: "new" → null baseline, "<id>" → fetch baseline from query cache
  const panelToEdit = selectedPanelId === "new"
    ? baselineConfig
    : baselineConfig ?? (panels.find((p: any) => p.id === selectedPanelId) ? normalizeTicketConfig(panels.find((p: any) => p.id === selectedPanelId), panels.length) : null);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <PageShell maxWidth="5xl">
      <PageHeader
        title={isAr ? "نظام التذاكر" : "Ticket System"}
        description={
          isAr
            ? "أنشئ وأدِر لوحات التذاكر لسيرفرك"
            : "Create and manage ticket panels for your server"
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {/* Only show tabs when not in editor */}
      {!isEditorOpen && (
        <SubTabs
          tabs={tabs}
          active={activeTab}
          onChange={(key) => goTo({ tab: key as "panels" | "overview" })}
        />
      )}

      {/* Editor view */}
      {isEditorOpen ? (
        <TicketPanel
          guildId={guildId || ""}
          isAr={isAr}
          panelToEdit={selectedPanelId === "new" ? null : panelToEdit}
          panelsCount={panels.length}
          onSaved={() => {
            panelsQuery.refetch();
          }}
          onBack={() => {
            setBaselineConfig(null);
            goTo({ panel: null });
          }}
        />
      ) : activeTab === "panels" ? (
        <TicketList
          panels={panels}
          channels={channels}
          limit={ticketPanelLimit}
          onNewPanel={openNew}
          onEditPanel={openEdit}
          onDeletePanel={deletePanel}
          readOnly={readOnly}
        />
      ) : (
        <TicketOverview stats={statsQuery.data} />
      )}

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
