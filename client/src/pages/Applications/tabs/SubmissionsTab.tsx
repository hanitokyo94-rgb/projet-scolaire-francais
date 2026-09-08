import { useEffect, useState } from "react";
import { Check, X, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Clock, Download, Inbox, Search } from "@/components/ui/glass-icons";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { useDragScroll } from "@/hooks/use-drag-scroll";
import { EmptyState, ErrorState, LoadingState } from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import { getApiErrorMessage } from "@/lib/api";
import { StatTile } from "../components/shared/StatTile";
import { SubmissionRowCard } from "../components/submissions/SubmissionRowCard";
import { downloadSubmissionsCsv, useApplicationSubmissions } from "../api";
import { SUBMISSIONS_PAGE_SIZE } from "../constants";
import { STATUS_COLORS, secondaryButton, textInput } from "../styles";
import type { Panel, SubmissionStatus } from "../types";

type StatusFilter = SubmissionStatus | "all";

export function SubmissionsTab({ guildId, panels }: { guildId?: string; panels: Panel[] }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { ref: scrollerRef } = useDragScroll();

  const [panelId, setPanelId] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [rawQuery, setRawQuery] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  // Debounce the search box so typing doesn't fire a request per keystroke.
  useEffect(() => {
    const id = setTimeout(() => setQuery(rawQuery.trim()), 350);
    return () => clearTimeout(id);
  }, [rawQuery]);

  // Any filter change invalidates the current page number.
  useEffect(() => {
    setPage(1);
  }, [panelId, status, query]);

  const params = { panelId, status, q: query, page, pageSize: SUBMISSIONS_PAGE_SIZE };
  const { data, isLoading, isError, refetch, isFetching } = useApplicationSubmissions(
    guildId,
    params,
  );

  const handleExport = async () => {
    if (!guildId) return;
    setExporting(true);
    try {
      await downloadSubmissionsCsv(guildId, params);
    } catch (err) {
      toast({
        title: t("app_export_failed"),
        description: getApiErrorMessage(err),
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) return <LoadingState />;
  if (isError) {
    return <ErrorState description={t("something_went_wrong")} onRetry={() => refetch()} />;
  }

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const counts = data?.counts ?? { pending: 0, accepted: 0, rejected: 0 };
  const countTotal = counts.pending + counts.accepted + counts.rejected;

  const lastPage = Math.max(1, Math.ceil(total / SUBMISSIONS_PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * SUBMISSIONS_PAGE_SIZE + 1;
  const to = Math.min(page * SUBMISSIONS_PAGE_SIZE, total);

  return (
    <div className="space-y-4">
      {/* KPI tiles — counts ignore the status filter, so the chips don't move them. */}
      <div ref={scrollerRef} className="overview-stats-scroller flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 -mx-1 md:gap-4 select-none cursor-grab active:cursor-grabbing">
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<Inbox className="w-4 h-4" />} label={t("app_total_submissions")} value={countTotal} />
        </div>
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<Clock className="w-4 h-4" />} label={t("app_status_pending")} value={counts.pending} color={STATUS_COLORS.pending} />
        </div>
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<Check className="w-4 h-4" />} label={t("app_status_accepted")} value={counts.accepted} color={STATUS_COLORS.accepted} />
        </div>
        <div className="min-w-[min(78vw,280px)] snap-start md:min-w-[240px]">
          <StatTile icon={<X className="w-4 h-4" />} label={t("app_status_rejected")} value={counts.rejected} color={STATUS_COLORS.rejected} />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            className={`${textInput} ps-9`}
            placeholder={t("app_search_submissions")}
          />
        </div>
        <div className="sm:w-48">
          <CustomSelect
            value={panelId}
            onChange={setPanelId}
            options={[
              { value: "all", label: t("app_all_panels") },
              ...panels.map((p) => ({
                value: p.id,
                label: p.name.trim() || t("app_untitled_panel"),
              })),
            ]}
          />
        </div>
        <div className="sm:w-40">
          <CustomSelect
            value={status}
            onChange={(v) => setStatus(v as StatusFilter)}
            searchable={false}
            options={[
              { value: "all", label: t("app_all_statuses") },
              { value: "pending", label: t("app_status_pending") },
              { value: "accepted", label: t("app_status_accepted") },
              { value: "rejected", label: t("app_status_rejected") },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting || total === 0}
          className={secondaryButton}
        >
          {exporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          {t("export_csv")}
        </button>
      </div>

      {/* Rows */}
      {rows.length === 0 ? (
        <EmptyState
          icon={<Inbox className="w-6 h-6" />}
          title={t("app_no_submissions")}
          description={t("app_no_submissions_desc")}
        />
      ) : (
        <div className={`space-y-2 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
          {rows.map((row) => (
            <SubmissionRowCard key={`${row.userId}:${row.panelId}`} row={row} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {total > SUBMISSIONS_PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {t("app_showing_range", { from, to, total })}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className={secondaryButton}
            >
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              {t("app_prev_page")}
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              disabled={page >= lastPage}
              className={secondaryButton}
            >
              {t("app_next_page")}
              <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
