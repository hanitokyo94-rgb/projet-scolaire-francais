import { useState, useEffect, useRef, useCallback } from "react";
import { useParams } from "wouter";
import { useVirtualizer } from "@tanstack/react-virtual";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { getSession } from "@/lib/auth";
import {
  PageShell,
  PageHeader,
  LoadingState,
  EmptyState,
  ErrorState,
} from "@/components/dashboard";
import { FileText, Clock, Maximize2, Minimize2 } from "lucide-react";
import {
  AuditLogEntry,
  formatDate,
  getActionIcon,
  getAvatarUrl,
} from "./components/log-utils.tsx";
import LogDetailPopover from "./components/LogDetailModal";

export default function LogsPage() {
  const { guildId } = useParams<{ guildId?: string }>();
  const { colors, isDark } = useAppTheme();
  const { isAr, t } = useTranslation();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openLogId, setOpenLogId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: logs.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 78,
    overscan: 10,
    measureElement: (el) => el.getBoundingClientRect().height,
    getItemKey: (i) => logs[i]?._id || i,
  });

  useEffect(() => {
    const fetchLogs = async () => {
      if (!guildId) return;
      setIsLoading(true);
      try {
        const session = getSession();
        if (!session?.token) throw new Error("No token");
        const response = await api.get(`/guilds/${guildId}/logs`);
        setLogs(response.data || []);
      } catch (err) {
        console.error("Error fetching guild logs:", err);
        setError(t("failed_to_load_activity"));
      } finally {
        setIsLoading(false);
      }
    };
    fetchLogs();
  }, [guildId]);

  const openLog = useMemo(() => {
    if (!openLogId) return null;
    return logs.find((l) => l._id === openLogId) || null;
  }, [openLogId, logs]);

  const headerRow = (
    <div
      className={`grid grid-cols-[1.6fr_1.6fr_1fr_auto] items-center gap-3 px-4 sm:px-6 py-3 text-[11px] font-bold uppercase tracking-wider ${
        isAr ? "text-right" : "text-left"
      }`}
      style={{
        color: colors.sub,
        background: isDark
          ? "rgba(255, 255, 255, 0.02)"
          : "rgba(0, 0, 0, 0.02)",
        borderBottom: `1px solid ${colors.border}`,
        position: "sticky",
        top: 0,
        zIndex: 1,
        backdropFilter: "blur(8px)",
      }}
    >
      <div>{t("user")}</div>
      <div>{t("action")}</div>
      <div>{t("date")}</div>
      <div className="w-10" />
    </div>
  );

  const renderRow = useCallback(
    (entry: AuditLogEntry, isOpen: boolean) => {
      const hasDiff =
        entry.before !== null &&
        entry.before !== undefined &&
        JSON.stringify(entry.before) !== JSON.stringify(entry.detail);
      return (
        <div
          className={`grid grid-cols-[1.6fr_1.6fr_1fr_auto] items-center gap-3 px-4 sm:px-6 py-4 text-sm border-b transition-colors ${
            isAr ? "text-right" : "text-left"
          } ${
            isOpen
              ? "bg-black/[0.04] dark:bg-white/[0.05]"
              : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
          }`}
          style={{ borderColor: colors.border }}
        >
          {/* User */}
          <div className="min-w-0">
            <div
              className={`flex items-center gap-3 min-w-0 ${
                isAr ? "flex-row-reverse" : "flex-row"
              }`}
            >
              <img
                src={getAvatarUrl(entry)}
                alt={entry.actorUsername}
                loading="lazy"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover shrink-0 shadow-sm"
                style={{ border: `1px solid ${colors.border}` }}
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    `https://cdn.discordapp.com/embed/avatars/0.png`;
                }}
              />
              <div
                className={`min-w-0 flex-1 ${isAr ? "text-right" : "text-left"}`}
              >
                <span
                  className="block font-semibold truncate text-[13px]"
                  style={{ color: colors.text }}
                >
                  {entry.actorUsername}
                </span>
                <span
                  className="block text-[11px] font-mono mt-0.5 truncate opacity-80"
                  style={{ color: colors.sub }}
                >
                  {entry.actorId}
                </span>
              </div>
            </div>
          </div>

          {/* Action */}
          <div className="min-w-0">
            <div
              className={`flex items-center gap-2.5 min-w-0 ${
                isAr ? "flex-row-reverse" : "flex-row"
              }`}
            >
              <span className="shrink-0">{getActionIcon(entry.action)}</span>
              <span
                className="font-medium truncate text-[13px]"
                style={{ color: colors.text }}
                title={entry.action}
              >
                {entry.action}
              </span>
            </div>
          </div>

          {/* Date */}
          <div
            className="text-[11px] sm:text-xs font-semibold tabular-nums truncate"
            style={{ color: colors.sub }}
            title={formatDate(entry.timestamp, isAr)}
          >
            {formatDate(entry.timestamp, isAr)}
          </div>

          {/* Trigger + diff hint */}
          <div className="w-10 flex items-center justify-end gap-1.5">
            {hasDiff && (
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold"
                style={{
                  color: isDark ? "#86efac" : "#047857",
                  background: isDark
                    ? "rgba(34,197,94,0.12)"
                    : "rgba(22,163,74,0.10)",
                  border: isDark
                    ? "1px solid rgba(34,197,94,0.30)"
                    : "1px solid rgba(22,163,74,0.25)",
                }}
                title={isAr ? "يوجد تغييرات" : "Has changes"}
              >
                Δ
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenLogId(isOpen ? null : entry._id);
              }}
              aria-label="View details"
              className="inline-flex items-center justify-center w-7 h-7 rounded-lg transition-all hover:scale-105 active:scale-95"
              style={{
                background: isOpen
                  ? isDark
                    ? "rgba(255,255,255,0.10)"
                    : "rgba(0,0,0,0.08)"
                  : isDark
                  ? "rgba(255,255,255,0.04)"
                  : "rgba(0,0,0,0.04)",
                color: isOpen
                  ? colors.text
                  : colors.sub,
                border: `1px solid ${
                  isOpen
                    ? colors.border
                    : isDark
                    ? "rgba(255,255,255,0.06)"
                    : "rgba(0,0,0,0.06)"
                }`,
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                className={`w-3.5 h-3.5 transition-transform ${
                  isOpen ? "rotate-90" : ""
                } ${isAr ? "" : ""}`}
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </div>
      );
    },
    [colors.border, colors.sub, colors.text, isAr, isDark]
  );

  if (isLoading) return <PageShell loading />;

  const containerMaxHeight = expanded
    ? "calc(100vh - 180px)"
    : "calc(100vh - 320px)";

  return (
    <PageShell>
      <PageHeader
        icon={<FileText className="w-5 h-5" />}
        title={t("dashboard_action_log")}
        description={t("a_complete_list_of")}
        actions={
          logs.length > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-semibold transition-colors"
              style={{
                color: colors.text,
                background: isDark
                  ? "rgba(255,255,255,0.04)"
                  : "rgba(0,0,0,0.04)",
                border: `1px solid ${colors.border}`,
              }}
              title={
                expanded ? (isAr ? "طي" : "Collapse") : (isAr ? "توسيع" : "Expand")
              }
            >
              {expanded ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {expanded ? (isAr ? "طي" : "Collapse") : (isAr ? "توسيع" : "Expand")}
              </span>
            </button>
          ) : null
        }
      />

      {error ? (
        <ErrorState description={error} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-8 h-8" />}
          title={t("no_actions_have_been")}
        />
      ) : (
        <div
          className="rounded-2xl overflow-visible"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
            boxShadow: "0 4px 30px rgba(0, 0, 0, 0.03)",
          }}
        >
          <div
            className="rounded-t-2xl overflow-hidden"
            style={{
              borderBottom: `1px solid ${colors.border}`,
            }}
          >
            {headerRow}
          </div>
          <div
            ref={scrollRef}
            className="overflow-y-auto rounded-b-2xl"
            style={{ maxHeight: containerMaxHeight, minHeight: "300px" }}
          >
            <div
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                position: "relative",
                width: "100%",
              }}
            >
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const entry = logs[virtualRow.index];
                if (!entry) return null;
                const isOpen = openLogId === entry._id;
                return (
                  <div
                    key={virtualRow.key}
                    data-index={virtualRow.index}
                    ref={rowVirtualizer.measureElement}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      transform: `translateY(${virtualRow.start}px)`,
                      zIndex: isOpen ? 5 : 1,
                    }}
                  >
                    <LogDetailPopover
                      log={isOpen ? entry : null}
                      open={isOpen}
                      onOpenChange={(v) => setOpenLogId(v ? entry._id : null)}
                    >
                      <div>{renderRow(entry, isOpen)}</div>
                    </LogDetailPopover>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

import { useMemo } from "react";
