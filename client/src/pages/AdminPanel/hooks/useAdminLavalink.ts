import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./core";
import type { LavalinkNode } from "../types";

export function useAdminLavalinkHook() {
  const qc = useQueryClient();

  const useLavalinkNodes = () =>
    useQuery<LavalinkNode[]>({
      queryKey: ["/api/admin/lavalink"],
      queryFn: () => apiFetch("/api/admin/lavalink"),
    });

  const createLavalinkNode = useMutation({
    mutationFn: (node: Omit<LavalinkNode, "id">) =>
      apiFetch("/api/admin/lavalink", {
        method: "POST",
        body: JSON.stringify(node),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/lavalink"] });
    },
  });

  const deleteLavalinkNode = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/lavalink/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/lavalink"] });
    },
  });

  const pingLavalinkNode = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/lavalink/${id}/ping`, {
        method: "POST",
      }),
  });

  const reloadLavalink = useMutation({
    mutationFn: () =>
      apiFetch("/api/admin/lavalink/reload", {
        method: "POST",
      }),
  });

  return {
    useLavalinkNodes,
    createLavalinkNode,
    deleteLavalinkNode,
    pingLavalinkNode,
    reloadLavalink,
  };
}
