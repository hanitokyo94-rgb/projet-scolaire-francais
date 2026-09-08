import { useEffect, useState } from "react";
import { UpgradeRequiredModal, type UpgradePlan } from "./UpgradeRequiredModal";

/**
 * Global MAX-gate overlay.
 *
 * `openUpgradeGate()` can be called from ANYWHERE (sidebar, pages, guards) —
 * it dispatches a window event and this overlay (mounted once in AppContent)
 * floats the "Please upgrade" frame above the CURRENT screen. The gated page
 * itself never opens: no navigation, no scrim, no covering background —
 * only the frame.
 */
interface GateDetail {
  plan?: UpgradePlan;
  feature?: string;
}

const GATE_EVENT = "drox-upgrade-gate";

export function openUpgradeGate(detail: GateDetail) {
  window.dispatchEvent(new CustomEvent<GateDetail>(GATE_EVENT, { detail }));
}

export function UpgradeGateOverlay() {
  const [gate, setGate] = useState<GateDetail | null>(null);

  useEffect(() => {
    const handler = (e: Event) =>
      setGate((e as CustomEvent<GateDetail>).detail || {});
    window.addEventListener(GATE_EVENT, handler);
    return () => window.removeEventListener(GATE_EVENT, handler);
  }, []);

  if (!gate) return null;
  return (
    <UpgradeRequiredModal
      plan={gate.plan ?? "MAX"}
      feature={gate.feature}
      onClose={() => setGate(null)}
    />
  );
}
