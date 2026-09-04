import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./core";

export function useAdminBillingHook() {
  const qc = useQueryClient();

  const usePlans = () =>
    useQuery({
      queryKey: ["/api/admin/plans"],
      queryFn: () => apiFetch("/api/admin/plans"),
    });

  const useOpCosts = () =>
    useQuery({
      queryKey: ["/api/admin/op-costs"],
      queryFn: () => apiFetch("/api/admin/op-costs"),
    });

  const useModelTiers = () =>
    useQuery({
      queryKey: ["/api/admin/model-tiers"],
      queryFn: () => apiFetch("/api/admin/model-tiers"),
    });

  const useTopupPackages = () =>
    useQuery({
      queryKey: ["/api/admin/topup-packages"],
      queryFn: () => apiFetch("/api/admin/topup-packages"),
    });

  const upsertTopupPackage = useMutation({
    mutationFn: (pkg: any) =>
      apiFetch("/api/admin/topup-packages", {
        method: "POST",
        body: JSON.stringify(pkg),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/topup-packages"] });
    },
  });

  const deleteTopupPackage = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/topup-packages/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/topup-packages"] });
    },
  });

  const useDiscountCodes = () =>
    useQuery({
      queryKey: ["/api/admin/discount-codes"],
      queryFn: () => apiFetch("/api/admin/discount-codes"),
    });

  const useDiscountRedemptions = (code: string) =>
    useQuery({
      queryKey: ["/api/admin/discount-codes", code, "redemptions"],
      queryFn: () => apiFetch(`/api/admin/discount-codes/${code}/redemptions`),
      enabled: !!code,
    });

  const upsertDiscountCode = useMutation({
    mutationFn: (code: any) =>
      apiFetch("/api/admin/discount-codes", {
        method: "POST",
        body: JSON.stringify(code),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/discount-codes"] });
    },
  });

  const deleteDiscountCode = useMutation({
    mutationFn: (code: string) =>
      apiFetch(`/api/admin/discount-codes/${code}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/discount-codes"] });
    },
  });

  const useBillingConfig = () =>
    useQuery({
      queryKey: ["/api/admin/billing-config"],
      queryFn: () => apiFetch("/api/admin/billing-config"),
    });

  const updatePlan = useMutation({
    mutationFn: ({ code, updates }: { code: string; updates: any }) =>
      apiFetch(`/api/admin/plans/${code}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/plans"] });
    },
  });

  const updateOpCost = useMutation({
    mutationFn: ({ key, updates }: { key: string; updates: any }) =>
      apiFetch(`/api/admin/op-costs/${key}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/op-costs"] });
    },
  });

  const updateModelTier = useMutation({
    mutationFn: ({ tier, updates }: { tier: string; updates: any }) =>
      apiFetch(`/api/admin/model-tiers/${tier}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/model-tiers"] });
    },
  });

  const updateBillingConfig = useMutation({
    mutationFn: (config: Record<string, string>) =>
      apiFetch("/api/admin/billing-config", {
        method: "PUT",
        body: JSON.stringify({ config }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/billing-config"] });
    },
  });

  return {
    usePlans,
    useOpCosts,
    useModelTiers,
    useTopupPackages,
    upsertTopupPackage,
    deleteTopupPackage,
    useDiscountCodes,
    useDiscountRedemptions,
    upsertDiscountCode,
    deleteDiscountCode,
    useBillingConfig,
    updatePlan,
    updateOpCost,
    updateModelTier,
    updateBillingConfig,
  };
}
