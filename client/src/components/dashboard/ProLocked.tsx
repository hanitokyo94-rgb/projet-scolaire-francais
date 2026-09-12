import { useState, type ReactNode, type CSSProperties } from "react";
import droxLogo from "@/pages/drox.png";
import { UpgradeRequiredModal, type UpgradePlan } from "./UpgradeRequiredModal";
import "./pro-locked.css";

interface GoldenDroxBadgeProps {
  /** Required plan for the gated feature — shown as the chip label. */
  plan?: UpgradePlan;
  /** Localized feature name passed to the upgrade frame. */
  feature?: string;
  /** Hide the text label and show only the golden butterfly. */
  iconOnly?: boolean;
  size?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * The universal "Pro-only" marker: the Drox butterfly recolored to gold
 * inside a shimmering chip. Clicking it opens the upgrade frame.
 */
export function GoldenDroxBadge({
  plan = "PRO",
  feature,
  iconOnly = false,
  size = 20,
  className = "",
  onClick,
}: GoldenDroxBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={`Requires ${plan} plan`}
        title={`Requires ${plan} plan`}
        className={`pro-gold-chip ${className}`}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onClick?.();
          setOpen(true);
        }}
      >
        <img
          src={droxLogo}
          alt=""
          aria-hidden="true"
          className="drox-gold-img"
          style={{ width: size, height: size }}
          draggable={false}
        />
        {!iconOnly && <span className="pro-gold-chip-label">{plan}</span>}
      </button>
      {open && (
        <UpgradeRequiredModal plan={plan} feature={feature} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

interface ProLockedAreaProps {
  /** When true the content is frozen and the golden badge is shown. */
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
 * golden Drox badge floats in the section's corner (clickable → upgrade).
 *
 * While `locked === false` this component renders children directly with
 * zero wrapper DOM, so unlocked layouts are byte-for-byte unchanged.
 */
export function ProLockedArea({
  locked,
  plan = "PRO",
  feature,
  children,
  className = "",
  style,
}: ProLockedAreaProps) {
  if (!locked) return <>{children}</>;
  return (
    <div className={`relative ${className}`} style={style} data-pro-locked="true">
      <GoldenDroxBadge plan={plan} feature={feature} className="pro-locked-badge-corner" />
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
  /** Gap class between the frozen control and the badge. */
  className?: string;
}

/**
 * Inline variant for single controls (switches, pickers) inside a
 * SettingRow: the control freezes in place and the golden chip sits
 * right next to it (flex direction follows the page dir automatically).
 */
export function ProLockedControl({
  locked,
  plan = "PRO",
  feature,
  children,
  className = "gap-2",
}: ProLockedControlProps) {
  if (!locked) return <>{children}</>;
  return (
    <div className={`flex items-center ${className}`} data-pro-locked="true">
      <div className="pro-locked-content" aria-disabled="true">
        {children}
      </div>
      <GoldenDroxBadge plan={plan} feature={feature} />
    </div>
  );
}
