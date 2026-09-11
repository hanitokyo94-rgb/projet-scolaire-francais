// section-icon.tsx — resolves the sidebar glass icon for a dashboard path.
// Used by the iOS toast and the floating SaveBar so both surface the icon of
// the section the user is saving FROM, exactly like the sidebar shows it.
// Mirrors the icon mapping in sidebar/navData.tsx (keep in sync).
import type { NavIcon } from "@/components/sidebar/navData";
import {
  IconYouTube,
  IconTikTok,
  IconTwitch,
  IconKick,
} from "@/components/sidebar/navData";
import { nuc } from "@/components/sidebar/nucleoIcons";

// One glyph per dashboard section slug (path after /dashboard/:guildId/).
const SECTION_ICONS: Record<string, NavIcon> = {
  overview: nuc("grid-2"),
  "server-setup": nuc("nut"),
  botprofile: nuc("user"),
  characterai: nuc("magic-wand-sparkle"),
  usage: nuc("gauge"),
  settings: nuc("gear"),
  suggestion: nuc("thumbs-up"),
  colors: nuc("color-palette"),
  streak: nuc("flame"),
  commands: nuc("button"),
  "server-logs": nuc("files"),
  protection: nuc("crosshairs"),
  rollback: nuc("tree"),
  permissions: nuc("tasks"),
  levels: nuc("star"),
  autorole: nuc("users"),
  "auto-systems": nuc("toggle"),
  "customize-msg": nuc("pen"),
  tempvoice: nuc("headphones"),
  scheduler: nuc("calendar"),
  "custom-actions": nuc("button"),
  youtube: IconYouTube,
  tiktok: IconTikTok,
  twitch: IconTwitch,
  kick: IconKick,
};

// Multi-tab sections: each ?tab= carries its own child glyph.
const TAB_ICONS: Record<string, Record<string, NavIcon>> = {
  welcome: {
    default: nuc("handwave"),
    image: nuc("image"),
    goodbye: nuc("circle-arrow-right"),
    greet: nuc("msgs"),
    boost: nuc("rocket"),
  },
  tickets: {
    overview: nuc("square-chart-line"),
    default: nuc("ticket"),
  },
  suggestion: {
    overview: nuc("square-chart-line"),
    settings: nuc("gear"),
    default: nuc("thumbs-up"),
  },
  applications: {
    default: nuc("rect-layout-grid"),
    submissions: nuc("inbox"),
    analytics: nuc("square-chart-line"),
  },
};

// Personal-area + admin fallbacks.
const PERSONAL_ICONS: Record<string, NavIcon> = {
  "/dashboard": nuc("house"),
  "/dashboard/membership": nuc("credit-cards"),
  "/membership": nuc("credit-cards"),
};

/**
 * Resolve the section glass icon for a location.
 * @returns the NavIcon, or null when the path has no sidebar counterpart.
 */
export function resolveSectionIcon(
  pathname: string,
  search = "",
): NavIcon | null {
  const tab = new URLSearchParams(search.replace(/^\?/, "")).get("tab");

  const dashboardSection = pathname.match(/^\/dashboard\/[^/]+\/([^/]+)/);
  if (dashboardSection) {
    const slug = dashboardSection[1];
    const tabMap = TAB_ICONS[slug];
    if (tabMap) return tabMap[tab ?? "default"] ?? tabMap.default ?? null;
    return SECTION_ICONS[slug] ?? null;
  }

  const personal = PERSONAL_ICONS[pathname.replace(/\/$/, "")];
  if (personal) return personal;

  if (pathname.startsWith("/admin")) return nuc("gauge");

  return null;
}
