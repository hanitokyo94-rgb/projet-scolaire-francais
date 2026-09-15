import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { api } from "@/lib/api";

export type GuildPlanCode = "free" | "pro" | "max";

export interface GuildPlanState {
  /** Normalized plan code: "free" | "pro" (monthly) | "max" (max_monthly). */
  plan: GuildPlanCode;
  /** Active PRO (monthly) subscription. */
  isPro: boolean;
  /** Active MAX (max_monthly) subscription. */
  isMax: boolean;
  /** PRO or MAX — unlocks every "golden drox" gated feature. */
  hasProAccess: boolean;
  /** True until the subscription query resolves for the first time (UI must NOT lock while loading to avoid flash). */
  loading: boolean;
}

/**
 * Single source of truth for a guild's plan on the dashboard.
 *
 * Falls back to the `:guildId` route param when no explicit id is passed, so
 * deeply-nested components (tab editors, modals) can call `useGuildPlan()`
 * without prop-drilling the guild id.
 *
 * Uses the same react-query cache key as the tickets page
 * (`tickets-subscription`) so both share one network request.
 */
export function useGuildPlan(guildId?: string): GuildPlanState {
  const params = useParams<{ guildId: string }>();
  const gid = guildId || params.guildId;

  const subQuery = useQuery<any>({
    queryKey: ["tickets-subscription", gid],
    enabled: Boolean(gid),
    staleTime: 60_000,
    queryFn: async () => {
      try {
        return (await api.get(`/subscriptions/${gid}`)).data?.subscription || null;
      } catch {
        return null;
      }
    },
  });

  const sub = subQuery.data;
  const active = sub?.status === "active";
  // Plan aliases: the seeds/FK also accept legacy "max"/"pro" and the billing
  // surfaces use max_monthly/monthly — treat yearly variants of each tier as
  // the same tier so a Max-yearly guild is never wrongly gated.
  const rawPlan = String(sub?.plan ?? "");
  const isMax = active && ["max_monthly", "max_yearly", "max"].includes(rawPlan);
  const isPro = active && ["monthly", "yearly", "pro"].includes(rawPlan);

  return {
    plan: isMax ? "max" : isPro ? "pro" : "free",
    isPro,
    isMax,
    hasProAccess: isPro || isMax,
    loading: subQuery.isPending,
  };
}
