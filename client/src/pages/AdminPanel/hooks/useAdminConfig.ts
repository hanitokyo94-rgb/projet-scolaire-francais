import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./core";
import type { AdminLog } from "../types";

export function useAdminConfigHook() {
  const qc = useQueryClient();

  const useAdminProfile = () =>
    useQuery({
      queryKey: ["/api/admin/me"],
      queryFn: () => apiFetch("/api/admin/me"),
      retry: false,
    });

  const useLogs = (limit = 100) =>
    useQuery<AdminLog[]>({
      queryKey: ["/api/admin/logs", limit],
      queryFn: () => apiFetch(`/api/admin/logs?limit=${limit}`),
      refetchInterval: 15000,
    });

  const useBotConfig = () =>
    useQuery<Record<string, string>>({
      queryKey: ["/api/admin/bot-config"],
      queryFn: () => apiFetch("/api/admin/bot-config"),
    });

  const restartBot = useMutation({
    mutationFn: () =>
      apiFetch("/api/admin/bot/restart", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/logs"] });
    },
  });

  const updateBotConfig = useMutation({
    mutationFn: (settings: Record<string, string>) =>
      apiFetch("/api/admin/bot-config", {
        method: "PUT",
        body: JSON.stringify(settings),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/bot-config"] });
    },
  });

  return {
    useAdminProfile,
    useLogs,
    useBotConfig,
    restartBot,
    updateBotConfig,
  };
}
