import { getSession } from "@/lib/auth";
import { UpgradeRequiredModal } from "@/components/dashboard";

export function skipProModal() {
  const session = getSession();
  const userId = session?.user?.id || "guest";
  localStorage.setItem(`pro_modal_skipped_${userId}`, "1");
}

export function isProModalSkipped(): boolean {
  const session = getSession();
  const userId = session?.user?.id || "guest";
  return !!localStorage.getItem(`pro_modal_skipped_${userId}`);
}

interface ProModalProps {
  lang: string;
  onClose: () => void;
  planType?: "PRO" | "MAX";
  accessDeniedPage?: string;
}

export default function ProModal({
  onClose,
  planType = "PRO",
  accessDeniedPage,
}: ProModalProps) {
  return (
    <UpgradeRequiredModal
      plan={planType}
      feature={accessDeniedPage}
      onClose={() => {
        skipProModal();
        onClose();
      }}
    />
  );
}
