import { createContext, useContext, useState, type ReactNode, type CSSProperties } from "react";
import droxButterfly from "@/pages/drox-butterfly-gold.png";
import { UpgradeRequiredModal, type UpgradePlan } from "./UpgradeRequiredModal";
import "./pro-locked.css";

/**
 * The plan tier required by the CURRENT page, provided once per route by
 * PremiumGateWrapper (guild-access-guard). In-page lock components fall
 * back to it, so a MAX-locked page shows MAX wording/chips without every
 * call site having to pass `plan` manually. Explicit props still win.
 */
export const GateTierContext = createContext<UpgradePlan | null>(null);

function useGatePlan(explicit?: UpgradePlan): UpgradePlan {
  const ctx = useContext(GateTierContext);
  return explicit ?? ctx ?? "PRO";
}

interface GoldenDroxBadgeProps {
  /** Required plan — used by the upgrade frame opened on click. */
  plan?: UpgradePlan;
  /** Localized feature name passed to the upgrade frame. */
  feature?: string;
  /** Accessible label (invisible — the icon itself carries no chrome). */
  tip?: string;
  size?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * The universal "Premium only" marker: the bare golden butterfly asset,
 * nothing behind it — no circle, no ring, no hover bubble. A soft glow
 * breathes on hover and clicking opens the upgrade frame.
 */
export function GoldenDroxBadge({
  plan,
  feature,
  tip = "Premium only",
  size = 16,
  className = "",
  onClick,
}: GoldenDroxBadgeProps) {
  const tier = useGatePlan(plan);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={tip}
        className={`pro-gold-icon ${className}`}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onClick?.();
          setOpen(true);
        }}
      >
        <img
          src={droxButterfly}
          alt=""
          aria-hidden="true"
          className="pro-gold-img"
          style={{ width: size, height: size }}
          draggable={false}
        />
      </button>
      {open && (
        <UpgradeRequiredModal plan={tier} feature={feature} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

interface ProLockedTitleProps {
  /** When true the golden icon is appended after the title text. */
  locked: boolean;
  plan?: UpgradePlan;
  /** Localized feature name passed to the upgrade frame. */
  feature?: string;
  /** The section title (string or node) the icon is appended to. */
  title: ReactNode;
}

/**
 * Section-card title variant: when locked, the bare golden butterfly sits
 * right after the title text (click → upgrade frame). Unlocked → the bare
 * title.
 */
export function ProLockedTitle({
  locked,
  plan,
  feature,
  title,
}: ProLockedTitleProps) {
  const tier = useGatePlan(plan);
  if (!locked) return <>{title}</>;
  return (
    <span className="inline-flex items-center gap-2 align-middle" data-pro-locked="true">
      <span>{title}</span>
      <GoldenDroxBadge plan={tier} feature={feature} size={13} />
    </span>
  );
}

interface ProLockedAreaProps {
  /** When true the content is frozen and the golden icon is shown. */
  locked: boolean;
  plan?: UpgradePlan;
  /** Localized feature name passed to the upgrade frame. */
  feature?: string;
  children: ReactNode;
  /** Wrap styling applied to the relative container (only when locked). */
  className?: string;
  style?: CSSProperties;
}

/**
 * Freezes a whole section when the guild lacks the required plan:
 * the children stay visible but cannot be touched in any way, and the
 * bare golden butterfly floats in the section's corner (click → upgrade
 * frame).
 *
 * While `locked === false` this component renders children directly with
 * zero wrapper DOM, so unlocked layouts are byte-for-byte unchanged.
 */
export function ProLockedArea({
  locked,
  plan,
  feature,
  children,
  className = "",
  style,
}: ProLockedAreaProps) {
  const tier = useGatePlan(plan);
  if (!locked) return <>{children}</>;
  return (
    <div className={`relative ${className}`} style={style} data-pro-locked="true">
      <GoldenDroxBadge
        plan={tier}
        feature={feature}
        className="pro-locked-badge-corner"
      />
      <div className="pro-locked-content" aria-disabled="true">
        {children}
      </div>
    </div>
  );
}

interface ProLockedControlProps {
  locked: boolean;
  plan?: UpgradePlan;
  /** Localized feature name passed to the upgrade frame. */
  feature?: string;
  children: ReactNode;
  /** Gap class between the frozen control and the icon. */
  className?: string;
}

/**
 * Inline variant for single controls (switches, pickers) inside a
 * SettingRow: the control freezes in place WITHOUT any inline icon —
 * the golden butterfly belongs next to the section title (ProLockedTitle)
 * or in the area corner (ProLockedArea), never squeezed between the
 * control and its frame. The gate tier is still exposed through
 * GateTierContext so the enclosing title/area badge shows the right plan.
 */
export function ProLockedControl({
  locked,
  children,
  className = "",
}: ProLockedControlProps) {
  if (!locked) return <>{children}</>;
  return (
    <div className={className} data-pro-locked="true">
      <div className="pro-locked-content" aria-disabled="true">
        {children}
      </div>
    </div>
  );
}
