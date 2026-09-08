import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { Info, User } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { StatusBadge } from "../shared/StatusBadge";
import type { SubmissionRow } from "../../types";

function relativeDate(ts: number, locale: string): string {
  return new Date(ts).toLocaleString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * One submission as an expandable row. Answers live inline rather than in a modal
 * so a reviewer can scan several applications without losing their place.
 */
export function SubmissionRowCard({ row }: { row: SubmissionRow }) {
  const { t, lang } = useTranslation();
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);

  const name = row.displayName || row.username || row.userId;

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 p-4 text-start transition-colors hover:bg-secondary/50"
        aria-expanded={open}
      >
        {row.avatarUrl ? (
          <img
            src={row.avatarUrl}
            alt=""
            loading="lazy"
            className="w-9 h-9 rounded-full shrink-0 object-cover"
          />
        ) : (
          <span className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center bg-secondary text-muted-foreground">
            <User className="w-4 h-4" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground truncate">{name}</p>
          <p className="text-[11px] text-muted-foreground truncate">
            {row.panelName} · {relativeDate(row.timestamp, lang)}
          </p>
        </div>

        <StatusBadge status={row.status} />
        <ChevronDown
          className="w-4 h-4 shrink-0 text-muted-foreground transition-transform"
          style={{ transform: open ? "rotate(180deg)" : "none" }}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div
              className="px-4 pb-4 pt-1 space-y-3"
              style={{ borderTop: `1px solid ${colors.border}` }}
            >
              {row.reason && (
                <div className="pt-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    {t("app_reason")}
                  </p>
                  <p className="text-sm text-foreground mt-1 whitespace-pre-wrap break-words">
                    {row.reason}
                  </p>
                </div>
              )}

              <div className="pt-3 space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                  {t("app_answers")}
                </p>
                {row.answers.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t("nothing_here_yet")}</p>
                ) : (
                  row.answers.map((a, i) => (
                    <div key={i} className="rounded-xl bg-secondary border border-card-border p-3">
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        {a.question || t("app_question_n", { n: i + 1 })}
                      </p>
                      <p className="text-sm text-foreground mt-1 whitespace-pre-wrap break-words">
                        {a.answer || "—"}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {row.status === "pending" && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-secondary border border-card-border">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-muted-foreground" />
                  <span className="text-[10px] text-muted-foreground leading-snug">
                    {t("app_decide_in_discord")}
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
