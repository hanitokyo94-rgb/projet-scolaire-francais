import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useParams } from "wouter";
import { useGuildPlan } from "./useGuildPlan";
import type { EventBannerBg, PageBadgeConfig, PageLockState } from "@/lib/premium-gates-types";

/**
 * Premium Gates — admin-controlled overrides delivered by the server,
 * already merged with any active unlock event (e.g. anniversary events).
 *
 *  - usePremiumGates(): the raw effective map (admin tab + power users)
 *  - useGate(pageId, featureId?, fallbackLocked?): final locked state —
 *    override wins over the page's built-in PRO logic
 *  - useFreeLimit(limitKey, builtin): admin-tunable free-tier limit
 *    (-1 → Infinity = free users get it unlimited)
 */

export type GateMode = "default" | "free" | "pro" | "max";

export interface EffectiveGates {
  pages: Record<string, GateMode>;
  features: Record<string, GateMode>;
  limits: Record<string, number>;
  activeEvent: { id: string; name: string; startAt: string; endAt: string; bannerBg?: EventBannerBg } | null;
  /** Per-page lock config — drives the sidebar lock badge (v2). */
  locks?: PageLockState[];
  /** Global default badge for MAX pages (v2). */
  defaultMaxBadge?: PageBadgeConfig;
}

const EMPTY: EffectiveGates = { pages: {}, features: {}, limits: {}, activeEvent: null, locks: [], defaultMaxBadge: { label: "MAX", color: "purple" } };

export function usePremiumGates() {
  const q = useQuery<EffectiveGates>({
    queryKey: ["premium-gates"],
    staleTime: 60_000,
    queryFn: async () => {
      try {
        return (await api.get("/premium-gates/effective")).data?.gates || EMPTY;
      } catch {
        return EMPTY;
      }
    },
  });
  return { gates: q.data || EMPTY, loading: q.isPending };
}

export function useGate(
  pageId: string,
  featureId?: string,
  fallbackLocked?: boolean,
): { locked: boolean; loading: boolean; mode: GateMode } {
  const params = useParams<{ guildId: string }>();
  void params; // route presence only — plan hook reads its own params
  const { gates, loading: gatesLoading } = usePremiumGates();
  const plan = useGuildPlan();

  const loading = gatesLoading || plan.loading;
  const mode: GateMode = (featureId ? gates.features[featureId] : undefined) ?? gates.pages[pageId] ?? "default";

  let locked: boolean;
  if (mode === "free") locked = false;
  else if (mode === "pro") locked = !plan.hasProAccess;
  else if (mode === "max") locked = !plan.isMax;
  else locked = fallbackLocked ?? false;

  return { locked: loading ? (fallbackLocked ? false : locked) : locked, loading, mode };
}

export function useFreeLimit(limitKey: string, builtin: number, pageId?: string): number {
  const { gates } = usePremiumGates();
  // An event/admin freeing the whole page also lifts its free-tier limits.
  const pageMode = (pageId ? gates.pages[pageId] : undefined) ?? "default";
  if (pageMode === "free") return Number.POSITIVE_INFINITY;
  const v = gates.limits[limitKey];
  if (typeof v !== "number") return builtin;
  return v === -1 ? Number.POSITIVE_INFINITY : v;
}
