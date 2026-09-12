import { useState, type ReactNode, type CSSProperties } from "react";
import droxGold from "@/pages/drox-gold.webp";
import { UpgradeRequiredModal, type UpgradePlan } from "./UpgradeRequiredModal";
import "./pro-locked.css";

interface GoldenDroxBadgeProps {
  /** Required plan — used by the upgrade frame opened on click. */
  plan?: UpgradePlan;
  /** Localized feature name passed to the upgrade frame. */
  feature?: string;
  /** Text revealed when hovering the icon. Defaults to "Premium only". */
  tip?: string;
  /** Where the tooltip pops relative to the icon (corner badges use "bottom"). */
  tipPlacement?: "top" | "bottom";
  size?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * The universal "Premium only" marker: the Drox butterfly recolored to gold
 * inside a compact round icon. Hovering it reveals a golden "Premium only"
 * tooltip; clicking it opens the upgrade frame.
 */
export function GoldenDroxBadge({
  plan = "PRO",
  feature,
  tip = "Premium only",
  tipPlacement = "top",
  size = 16,
  className = "",
  onClick,
}: GoldenDroxBadgeProps) {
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
          src={droxGold}
          alt=""
          aria-hidden="true"
          className="pro-gold-img"
          style={{ width: size, height: size }}
          draggable={false}
        />
        <span
          className={`pro-gold-tip ${tipPlacement === "bottom" ? "pro-gold-tip-below" : ""}`}
          role="tooltip"
        >
          {tip}
        </span>
      </button>
      {open && (
        <UpgradeRequiredModal plan={plan} feature={feature} onClose={() => setOpen(false)} />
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
 * Section-card title variant, matching the reference mockup: when locked,
 * the golden Drox icon sits right after the title text (hover → "Premium
 * only" tooltip, click → upgrade frame). Unlocked → renders the bare title.
 */
export function ProLockedTitle({
  locked,
  plan = "PRO",
  feature,
  title,
}: ProLockedTitleProps) {
  if (!locked) return <>{title}</>;
  return (
    <span className="inline-flex items-center gap-2 align-middle" data-pro-locked="true">
      <span>{title}</span>
      <GoldenDroxBadge plan={plan} feature={feature} size={13} className="pro-gold-title" />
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
 * golden Drox icon floats in the section's corner (hover → "Premium only"
 * tooltip, click → upgrade frame).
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
      <GoldenDroxBadge
        plan={plan}
        feature={feature}
        tipPlacement="bottom"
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
 * SettingRow: the control freezes in place and the golden icon sits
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
