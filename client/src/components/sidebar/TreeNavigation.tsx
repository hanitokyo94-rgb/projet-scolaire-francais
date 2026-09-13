// TreeNavigation.tsx — Dashboard sidebar navigation rendered with the
// generic tree-view component (components/ui/tree-view.tsx):
//
//   <TreeView role="tree">                    (root)
//     <TreeViewItem category>                 (glass header, collapsible)
//       <TreeViewItem>…</TreeViewItem>        (nav entries, recursive, any depth)
//
// Data + permission filtering live in sidebar/navData.tsx; tree lines, glass
// rows and RTL mirroring live in sidebar/tree-navigation.css. Categories may
// opt out of the default expanded state via `defaultOpen: false` — they then
// open automatically whenever one of their children becomes active.
//
// Tree lines (├─ ├─ ╰─ roots) are OPT-IN via `treeLines: true` — only four
// groups are rooted: Welcome Settings, Tickets, APPLICATIONS, NOTIFICATIONS.
// Every other group renders plain (indent, no lines). Rooted groups always
// start expanded; the user may collapse them (a stale hint never re-opens).
// Group headers never take an active state — only inner leaf rows do.
import { useMemo } from "react";
import { TreeView, TreeViewItem, TreeViewItemRow } from "@/components/ui/tree-view";
import { isLeafActive, isSectionActive, type NavEntry, type NavIcon } from "./navData";
import type { PageBadgeConfig } from "@/lib/premium-gates-types";
import { BADGE_COLORS } from "@/lib/premium-gates-types";
import "./tree-navigation.css";

export interface TreeNavCategory {
  category: string;
  icon?: NavIcon;
  items: NavEntry[];
  /** Categories start expanded unless they opt out (closed until opened). */
  defaultOpen?: boolean;
  /** Draws the branching roots (├─ ├─ ╰─) under this category header. */
  treeLines?: boolean;
}

interface TreeNavigationProps {
  categories: TreeNavCategory[];
  location: string;
  search: string;
  onClose?: () => void;
  /** Returns true when clicking this entry must NOT navigate (e.g. MAX-gated). */
  isEntryBlocked?: (entry: NavEntry) => boolean;
  /** Called instead of navigating when `isEntryBlocked` returns true. */
  onBlockedEntryClick?: (entry: NavEntry) => void;
  /** Pages freed by premium gates (MAX badge hidden for them). */
  freedPages?: string[];
  /**
   * Custom badge to render for a given page slug — overrides the legacy
   * `entry.badge` field. Returns null when no custom badge should appear.
   */
  resolveBadge?: (pageSlug: string) => PageBadgeConfig | null;
  /** Returns true when a page is locked (drives the click-block behaviour). */
  isLocked?: (pageSlug: string) => boolean;
}

/** Small inline padlock SVG glyph (12px) — used when `badge.lockIcon === true`. */
function LockGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="11" width="18" height="11" rx="2.5" ry="2.5" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

/** Renders a custom badge chip — supports label, emoji, lock icon, color, pulse.
 *
 * Uses INLINE STYLES for color (not Tailwind utility classes) so it survives
 * the dashboard-ui color-neutralizer in index.css that force-rewrites every
 * Tailwind color utility (bg-violet-*, bg-amber-*, etc.) to grayscale.
 */
const BADGE_HEX: Record<NonNullable<PageBadgeConfig["color"]>, { bg: string; text: string; border: string }> = {
  purple: { bg: "rgba(139, 92, 246, 0.18)", text: "#A78BFA", border: "rgba(139, 92, 246, 0.45)" }, // violet-500/400 — cold purple
  amber:  { bg: "rgba(245, 158, 11, 0.18)", text: "#F59E0B", border: "rgba(245, 158, 11, 0.45)" },
  emerald:{ bg: "rgba(16, 185, 129, 0.18)", text: "#10B981", border: "rgba(16, 185, 129, 0.45)" },
  sky:    { bg: "rgba(14, 165, 233, 0.18)", text: "#0EA5E9", border: "rgba(14, 165, 233, 0.45)" },
  rose:   { bg: "rgba(244, 63, 94, 0.18)", text: "#F43F5E", border: "rgba(244, 63, 94, 0.45)" },
};

function CustomBadge({ badge }: { badge: PageBadgeConfig }) {
  const colorKey = badge.color ?? "purple";
  const hex = BADGE_HEX[colorKey];
  const pulseStyle = badge.pulse
    ? { animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite" }
    : {};
  // Compose the visible content
  const content: React.ReactNode = badge.lockIcon ? (
    <LockGlyph />
  ) : (
    <>
      {badge.emoji ? <span className="text-[10px] leading-none">{badge.emoji}</span> : null}
      {badge.label ? <span>{badge.label}</span> : null}
    </>
  );
  return (
    <span
      className="tree-badge-glass"
      style={{
        background: hex.bg,
        color: hex.text,
        borderColor: hex.border,
        boxShadow: `inset 0 0.5px 0 rgba(255,255,255,0.28), 0 1px 6px ${hex.bg}`,
        ...pulseStyle,
      }}
      data-badge-color={colorKey}
    >
      {content}
    </span>
  );
}

/** True when any descendant of `entries` matches the current location. */
function subtreeActive(
  entries: NavEntry[],
  location: string,
  search: string,
): boolean {
  return entries.some((e) =>
    e.children && e.children.length > 0
      ? subtreeActive(e.children, location, search)
      : e.section
        ? isSectionActive(e.url, location, search)
        : isLeafActive(e.url, location),
  );
}

/** Group class for a nested <ul>: "tree-lined" draws the branch roots, the
    plain variant keeps the indent without any lines. */
function groupClass(treeLines?: boolean): string {
  return treeLines ? "tree-children tree-lined" : "tree-children tree-plain";
}

interface RenderCtx {
  location: string;
  search: string;
  onClose?: () => void;
  isEntryBlocked?: (entry: NavEntry) => boolean;
  onBlockedEntryClick?: (entry: NavEntry) => void;
  /** Page ids the premium-gates config made fully free (hides MAX badges). */
  freedPages?: string[];
  /** Resolve a custom badge for a page slug — returns null to skip. */
  resolveBadge?: (pageSlug: string) => PageBadgeConfig | null;
  /** Returns true when a page is locked (drives click-blocking). */
  isLocked?: (pageSlug: string) => boolean;
}

/** "Less" counterpart for the more-expander label (nav language agnostic:
    navData titles the group "المزيد" in Arabic, "More" otherwise). */
function langLess(moreTitle: string): string {
  return moreTitle === "المزيد" ? "أقل" : "Less";
}

// Renders one nav entry as a TreeViewItem. IMPORTANT: the TreeViewItem must
// be returned DIRECTLY (no wrapper component) — TreeViewItem detects its row
// and child items by element type.
function renderNavItem(entry: NavEntry, ctx: RenderCtx) {
  const children = entry.children ?? [];
  const hasChildren = children.length > 0;
  const childActive = hasChildren
    ? subtreeActive(children, ctx.location, ctx.search)
    : false;
  const leafActive = entry.section
    ? isSectionActive(entry.url, ctx.location, ctx.search)
    : isLeafActive(entry.url, ctx.location);

  // Page slug — last segment of the URL (e.g. "botprofile" from
  // /dashboard/:guildId/botprofile). Used to resolve custom badge + lock state.
  const pageSlug = entry.url.split("/").pop() || "";

  // Custom badge via the premium-gates resolver (new v2 system).
  const customBadge = ctx.resolveBadge?.(pageSlug) ?? null;

  // Legacy MAX badge: still hidden when an admin/event freed the page.
  const freedByGate =
    entry.badge === "MAX" && ctx.freedPages?.includes(pageSlug) === true;
  const showLegacyBadge = Boolean(entry.badge) && !freedByGate && !customBadge;

  const renderedIcon =
    typeof entry.icon === "function" ? entry.icon({ active: childActive }) : entry.icon;
  const id = `item:${entry.title}:${entry.url}`;
  const label = (
    <>
      {entry.title}
      {showLegacyBadge ? (
        <span className={entry.badge === "New" ? "tree-badge-new" : "tree-badge-glass"}>
          {entry.badge}
        </span>
      ) : null}
      {customBadge ? <CustomBadge badge={customBadge} /> : null}
    </>
  );

  // Locked page — block click + show a hover cursor that hints the lock
  if (!hasChildren && ctx.isLocked?.(pageSlug)) {
    return (
      <TreeViewItem key={id} id={id} textValue={entry.title}>
        <TreeViewItemRow
          icon={renderedIcon}
          href={entry.url}
          active={leafActive}
          onClick={(event) => {
            // Block navigation; let the sidebar's onBlockedEntryClick
            // float the upgrade frame above the current screen.
            if (ctx.isEntryBlocked?.(entry)) {
              event.preventDefault();
              ctx.onBlockedEntryClick?.(entry);
              return;
            }
            // Even if the entry isn't explicitly marked as blocked via
            // requiresMax, respect the lock from the gates config too.
            if (ctx.isLocked?.(pageSlug)) {
              event.preventDefault();
              ctx.onBlockedEntryClick?.(entry);
              return;
            }
            ctx.onClose?.();
          }}
        >
          {label}
        </TreeViewItemRow>
      </TreeViewItem>
    );
  }

  if (!hasChildren) {
    return (
      <TreeViewItem key={id} id={id} textValue={entry.title}>
        <TreeViewItemRow
          icon={renderedIcon}
          href={entry.url}
          active={leafActive}
          onClick={(event) => {
            // MAX-gated entry: the page NEVER opens — block the navigation
            // and float the upgrade frame above the current screen instead.
            if (ctx.isEntryBlocked?.(entry)) {
              event.preventDefault();
              ctx.onBlockedEntryClick?.(entry);
              return;
            }
            ctx.onClose?.();
          }}
        >
          {label}
        </TreeViewItemRow>
      </TreeViewItem>
    );
  }
  // Bare "+ More" expander (NOTIFICATIONS): a thin-text toggle row — no
  // glass tile, no background, no border — that folds the secondary
  // platforms away. Opens automatically when a hidden child is active; the
  // plus glyph rotates into an × and the label swaps More→Less while open.
  // Styling hooks live on the .tree-item.tree-more wrapper (tree-navigation.css).
  if (entry.moreGroup && hasChildren) {
    return (
      <TreeViewItem
        key={id}
        id={id}
        textValue={entry.title}
        className="tree-item tree-more"
        defaultExpanded={childActive}
        groupClassName="tree-children tree-plain"
      >
        <TreeViewItemRow>
          <span className="tree-more-plus" aria-hidden="true">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
              <path d="M6 1.5v9M1.5 6h9" />
            </svg>
          </span>
          <span className="tree-more-closed">{entry.title}</span>
          <span className="tree-more-open">{langLess(entry.title)}</span>
        </TreeViewItemRow>
        {children.map((child) => renderNavItem(child, ctx))}
      </TreeViewItem>
    );
  }
  // Group header rows NEVER take an active state — only their inner leaf
  // options do. Rooted groups start expanded (user may collapse them).
  return (
    <TreeViewItem
      key={id}
      id={id}
      textValue={entry.title}
      defaultExpanded={childActive || Boolean(entry.treeLines)}
      groupClassName={groupClass(entry.treeLines)}
    >
      <TreeViewItemRow icon={renderedIcon}>
        {label}
      </TreeViewItemRow>
      {children.map((child) => renderNavItem(child, ctx))}
    </TreeViewItem>
  );
}

export function TreeNavigation({
  categories,
  location,
  search,
  onClose,
  freedPages,
  isEntryBlocked,
  onBlockedEntryClick,
  resolveBadge,
  isLocked,
}: TreeNavigationProps) {
  const ctx = useMemo<RenderCtx>(
    () => ({ location, search, onClose, isEntryBlocked, onBlockedEntryClick, freedPages, resolveBadge, isLocked }),
    [location, search, onClose, isEntryBlocked, onBlockedEntryClick, freedPages, resolveBadge, isLocked],
  );

  return (
    <div className="tree-nav">
      <TreeView className="tree-top" aria-label="Drox dashboard navigation">
        {categories.map((cat) => {
          const catActive = subtreeActive(cat.items, location, search);
          // Category headers never light up — icons render in idle state.
          const renderedCatIcon =
            typeof cat.icon === "function" ? cat.icon({ active: false }) : cat.icon;
          const catId = `cat:${cat.category}`;
          return (
            <TreeViewItem
              key={cat.category}
              id={catId}
              textValue={cat.category}
              className="tree-category"
              groupClassName={groupClass(cat.treeLines)}
              defaultExpanded={(cat.defaultOpen ?? true) || catActive}
            >
              <TreeViewItemRow variant="category" icon={renderedCatIcon}>
                {cat.category}
              </TreeViewItemRow>
              {cat.items.map((item) => renderNavItem(item, ctx))}
            </TreeViewItem>
          );
        })}
      </TreeView>
    </div>
  );
}
