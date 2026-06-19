import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getSession } from "@/lib/auth";
import type {
  AIModel,
  AIProvider,
  LavalinkNode,
  AdminLog,
  UserBan,
  GuildConfig,
  RichGuild,
  BotUser,
} from "../types";

export function authHeaders() {
  const s = getSession();
  return {
    Authorization: `Bearer ${s?.token ?? ""}`,
    "Content-Type": "application/json",
  };
}

export async function apiFetch(path: string, opts: RequestInit = {}) {
  const res = await fetch(path, {
    headers: { ...authHeaders(), ...opts.headers },
    ...opts,
  });
  if (!res.ok) {
    let errorText = "API request failed";
    try {
      const errJson = await res.json();
      errorText = errJson.error || errJson.message || errorText;
    } catch {
      try {
        errorText = await res.text();
      } catch {}
    }
    throw new Error(errorText);
  }
  return res.json();
}

export function useAdminApi() {
  const qc = useQueryClient();

  // Queries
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

  const useBans = () =>
    useQuery<UserBan[]>({
      queryKey: ["/api/admin/bans"],
      queryFn: () => apiFetch("/api/admin/bans"),
    });

  const useGuilds = () =>
    useQuery<RichGuild[]>({
      queryKey: ["/api/admin/guilds"],
      queryFn: () => apiFetch("/api/admin/guilds"),
    });

  const useAdminUsers = () =>
    useQuery<BotUser[]>({
      queryKey: ["/api/admin/users"],
      queryFn: () => apiFetch("/api/admin/users"),
    });

  const useAIModels = () =>
    useQuery<AIModel[]>({
      queryKey: ["/api/admin/ai-models"],
      queryFn: () => apiFetch("/api/admin/ai-models"),
    });

  const useAIProviders = () =>
    useQuery<AIProvider[]>({
      queryKey: ["/api/admin/ai-providers"],
      queryFn: () => apiFetch("/api/admin/ai-providers"),
    });

  const useLavalinkNodes = () =>
    useQuery<LavalinkNode[]>({
      queryKey: ["/api/admin/lavalink"],
      queryFn: () => apiFetch("/api/admin/lavalink"),
    });

  const useBotConfig = () =>
    useQuery<Record<string, string>>({
      queryKey: ["/api/admin/bot-config"],
      queryFn: () => apiFetch("/api/admin/bot-config"),
    });

  // Mutations
  const banUser = useMutation({
    mutationFn: (body: { discordId: string; reason?: string }) =>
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

  const restartBot = useMutation({
    mutationFn: () =>
      apiFetch("/api/admin/bot/restart", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/logs"] });
    },
  });

  // AI Model Mutations
  const createModel = useMutation({
    mutationFn: (model: Partial<AIModel>) =>
      apiFetch("/api/admin/ai-models", {
        method: "POST",
        body: JSON.stringify(model),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-models"] });
    },
  });

  const updateModel = useMutation({
    mutationFn: ({ id, ...data }: Partial<AIModel> & { id: string }) =>
      apiFetch(`/api/admin/ai-models/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-models"] });
    },
  });

  const deleteModel = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/ai-models/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-models"] });
    },
  });

  const setModelPrimary = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/ai-models/${id}/set-primary`, {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-models"] });
    },
  });

  const toggleModel = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/ai-models/${id}/toggle`, {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-models"] });
    },
  });

  const testModel = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/ai-models/${id}/test`, {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-models"] });
    },
  });

  // Provider Mutations
  const createProvider = useMutation({
    mutationFn: (provider: { name: string; baseUrl: string; isActive?: boolean }) =>
      apiFetch("/api/admin/ai-providers", {
        method: "POST",
        body: JSON.stringify(provider),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-providers"] });
    },
  });

  const updateProvider = useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; baseUrl?: string; isActive?: boolean }) =>
      apiFetch(`/api/admin/ai-providers/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-providers"] });
    },
  });

  const deleteProvider = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/ai-providers/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-providers"] });
    },
  });

  const addProviderKey = useMutation({
    mutationFn: ({ id, label, key }: { id: string; label: string; key: string }) =>
      apiFetch(`/api/admin/ai-providers/${id}/keys`, {
        method: "POST",
        body: JSON.stringify({ label, key }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-providers"] });
    },
  });

  const deleteProviderKey = useMutation({
    mutationFn: ({ id, label }: { id: string; label: string }) =>
      apiFetch(`/api/admin/ai-providers/${id}/keys/${label}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/ai-providers"] });
    },
  });

  const testProvider = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/ai-providers/${id}/test`, {
        method: "POST",
      }),
  });

  // Lavalink Mutations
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

  // Bot Config Mutations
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
    // Queries
    useAdminProfile,
    useLogs,
    useBans,
    useGuilds,
    useAdminUsers,
    useAIModels,
    useAIProviders,
    useLavalinkNodes,
    useBotConfig,
    useCodes,

    // Mutations
    banUser,
    unbanUser,
    updateGuildConfig,
    updateGuildPlan,
    restartBot,
    createCode,

    // AI Models
    createModel,
    updateModel,
    deleteModel,
    setModelPrimary,
    toggleModel,
    testModel,

    // AI Providers
    createProvider,
    updateProvider,
    deleteProvider,
    addProviderKey,
    deleteProviderKey,
    testProvider,

    // Lavalink
    createLavalinkNode,
    deleteLavalinkNode,
    pingLavalinkNode,
    reloadLavalink,

    // Bot Config
    updateBotConfig,
  };
}
