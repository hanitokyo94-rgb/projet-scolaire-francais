import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./core";
import type { RichGuild } from "../types";

export function useAdminGuildsHook() {
  const qc = useQueryClient();

  const useGuilds = () =>
    useQuery<RichGuild[]>({
      queryKey: ["/api/admin/guilds"],
      queryFn: () => apiFetch("/api/admin/guilds"),
    });

  const updateGuildConfig = useMutation({
    mutationFn: ({
      guildId,
      botEnabled,
      adminNote,
    }: {
      guildId: string;
      botEnabled?: boolean;
      adminNote?: string;
    }) =>
      apiFetch(`/api/admin/guilds/${guildId}/config`, {
        method: "PUT",
        body: JSON.stringify({ botEnabled, adminNote }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/guilds"] });
      qc.invalidateQueries({ queryKey: ["/api/admin/logs"] });
    },
  });

  const updateGuildPlan = useMutation({
    mutationFn: ({ guildId, plan, durationDays }: { guildId: string; plan: string; durationDays?: number }) =>
      apiFetch(`/api/admin/guilds/${guildId}/plan`, {
        method: "POST",
        body: JSON.stringify({ plan, durationDays }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/guilds"] });
      qc.invalidateQueries({ queryKey: ["/api/admin/logs"] });
    },
  });

  const useCodes = () =>
    useQuery<any[]>({
      queryKey: ["/api/admin/codes"],
      queryFn: () => apiFetch("/api/admin/codes"),
    });

  const createCode = useMutation({
    mutationFn: ({ plan, durationDays, price }: { plan: string; durationDays: number; price?: string }) =>
      apiFetch("/api/admin/codes", {
        method: "POST",
        body: JSON.stringify({ plan, durationDays, price }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/codes"] });
      qc.invalidateQueries({ queryKey: ["/api/admin/logs"] });
    },
  });

  return {
    useGuilds,
    updateGuildConfig,
    updateGuildPlan,
    useCodes,
    createCode,
  };
}
