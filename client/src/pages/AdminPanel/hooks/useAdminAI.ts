import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./core";
import type { AIModel, AIProvider } from "../types";

export function useAdminAIHook() {
  const qc = useQueryClient();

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

  return {
    useAIModels,
    useAIProviders,
    createModel,
    updateModel,
    deleteModel,
    setModelPrimary,
    toggleModel,
    testModel,
    createProvider,
    updateProvider,
    deleteProvider,
    addProviderKey,
    deleteProviderKey,
    testProvider,
  };
}
