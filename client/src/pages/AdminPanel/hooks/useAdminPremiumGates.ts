import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, authHeaders } from "./core";
import { useState } from "react";
import type { PremiumGatesConfig } from "@/lib/premium-gates-types";

/**
 * Admin Premium Gates — read + save the raw gating config
 * (pages / features / limits / unlock events).
 */
export function useAdminPremiumGatesHook() {
  const qc = useQueryClient();
  const [gatesSaving, setGatesSaving] = useState(false);

  const usePremiumGatesConfig = () =>
    useQuery({
      queryKey: ["admin-premium-gates"],
      staleTime: 30_000,
      queryFn: async (): Promise<PremiumGatesConfig> => {
        const r = await apiFetch("/api/admin/premium-gates");
        if (!r.ok) throw new Error("gates_fetch_failed");
        return (await r.json())?.config;
      },
    });

  const updatePremiumGatesConfig = useMutation({
    mutationFn: async (config: PremiumGatesConfig) => {
      setGatesSaving(true);
      try {
        const r = await apiFetch("/api/admin/premium-gates", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({ config }),
        });
        if (!r.ok) throw new Error("gates_save_failed");
        return (await r.json())?.config;
      } finally {
        setGatesSaving(false);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-premium-gates"] });
      qc.invalidateQueries({ queryKey: ["premium-gates"] });
    },
  });

  return { usePremiumGatesConfig, updatePremiumGatesConfig, gatesSaving };
}
