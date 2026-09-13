import { useMemo } from "react";
import { Plus } from "lucide-react";
import { LayoutPanelLeft } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { ProLockedArea } from "@/components/dashboard";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { PanelsTable } from "../components/panels/PanelsTable";
import { QuickStart } from "../components/panels/QuickStart";
import { UsagePill } from "../components/shared/UsagePill";
import { primaryButton, BRAND } from "../styles";
import type { PanelTemplate } from "../templates";
import type { ApplicationsStats, Entity, Panel, PanelStatBreakdown } from "../types";

interface PanelsTabProps {
  panels: Panel[];
  channels: Entity[];
  stats?: ApplicationsStats;
  onOpen: (panelId: string) => void;
  onCreateBlank: () => void;
  onCreateFromTemplate: (tpl: PanelTemplate) => void;
  onDuplicate: (panelId: string) => void;
  onDelete: (panelId: string) => void;
  readOnly: boolean;
}

export function PanelsTab({
  panels,
  channels,
  stats,
  onOpen,
  onCreateBlank,
  onCreateFromTemplate,
  onDuplicate,
  onDelete,
  readOnly,
}: PanelsTabProps) {
  const { t } = useTranslation();
  // QuickStart templates are admin-gated (dormant in default mode).
  const { locked: templatesLocked } = useGate("applications", "applications.templates");

  const statsByPanel = useMemo(() => {
    if (!stats?.perPanel) return undefined;
    return stats.perPanel.reduce<Record<string, PanelStatBreakdown>>((acc, p) => {
      acc[p.panelId] = p;
      return acc;
    }, {});
  }, [stats]);

  // The pill counts what's on screen, so it stays correct for unsaved additions.
  // Server plan limit overlaid by the admin gate; both absent → unlimited (null).
  const gateLimit = useFreeLimit("applications.panels", stats?.panelLimit ?? -1, "applications");
  const limit = gateLimit === Number.POSITIVE_INFINITY ? null : gateLimit;

  return (
    <div className="space-y-4">
      {/* Header row, not a SectionCard — DataTable renders its own card, and
          nesting one inside the other would double-frame the table. */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3">
          <span
            className="flex items-center justify-center shrink-0"
            style={{ color: BRAND }}
          >
            <LayoutPanelLeft className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-semibold text-sm text-foreground">{t("panels")}</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{t("app_panels_desc")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <UsagePill used={panels.length} limit={limit} />
          {!readOnly && (
            <button type="button" onClick={onCreateBlank} className={primaryButton}>
              <Plus className="w-3.5 h-3.5" />
              {t("new_panel")}
            </button>
          )}
        </div>
      </div>

      <PanelsTable
        panels={panels}
        channels={channels}
        statsByPanel={statsByPanel}
        onOpen={onOpen}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        readOnly={readOnly}
      />

      {!readOnly && (
        <ProLockedArea locked={templatesLocked} plan="PRO" feature="القوالب الجاهزة">
          <QuickStart onPick={onCreateFromTemplate} onBlank={onCreateBlank} />
        </ProLockedArea>
      )}
    </div>
  );
}
