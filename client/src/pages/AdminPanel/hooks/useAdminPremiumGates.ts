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
        // apiFetch already unwraps JSON and throws on non-2xx.
        const r = await apiFetch("/api/admin/premium-gates");
        return r?.config;
      },
    });

  const updatePremiumGatesConfig = useMutation({
    mutationFn: async (config: PremiumGatesConfig) => {
      setGatesSaving(true);
      try {
        // apiFetch already unwraps JSON and throws on non-2xx
        // (with the server's error string, e.g. gates_save_failed).
        const r = await apiFetch("/api/admin/premium-gates", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({ config }),
        });
        return r?.config;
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
