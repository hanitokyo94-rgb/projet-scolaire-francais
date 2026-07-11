import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { PageShell, PageHeader, SubTabs, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Button } from "@/components/ui/button";
import TicketOverview from "./TicketOverview";
import TicketList from "./TicketList";
import { defaultTicketConfig, normalizeTicketConfig, STEPS, type TicketConfig } from "./constants";
import type { GuildEntity } from "./components/steps/types";
import { AppearanceStep } from "./components/steps/AppearanceStep";
import { OptionsStep } from "./components/steps/OptionsStep";
import { PermissionsStep } from "./components/steps/PermissionsStep";
import { PointsStep } from "./components/steps/PointsStep";
import { FeaturesStep } from "./components/steps/FeaturesStep";
import { DestinationStep } from "./components/steps/DestinationStep";

const isCategory = (c: { type: number | string }) => c.type === 4 || c.type === "GUILD_CATEGORY" || c.type === "category";
const isText = (c: { type: number | string }) => c.type === 0 || c.type === 5;

export default function TicketSettings() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_tickets");
  const { lang, isAr, _ } = useTranslation();
  const { toast } = useToast();

  const [view, setView] = useState<"list" | "edit" | "overview">("list");
  const [step, setStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState<TicketConfig>(defaultTicketConfig());
  const [baselineConfig, setBaselineConfig] = useState<TicketConfig | null>(null);

  const { roles, channels: allChannels, loading: guildDataLoading } = useGuildData(guildId);
  const channels = useMemo<GuildEntity[]>(() => allChannels.filter(isText).map((c) => ({ id: c.id, name: c.name })), [allChannels]);
  const categories = useMemo<GuildEntity[]>(() => allChannels.filter(isCategory).map((c) => ({ id: c.id, name: c.name })), [allChannels]);
  const roleEntities = useMemo<GuildEntity[]>(() => roles.map((r) => ({ id: r.id, name: r.name })), [roles]);

  const panelsQuery = useQuery<any[]>({
    queryKey: ["tickets-panels", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => (await api.get(`/tickets/${guildId}`)).data || [],
  });
  const subQuery = useQuery<any>({
    queryKey: ["tickets-subscription", guildId],
    enabled: Boolean(guildId),
    queryFn: async () => {
      try { return (await api.get(`/subscriptions/${guildId}`)).data?.subscription || null; }
      catch { return null; }
    },
  });
  const statsQuery = useQuery<any>({
    queryKey: ["tickets-stats", guildId],
    enabled: Boolean(guildId) && view === "overview",
    queryFn: async () => {
      try { return (await api.get(`/tickets/${guildId}/stats`)).data; }
      catch { return null; }
    },
  });

  const panels = panelsQuery.data || [];
  const subscription = subQuery.data;
  const isMaxActive = subscription?.status === "active" && subscription?.plan === "max_monthly";
  const { dirty, commit } = useDirtyState(config, baselineConfig);

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const subColor = { color: colors.sub };

  const openNew = () => {
    if (!isMaxActive && panels.length >= 1) {
      toast({ variant: "destructive", title: _("تحتاج اشتراك MAX", "MAX Required", "Abonnement MAX requis"), description: _("إنشاء أكثر من لوحة يتطلب اشتراك MAX.", "Creating multiple panels requires a MAX subscription.", "La création de plusieurs panels nécessite un abonnement MAX.") });
      return;
    }
    const fresh = defaultTicketConfig(panels.length);
    setConfig(fresh);
    setBaselineConfig(fresh);
    setStep(1);
    setView("edit");
  };

  const openEdit = (panel: any) => {
    const normalized = normalizeTicketConfig(panel, panels.length);
    normalized.id = panel.id;
    setConfig(normalized);
    setBaselineConfig(normalized);
    setStep(1);
    setView("edit");
  };

  const deletePanel = async (id: string) => {
    if (readOnly) return;
    try {
      await api.delete(`/tickets/${guildId}/${id}`);
      panelsQuery.refetch();
      toast({ title: _("تم الحذف", "Deleted", "Supprimé") });
    } catch { toast({ variant: "destructive", title: "Error" }); }
  };

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post(`/tickets/${guildId}`, { config });
      await panelsQuery.refetch();
      commit(config);
      toast({ title: _("تم الحفظ بنجاح!", "Saved successfully!", "Enregistré avec succès!") });
      setView("list");
      setStep(1);
    } catch {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsSaving(false);
    }
  };

  if (view === "overview") {
    return <TicketOverview lang={lang} colors={colors} stats={statsQuery.data} loadingStats={statsQuery.isFetching} onBack={() => setView("list")} />;
  }

  if (view === "list") {
    if (panelsQuery.isPending || subQuery.isPending) return <PageShell maxWidth="xl" loading />;
    return (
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
    );
  }

  if (guildDataLoading) return <PageShell maxWidth="xl" loading />;

  const stepProps = { config, setConfig, roles: roleEntities, channels, categories, guildId: guildId || "", readOnly };

  return (
    <PageShell maxWidth="xl">
      <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
        <Button variant="ghost" size="icon" onClick={() => setView("list")} className="rounded-full shrink-0" style={{ color: colors.text }}>
          <ChevronLeft className={isAr ? "rotate-180" : ""} />
        </Button>
        <PageHeader title={config.name || _("لوحة تذاكر", "Ticket Panel")} description={_("إعداد لوحة التذاكر", "Configure the ticket panel")} />
      </div>

      {readOnly && <ReadOnlyBanner />}

      <SubTabs
        tabs={STEPS.map((s) => ({ key: String(s.id), label: isAr ? s.ar : s.en }))}
        active={String(step)}
        onChange={(k) => setStep(Number(k))}
      />

      {step === 1 && <AppearanceStep {...stepProps} />}
      {step === 2 && <OptionsStep {...stepProps} />}
      {step === 3 && <PermissionsStep {...stepProps} />}
      {step === 4 && <PointsStep {...stepProps} />}
      {step === 5 && <FeaturesStep {...stepProps} />}
      {step === 6 && <DestinationStep {...stepProps} />}

      <div className={`flex items-center justify-between pt-2 ${isAr ? "flex-row-reverse" : ""}`}>
        <Button variant="ghost" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1} className="rounded-xl h-11 px-5" style={{ color: colors.sub }}>
          {_("رجوع", "Back")}
        </Button>
        {step < 6 && (
          <Button onClick={() => setStep((s) => Math.min(6, s + 1))} className="rounded-xl h-11 px-8 font-semibold" style={{ background: colors.text, color: colors.bg }}>
            {_("متابعة", "Next")}
          </Button>
        )}
      </div>

      {!readOnly && (
        <SaveBar dirty={dirty && !!config.targetChannel} saving={isSaving} onSave={handleSave} />
      )}
    </PageShell>
  );
}
