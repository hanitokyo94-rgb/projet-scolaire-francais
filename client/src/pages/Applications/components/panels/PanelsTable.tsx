import { EmojiBadge } from "@/components/ui/discord-emoji";
import { ChevronRight } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Copy, FileText, Hash, Inbox } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { DataTable, type Column } from "../shared/DataTable";
import { EmptyState } from "@/components/dashboard";
import { ghostIconButton, brandAlpha, BRAND } from "../../styles";
import type { Panel, Entity, PanelStatBreakdown } from "../../types";

interface PanelsTableProps {
  panels: Panel[];
  channels: Entity[];
  /** Submission counts keyed by panel id — absent while stats are loading. */
  statsByPanel?: Record<string, PanelStatBreakdown>;
  onOpen: (panelId: string) => void;
  onDuplicate: (panelId: string) => void;
  onDelete: (panelId: string) => void;
  readOnly: boolean;
}

export function PanelsTable({
  panels,
  channels,
  statsByPanel,
  onOpen,
  onDuplicate,
  onDelete,
  readOnly,
}: PanelsTableProps) {
  const { t } = useTranslation();
  const channelName = (id: string) => (channels ?? []).find((c) => c.id === id)?.name;

  const columns: Column<Panel>[] = [
    {
      key: "name",
      header: t("app_col_panel"),
      width: "34%",
      render: (p) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm"
            style={{ background: brandAlpha(0.12), color: BRAND }}
          >
            {(() => {
              const emo = (p.buttons ?? []).find((b) => b.emoji)?.emoji;
              return emo ? <EmojiBadge value={emo} size={18} /> : <FileText className="w-4 h-4" />;
            })()}
          </span>
          <span className="font-semibold text-foreground truncate">
            {p.name.trim() || t("app_untitled_panel")}
          </span>
        </div>
      ),
    },
    {
      key: "channel",
      header: t("app_col_channel"),
      width: "22%",
      render: (p) => {
        const name = channelName(p.channelId);
        return name ? (
          <span className="inline-flex items-center gap-1 text-muted-foreground truncate">
            <Hash className="w-3.5 h-3.5 shrink-0 opacity-60" />
            {name}
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-amber-500">{t("app_not_set")}</span>
        );
      },
    },
    {
      key: "buttons",
      header: t("app_col_buttons"),
      width: "12%",
      align: "end",
      render: (p) => (
        <span className="tabular-nums text-muted-foreground">{p.buttons.length}</span>
      ),
    },
    {
      key: "submissions",
      header: t("app_col_submissions"),
      width: "16%",
      align: "end",
      render: (p) => {
        const s = statsByPanel?.[p.id];
        return (
          <span className="tabular-nums text-muted-foreground">
            {s ? s.total : "—"}
            {s && s.pending > 0 && (
              <span className="ms-1.5 text-[10px] font-bold text-amber-500">+{s.pending}</span>
            )}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: t("actions"),
      width: "16%",
      align: "end",
      hideOnMobile: true,
      render: (p) => (
        <div className="flex items-center justify-end gap-1">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(p.id);
                }}
                className={ghostIconButton}
                aria-label={t("app_duplicate")}
                title={t("app_duplicate")}
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(p.id);
                }}
                className={`${ghostIconButton} text-red-400 hover:bg-red-500/10 hover:text-red-400`}
                aria-label={t("delete")}
                title={t("delete")}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
          <ChevronRight className="w-4 h-4 text-muted-foreground rtl:rotate-180" />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={panels}
      rowKey={(p) => p.id}
      onRowClick={(p) => onOpen(p.id)}
      empty={
        <EmptyState
          icon={<Inbox className="w-6 h-6" />}
          title={t("app_no_panels")}
          description={t("app_no_panels_desc")}
        />
      }
    />
  );
}
