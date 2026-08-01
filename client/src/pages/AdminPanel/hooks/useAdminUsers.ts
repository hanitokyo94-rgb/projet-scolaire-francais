import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./core";
import type { BotUser, UserBan } from "../types";

export function useAdminUsersHook() {
  const qc = useQueryClient();

  const useAdminUsers = () =>
    useQuery<BotUser[]>({
      queryKey: ["/api/admin/users"],
      queryFn: () => apiFetch("/api/admin/users"),
    });

  const useBans = () =>
    useQuery<UserBan[]>({
      queryKey: ["/api/admin/bans"],
      queryFn: () => apiFetch("/api/admin/bans"),
    });

  const banUser = useMutation({
    mutationFn: (body: { discordId: string; reason?: string; expiresAt?: string }) =>
      apiFetch("/api/admin/bans", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/bans"] });
      qc.invalidateQueries({ queryKey: ["/api/admin/logs"] });
    },
  });

  const unbanUser = useMutation({
    mutationFn: (discordId: string) =>
      apiFetch(`/api/admin/bans/${discordId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/bans"] });
      qc.invalidateQueries({ queryKey: ["/api/admin/logs"] });
    },
  });

  return {
    useAdminUsers,
    useBans,
    banUser,
    unbanUser,
  };
}
