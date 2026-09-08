// tree-view.tsx — Generic collapsible tree view.
//
// Same public API as the @create-ui tree-view contract:
//
//   import { TreeView, TreeViewItem, TreeViewItemRow } from "@/components/ui/tree-view";
//
//   <TreeView aria-label="Project files" defaultExpandedKeys={["apps"]}>
//     <TreeViewItem id="apps" textValue="apps">
//       <TreeViewItemRow>apps</TreeViewItemRow>
//       <TreeViewItem id="web" textValue="web">
//         <TreeViewItemRow>web</TreeViewItemRow>
//       </TreeViewItem>
//     </TreeViewItem>
//   </TreeView>
//
// Composition rules:
//   - TreeViewItem finds its row (TreeViewItemRow) and nested items
//     (TreeViewItem) by ELEMENT TYPE — keep them as DIRECT children (no
//     wrapper components between a TreeViewItem and its row/child items).
//   - A TreeViewItem that contains nested items renders a toggle row with a
//     chevron automatically; a childless row with `href` renders a link.
//
// Sidebar styling hooks (glass rows, tree lines, RTL mirroring) come from
// components/sidebar/tree-navigation.css via the tree-* classes used below.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { Link } from "wouter";

/* ── Tree-level state (expanded keys live here) ─────────────────── */
interface TreeViewState {
  isExpanded: (id: string) => boolean;
  expand: (id: string) => void;
  toggle: (id: string) => void;
}
const TreeViewStateCtx = createContext<TreeViewState | null>(null);

function useTreeViewState(): TreeViewState {
  const ctx = useContext(TreeViewStateCtx);
  if (!ctx) throw new Error("TreeView components must be used inside <TreeView>");
  return ctx;
}

/* ── Item-level context (row ← parent item wiring) ──────────────── */
interface TreeItemCtx {
  hasChildren: boolean;
  open: boolean;
  toggle: () => void;
}
const TreeItemCtx = createContext<TreeItemCtx | null>(null);

function useTreeItem(): TreeItemCtx | null {
  return useContext(TreeItemCtx);
}

/* ── Chevron (down when open, sideways when closed; RTL via CSS) ── */
function Chevron() {
  return (
    <svg
      className="tree-chevron"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/* ── TreeView root ──────────────────────────────────────────────── */
export function TreeView({
  "aria-label": ariaLabel,
  defaultExpandedKeys,
  className,
  children,
}: {
  "aria-label"?: string;
  defaultExpandedKeys?: string[];
  className?: string;
  children?: ReactNode;
}) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(defaultExpandedKeys ?? []),
  );
  const expand = useCallback((id: string) => {
    setExpanded((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  }, []);
  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const state = useMemo<TreeViewState>(
    () => ({ isExpanded: (id) => expanded.has(id), expand, toggle }),
    [expanded, expand, toggle],
  );
  return (
    <ul role="tree" aria-label={ariaLabel} className={className}>
      <TreeViewStateCtx.Provider value={state}>{children}</TreeViewStateCtx.Provider>
    </ul>
  );
}

/* ── TreeViewItem (one node: row + optional nested group) ───────── */
export function TreeViewItem({
  id,
  textValue,
  children,
  defaultExpanded,
  className = "tree-item",
  groupClassName = "tree-children",
}: {
  id: string;
  /** Accessible name; falls back to `id` when omitted. */
  textValue?: string;
  children?: ReactNode;
  /** Expand on mount / whenever it turns true (e.g. active subtree). */
  defaultExpanded?: boolean;
  className?: string;
  /** Class for the nested <ul>: "tree-children" draws rail + connectors,
      "tree-top" renders a plain top-level list. */
  groupClassName?: string;
}) {
  const state = useTreeViewState();
  const open = state.isExpanded(id);

  // Follow the caller's expansion hint (active subtree → open). Collapsing
  // is left to the user: a stale hint never re-opens a closed group.
  useEffect(() => {
    if (defaultExpanded) state.expand(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultExpanded, id]);

  const { row, items } = useMemo(() => splitChildren(children), [children]);
  const hasChildren = items.length > 0;
  const toggle = useCallback(() => state.toggle(id), [state, id]);
  const itemCtx = useMemo<TreeItemCtx>(
    () => ({ hasChildren, open, toggle }),
    [hasChildren, open, toggle],
  );

  return (
    <li
      role="treeitem"
      aria-expanded={hasChildren ? open : undefined}
      aria-label={textValue ?? id}
      className={className}
    >
      <TreeItemCtx.Provider value={itemCtx}>{row}</TreeItemCtx.Provider>
      {hasChildren && (
        // Animated collapse without layout jitter (grid-rows 0fr -> 1fr).
        <div className="tree-collapse" data-open={open}>
          <ul role="group" aria-label={textValue ?? id} className={groupClassName}>
            {items}
          </ul>
        </div>
      )}
    </li>
  );
}

// Splits a TreeViewItem's children into its row and nested item elements.
function splitChildren(children: ReactNode): {
  row: ReactNode;
  items: ReactNode[];
} {
  let row: ReactNode = null;
  const items: ReactNode[] = [];
  (Array.isArray(children) ? children : [children]).forEach((child) => {
    if (child === null || child === undefined || typeof child === "boolean") return;
    if (
      typeof child === "object" &&
      "type" in (child as { type?: unknown }) &&
      (child as { type?: unknown }).type === TreeViewItemRow &&
      row === null
    ) {
      row = child;
      return;
    }
    items.push(child as ReactNode);
  });
  return { row, items };
}

/* ── TreeViewItemRow (the interactive row of a TreeViewItem) ────── */
export function TreeViewItemRow({
  children,
  icon,
  href,
  active,
  onClick,
  variant,
}: {
  children?: ReactNode;
  /** Leading icon node (rendered inside the .tree-icon slot). */
  icon?: ReactNode;
  /** Leaf rows become wouter links when set. */
  href?: string;
  /** Leaf: gray-edge active state. Parent: quiet parent-active brightening. */
  active?: boolean;
  /** Overrides the default toggle action (parents) / link click (leaves). */
  onClick?: MouseEventHandler<HTMLElement>;
  /** "category" renders the uppercase glass category-header style. */
  variant?: "category";
}) {
  const item = useTreeItem();
  const hasChildren = item?.hasChildren ?? false;
  const open = item?.open ?? false;

  if (variant === "category") {
    return (
      <button
        type="button"
        className="tree-category-btn"
        aria-expanded={open}
        onClick={onClick ?? (hasChildren ? item?.toggle : undefined)}
      >
        {icon != null && (
          <span className="tree-category-icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="tree-category-title">{children}</span>
        <Chevron />
      </button>
    );
  }

  if (hasChildren) {
    return (
      <button
        type="button"
        className={`tree-row tree-parent${active ? " tree-parent-active" : ""}`}
        aria-expanded={open}
        onClick={onClick ?? item?.toggle}
      >
        {icon != null && <span className="tree-icon">{icon}</span>}
        <span className="tree-label">{children}</span>
        <Chevron />
      </button>
    );
  }
  if (href) {
    return (
      <Link
        href={href}
        className={`tree-row tree-leaf${active ? " tree-active" : ""}`}
        aria-current={active ? "page" : undefined}
        onClick={onClick}
      >
        {icon != null && <span className="tree-icon">{icon}</span>}
        <span className="tree-label">{children}</span>
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={`tree-row tree-leaf${active ? " tree-active" : ""}`}
      onClick={onClick}
    >
      {icon != null && <span className="tree-icon">{icon}</span>}
      <span className="tree-label">{children}</span>
    </button>
  );
}
