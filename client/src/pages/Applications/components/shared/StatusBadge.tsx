import { Check, X } from "lucide-react";
import { Clock } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import type { SubmissionStatus } from "../../types";
import { STATUS_COLORS } from "../../styles";

const ICONS = {
  pending: Clock,
  accepted: Check,
  rejected: X,
} as const;

const LABEL_KEYS = {
  pending: "app_status_pending",
  accepted: "app_status_accepted",
  rejected: "app_status_rejected",
} as const;

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  const { t } = useTranslation();
  const Icon = ICONS[status];
  const color = STATUS_COLORS[status];

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 h-6 rounded-full text-[11px] font-semibold whitespace-nowrap"
      style={{ background: `${color}18`, color, border: `1px solid ${color}33` }}
    >
      <Icon className="w-3 h-3" />
      {t(LABEL_KEYS[status])}
    </span>
  );
}
