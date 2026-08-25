import { useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { PageShell, UpgradeRequiredModal } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import TicketOverview from "./TicketOverview";
import TicketList from "./TicketList";
import TicketPanel from "./TicketPanel";
import { normalizeTicketConfig } from "./constants";
export default function TicketSettings() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_tickets");
  const { lang, isAr, t } = useTranslation();
  const { toast } = useToast();
  const [view, setView] = useState<"list" | "edit" | "overview">("list");
  const [baselineConfig, setBaselineConfig] = useState<any | null>(null);
  const [upgradeRequest, setUpgradeRequest] = useState<{ plan: "PRO" | "MAX"; feature: string } | null>(null);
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
          (await api.get(`/subscriptions/${guildId}`)).data?.subscription ||
          null
        );
      } catch {
        return null;
      }
    },
  });
  const statsQuery = useQuery<any>({
    queryKey: ["tickets-stats", guildId],
    enabled: Boolean(guildId) && view === "overview",
    queryFn: async () => {
      try {
        return (await api.get(`/tickets/${guildId}/stats`)).data;
      } catch {
        return null;
      }
    },
  });
  const panels = panelsQuery.data || [];
  const subscription = subQuery.data;
  const hasActiveSubscription = subscription?.status === "active";
  const isMaxActive = hasActiveSubscription && subscription?.plan === "max_monthly";
  const isProActive = hasActiveSubscription && subscription?.plan === "monthly";
  const ticketPanelLimit = isMaxActive ? Infinity : isProActive ? 3 : 1;
  const requiredUpgradePlan = isProActive ? "MAX" : "PRO";
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const openNew = () => {
    if (panels.length >= ticketPanelLimit) {
      setUpgradeRequest({
        plan: requiredUpgradePlan,
        feature: isAr ? "إنشاء لوحة تذاكر إضافية" : "Creating an additional ticket panel",
      });
      return;
    }
    setBaselineConfig(null);
    setView("edit");
  };
  const openEdit = (panel: any) => {
    const normalized = normalizeTicketConfig(panel, panels.length);
    normalized.id = panel.id;
    setBaselineConfig(normalized);
    setView("edit");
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
  if (view === "overview") {
    return (
      <>
        <TicketOverview
          lang={lang}
          colors={colors}
          stats={statsQuery.data}
          loadingStats={statsQuery.isFetching}
          onBack={() => setView("list")}
        />
        {upgradeRequest && <UpgradeRequiredModal plan={upgradeRequest.plan} feature={upgradeRequest.feature} onClose={() => setUpgradeRequest(null)} />}
      </>
    );
  }
  if (view === "list") {
    if (panelsQuery.isPending || subQuery.isPending)
      return <PageShell loading />;
    return (
      <>
        <TicketList
          lang={lang}
          colors={colors}
          panels={panels}
          isMaxActive={isMaxActive}
          subColor={subColor}
          cardStyle={cardStyle}
          onNewPanel={openNew}
          onEditPanel={openEdit}
          onDeletePanel={deletePanel}
          onViewOverview={() => setView("overview")}
          readOnly={readOnly}
        />
        {upgradeRequest && (
          <UpgradeRequiredModal
            plan={upgradeRequest.plan}
            feature={upgradeRequest.feature}
            onClose={() => setUpgradeRequest(null)}
          />
        )}
      </>
    );
  }
  if (view === "edit") {
    return (
      <>
        {" "}
        {readOnly && (
          <div className="px-4 pt-4">
            {" "}
            <ReadOnlyBanner />{" "}
          </div>
        )}{" "}
        <TicketPanel
          guildId={guildId || ""}
          isAr={isAr}
          panelToEdit={baselineConfig}
          panelsCount={panels.length}
          onSaved={() => {
            panelsQuery.refetch();
          }}
          onBack={() => setView("list")}
        />{" "}
      </>
    );
  }
  return null;
}
