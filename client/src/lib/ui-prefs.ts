import { useSyncExternalStore } from "react";

/**
 * UI preferences — REAL applied appearance settings (not mockups):
 *
 *  - accentColor:       recolors the dashboard through the `--brand` CSS var
 *  - transparentSidebar: the sidebar background becomes translucent glass
 *  - sidebarFeature:     shows/hides the sidebar news widget
 *  - fontScale:          scales the whole UI via the root font-size
 *
 * Everything persists in localStorage, applies instantly (and on app boot),
 * and syncs across open tabs.
 */

export interface UiPrefs {
  accentColor: string | null;
  transparentSidebar: boolean;
  sidebarFeature: "news" | "hidden";
  fontScale: "default" | "medium" | "large";
}

const STORE_KEY = "ui-prefs";
const CHANGE_EVENT = "ui-prefs-changed";

const DEFAULTS: UiPrefs = {
  accentColor: null,
  transparentSidebar: false,
  sidebarFeature: "news",
  fontScale: "default",
};

function readStore(): UiPrefs {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw);
    return {
      accentColor:
        typeof parsed.accentColor === "string" && /^#[0-9A-Fa-f]{6}$/.test(parsed.accentColor)
          ? parsed.accentColor
          : null,
      transparentSidebar: parsed.transparentSidebar === true,
      sidebarFeature: parsed.sidebarFeature === "hidden" ? "hidden" : "news",
      fontScale: ["default", "medium", "large"].includes(parsed.fontScale)
        ? parsed.fontScale
        : "default",
    };
  } catch {
    return { ...DEFAULTS };
  }
}

let snapshot: UiPrefs = readStore();

function subscribe(cb: () => void) {
  const handler = () => {
    snapshot = readStore();
    applyUiPrefs(snapshot);
    cb();
  };
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function getSnapshot(): UiPrefs {
  return snapshot;
}

function getServerSnapshot(): UiPrefs {
  return DEFAULTS;
}

export function setUiPrefs(patch: Partial<UiPrefs>) {
  const next = { ...snapshot, ...patch };
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    /* localStorage unavailable */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** React hook — reactive view of the UI prefs. */
export function useUiPrefs(): UiPrefs {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/* ── hex → "H S% L%" (space separated, CSS var format used by --brand) ── */
export function hexToHslParts(hex: string): string {
  const m = /^#?([0-9A-Fa-f]{6})$/.exec(hex);
  if (!m) return "";
  const int = parseInt(m[1], 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 1000) / 10}% ${Math.round(l * 1000) / 10}%`;
}

/** Apply every pref to the live document (safe to call repeatedly). */
export function applyUiPrefs(prefs: UiPrefs = snapshot) {
  const root = document.documentElement;
  // Accent → --brand (the Tailwind `brand` color used across the dashboard)
  if (prefs.accentColor) {
    const parts = hexToHslParts(prefs.accentColor);
    if (parts) root.style.setProperty("--brand", parts);
  } else {
    root.style.removeProperty("--brand");
  }
  // Transparent sidebar
  root.classList.toggle("transparent-sidebar", prefs.transparentSidebar);
  // Font scale
  if (prefs.fontScale === "default") root.removeAttribute("data-font-scale");
  else root.setAttribute("data-font-scale", prefs.fontScale);
}

/** Called once at app boot so prefs apply on first paint. */
export function initUiPrefs() {
  applyUiPrefs(readStore());
}
