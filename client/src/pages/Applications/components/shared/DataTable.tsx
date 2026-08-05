import type { ReactNode } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

export interface Column<T> {
  key: string;
  header: string;
  /** CSS width for the column, e.g. "30%" or "120px". */
  width?: string;
  align?: "start" | "end";
  /** Hide this column in the stacked mobile card. */
  hideOnMobile?: boolean;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
}

/**
 * Themed table. Deliberately not built on `components/ui/table.tsx`: that file
 * is untouched shadcn on a token set this dashboard doesn't theme (`bg-muted`,
 * `text-muted-foreground`) and has zero consumers, so adopting it would mean
 * rewriting it anyway.
 *
 * Below `sm` each row renders as a stacked card, so there's no horizontal scroll
 * on mobile.
 */
export function DataTable<T>({ columns, rows, rowKey, onRowClick, empty }: DataTableProps<T>) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";

  if (rows.length === 0 && empty) {
    return <>{empty}</>;
  }

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
      dir={isAr ? "rtl" : "ltr"}
    >
      {/* ── Desktop: real table ── */}
      <table className="w-full hidden sm:table border-collapse">
        <thead>
          <tr style={{ borderBottom: `1px solid ${colors.border}` }}>
            {columns.map((c) => (
              <th
                key={c.key}
                className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.08em] whitespace-nowrap"
                style={{
                  color: colors.sub,
                  width: c.width,
                  textAlign: c.align === "end" ? (isAr ? "left" : "right") : isAr ? "right" : "left",
                }}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors ${onRowClick ? "cursor-pointer hover:bg-secondary/60" : ""}`}
              style={i > 0 ? { borderTop: `1px solid ${colors.border}` } : undefined}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className="px-4 py-3 text-sm align-middle"
                  style={{
                    textAlign: c.align === "end" ? (isAr ? "left" : "right") : isAr ? "right" : "left",
                  }}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* ── Mobile: stacked cards ── */}
      <div className="sm:hidden divide-y" style={{ borderColor: colors.border }}>
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`p-4 space-y-2 ${onRowClick ? "cursor-pointer active:bg-secondary/60" : ""}`}
            style={{ borderColor: colors.border }}
          >
            {columns
              .filter((c) => !c.hideOnMobile)
              .map((c) => (
                <div key={c.key} className="flex items-start justify-between gap-3">
                  <span
                    className="text-[10px] font-bold uppercase tracking-[0.08em] pt-0.5 shrink-0"
                    style={{ color: colors.sub }}
                  >
                    {c.header}
                  </span>
                  <span className="text-sm text-end min-w-0">{c.render(row)}</span>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
