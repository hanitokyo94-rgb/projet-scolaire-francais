import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { NavEntry } from "./types";
import { useSidebarTheme } from "./theme";

export function tabOf(qs: string): string | null {
  return qs ? new URLSearchParams(qs.replace(/^\?/, "")).get("tab") : null;
}
export function isLeafActive(url: string, location: string): boolean {
  return location === url || (url !== "/" && location.startsWith(url));
}
export function isSectionActive(
  url: string,
  location: string,
  search: string,
): boolean {
  const [path, urlQs] = url.split("?");
  if (location !== path) return false;
  const urlTab = urlQs ? new URLSearchParams(urlQs).get("tab") : null;
  return tabOf(search) === urlTab;
}

// CSS-var-based brand color — avoids any hardcoded hex
const BRAND = "hsl(var(--foreground))";

export function NavItem({
  icon,
  label,
  href,
  active,
  disabled,
  theme,
}: {
  icon: ((p: { active?: boolean }) => React.ReactNode) | React.ReactNode;
  label: string;
  href: string;
  active: boolean;
  disabled?: boolean;
  theme: ReturnType<typeof useSidebarTheme>;
}) {
  const renderedIcon =
    typeof icon === "function"
      ? (icon as (p: { active?: boolean }) => React.ReactNode)({ active })
      : icon;

  const content = (
    <>
      {active && (
        <span
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[22px] rounded-r-full"
          style={{ background: BRAND }}
        />
      )}
      <span
        className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg transition-all duration-200"
        style={{
          color: active ? BRAND : disabled ? theme.disabledText : theme.muted,
        }}
      >
        {renderedIcon}
      </span>
      <span
        className="text-[13px] font-semibold tracking-[-0.01em] truncate flex-1"
        style={{
          color: active ? BRAND : disabled ? theme.disabledText : theme.text,
        }}
      >
        {label}
      </span>
    </>
  );

  const sharedStyle = {
    background: "transparent",
    color: active ? BRAND : disabled ? theme.disabledText : theme.text,
    pointerEvents: (disabled
      ? "none"
      : "auto") as React.CSSProperties["pointerEvents"],
    opacity: disabled ? 0.4 : 1,
  };

  const sharedEvents = {
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      if (!active && !disabled)
        (e.currentTarget as HTMLElement).style.background = theme.hoverBg;
    },
    onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
      if (!active)
        (e.currentTarget as HTMLElement).style.background = "transparent";
    },
  };

  if (disabled) {
    return (
      <span
        className="flex items-center gap-3 px-3 py-[9px] rounded-xl transition-all duration-200 relative group cursor-not-allowed"
        style={sharedStyle}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-3 py-[9px] rounded-xl transition-all duration-200 relative group"
      style={sharedStyle}
      {...sharedEvents}
    >
      {content}
    </Link>
  );
}

export function NavGroup({
  entry,
  location,
  search,
  theme,
}: {
  entry: NavEntry;
  location: string;
  search: string;
  theme: ReturnType<typeof useSidebarTheme>;
}) {
  const children = entry.children ?? [];
  const anyChildActive = children.some((c) =>
    isSectionActive(c.url, location, search),
  );
  const [open, setOpen] = useState(anyChildActive);

  // Keep the group open whenever navigation lands on one of its sections.
  useEffect(() => {
    if (anyChildActive) setOpen(true);
  }, [anyChildActive]);

  const Icon = entry.icon as (p: { active?: boolean }) => React.ReactNode;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          className="w-full flex items-center gap-3 px-3 py-[9px] rounded-[10px] transition-all duration-200 relative group"
          style={{
            background: "transparent",
            color: anyChildActive ? BRAND : theme.text,
          }}
          onMouseEnter={(e) => {
            if (!anyChildActive)
              (e.currentTarget as HTMLElement).style.background = theme.hoverBg;
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "transparent";
          }}
        >
          <span
            className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg"
            style={{ color: anyChildActive ? BRAND : theme.muted }}
          >
            {Icon({ active: anyChildActive })}
          </span>
          <span
            className="text-[13px] font-semibold tracking-[-0.01em] truncate flex-1 text-left"
            style={{ color: anyChildActive ? BRAND : theme.text }}
          >
            {entry.title}
          </span>
          <ChevronDown
            className="w-3.5 h-3.5 flex-shrink-0 transition-transform duration-300"
            style={{
              transform: open ? "rotate(0deg)" : "rotate(-90deg)",
              color: theme.muted,
            }}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden">
        <div className="ps-4 pt-0.5 space-y-0.5">
          {children.map((child) => (
            <NavItem
              key={child.title}
              icon={child.icon}
              label={child.title}
              href={child.url}
              active={isSectionActive(child.url, location, search)}
              disabled={child.disabled}
              theme={theme}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function AccordionCategory({
  category,
  items,
  location,
  search,
  theme,
  defaultOpen = true,
}: {
  category: string;
  items: NavEntry[];
  location: string;
  search: string;
  theme: ReturnType<typeof useSidebarTheme>;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(
    defaultOpen ? undefined : 0,
  );

  useEffect(() => {
    if (!contentRef.current) return;
    if (open) {
      const h = contentRef.current.scrollHeight;
      setHeight(h);
      const t = setTimeout(() => setHeight(undefined), 300);
      return () => clearTimeout(t);
    } else {
      setHeight(contentRef.current.scrollHeight);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setHeight(0));
      });
    }
  }, [open]);

  return (
    <div className="mb-1">
      {/* Category header */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 px-3 py-1.5 rounded-[10px] transition-all duration-150 group"
        style={{ color: theme.muted }}
        onMouseEnter={(e) => (e.currentTarget.style.color = theme.text)}
        onMouseLeave={(e) => (e.currentTarget.style.color = theme.muted)}
      >
        <span className="text-[10px] font-bold uppercase tracking-[0.1em] flex-1 text-left">
          {category}
        </span>
        <ChevronDown
          className="w-3.5 h-3.5 flex-shrink-0 transition-transform duration-300"
          style={{ transform: open ? "rotate(0deg)" : "rotate(-90deg)" }}
        />
      </button>

      {/* Animated items */}
      <div
        ref={contentRef}
        className="overflow-hidden transition-all duration-300 ease-in-out"
        style={{
          maxHeight: height === undefined ? "none" : `${height}px`,
          opacity: height === 0 ? 0 : 1,
        }}
      >
        <div className="space-y-0.5 pt-0.5">
          {items.map((item) =>
            item.children && item.children.length > 0 ? (
              <NavGroup
                key={item.title}
                entry={item}
                location={location}
                search={search}
                theme={theme}
              />
            ) : (
              <NavItem
                key={item.title}
                icon={item.icon}
                label={item.title}
                href={item.url}
                active={isLeafActive(item.url, location)}
                disabled={item.disabled}
                theme={theme}
              />
            ),
          )}
        </div>
      </div>
    </div>
  );
}
