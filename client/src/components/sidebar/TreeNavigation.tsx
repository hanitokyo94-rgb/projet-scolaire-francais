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
import { useMemo } from "react";
import { TreeView, TreeViewItem, TreeViewItemRow } from "@/components/ui/tree-view";
import { isLeafActive, isSectionActive, type NavEntry, type NavIcon } from "./navData";
import "./tree-navigation.css";

export interface TreeNavCategory {
  category: string;
  icon?: NavIcon;
  items: NavEntry[];
  /** Categories start expanded unless they opt out (closed until opened). */
  defaultOpen?: boolean;
}

interface TreeNavigationProps {
  categories: TreeNavCategory[];
  location: string;
  search: string;
  onClose?: () => void;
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

interface RenderCtx {
  location: string;
  search: string;
  onClose?: () => void;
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
  const renderedIcon =
    typeof entry.icon === "function" ? entry.icon({ active: childActive }) : entry.icon;
  const id = `item:${entry.title}:${entry.url}`;

  if (!hasChildren) {
    return (
      <TreeViewItem key={id} id={id} textValue={entry.title}>
        <TreeViewItemRow
          icon={renderedIcon}
          href={entry.url}
          active={leafActive}
          onClick={ctx.onClose}
        >
          {entry.title}
        </TreeViewItemRow>
      </TreeViewItem>
    );
  }
  return (
    <TreeViewItem key={id} id={id} textValue={entry.title} defaultExpanded={childActive}>
      <TreeViewItemRow icon={renderedIcon} active={childActive}>
        {entry.title}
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
}: TreeNavigationProps) {
  const ctx = useMemo<RenderCtx>(
    () => ({ location, search, onClose }),
    [location, search, onClose],
  );

  return (
    <div className="tree-nav">
      <TreeView className="tree-top" aria-label="Drox dashboard navigation">
        {categories.map((cat) => {
          const catActive = subtreeActive(cat.items, location, search);
          const renderedCatIcon =
            typeof cat.icon === "function" ? cat.icon({ active: catActive }) : cat.icon;
          const catId = `cat:${cat.category}`;
          return (
            <TreeViewItem
              key={cat.category}
              id={catId}
              textValue={cat.category}
              className="tree-category"
              groupClassName="tree-children"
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
