import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/**
 * Admin-only "preview the gates as Free/Pro/Max" override.
 *
 * Global admins can flip this in the Premium Gates admin tab to SEE the
 * sidebar badges / blocked pages exactly like a non-paying user would —
 * without touching their own subscription. Stored locally, synced across
 * tabs, and completely ignored for non-admin users.
 */

export type GatePreviewTier = "free" | "pro" | "max";

const STORE_KEY = "dorx:gate-preview";
const CHANGE_EVENT = "dorx:gate-preview-changed";

function readStore(): GatePreviewTier | null {
  try {
    const v = localStorage.getItem(STORE_KEY);
    return v === "free" || v === "pro" || v === "max" ? v : null;
  } catch {
    return null;
  }
}

let snapshot: GatePreviewTier | null = readStore();

function subscribe(cb: () => void) {
  const handler = () => {
    snapshot = readStore();
    cb();
  };
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function getSnapshot(): GatePreviewTier | null {
  return snapshot;
}

function getServerSnapshot(): GatePreviewTier | null {
  return null;
}

/** Set/clear the preview tier (no-op effect for non-admins — callers gate this). */
export function setGatePreview(tier: GatePreviewTier | null) {
  try {
    if (tier) localStorage.setItem(STORE_KEY, tier);
    else localStorage.removeItem(STORE_KEY);
  } catch {
    /* localStorage unavailable */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useGatePreview(): { tier: GatePreviewTier | null; isAdmin: boolean } {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Cheap cached check — only global admins may preview the gates.
  const me = useQuery<any>({
    queryKey: ["me-for-gate-preview"],
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    retry: 1,
    queryFn: async () => {
      try {
        return (await api.get("/me")).data ?? null;
      } catch {
        return null;
      }
    },
  });

  const isAdmin = me.data?.isGlobalAdmin === true;
  return { tier: isAdmin ? stored : null, isAdmin };
}
