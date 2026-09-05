import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  GuildBalance,
  Transaction,
  UsageEvent,
  Plan,
  TopupPackage,
  DiscountValidationResult,
  UsageAnalytics,
} from "./billing-types";

export function useBillingApi(guildId?: string) {
  const qc = useQueryClient();

  // Balance
  const useBalance = () =>
    useQuery<GuildBalance>({
      queryKey: ["/api/billing", guildId, "balance"],
      queryFn: () => api.get(`/billing/${guildId}/balance`).then((r) => r.data),
      enabled: !!guildId,
    });

  // Credit History
  const useCreditHistory = (limit?: number) =>
    useQuery<{ transactions: Transaction[] }>({
      queryKey: ["/api/billing", guildId, "credit-history", limit],
      queryFn: () =>
        api
          .get(`/billing/${guildId}/credit-history${limit ? `?limit=${limit}` : ""}`)
          .then((r) => r.data),
      enabled: !!guildId,
    });

  // Billing Activity (all financial events)
  const useActivity = (limit?: number) =>
    useQuery<{ activity: Transaction[] }>({
      queryKey: ["/api/billing", guildId, "activity", limit],
      queryFn: () =>
        api
          .get(`/billing/${guildId}/activity${limit ? `?limit=${limit}` : ""}`)
          .then((r) => r.data),
      enabled: !!guildId,
    });

  // Usage Logs (from usage_events)
  const useUsageLogs = (limit?: number) =>
    useQuery<{ events: UsageEvent[] }>({
      queryKey: ["/api/usage", guildId, "logs", limit],
      queryFn: () =>
        api
          .get(`/usage/${guildId}/logs${limit ? `?limit=${limit}` : ""}`)
          .then((r) => r.data),
      enabled: !!guildId,
    });

  // Usage Analytics
  const useAnalytics = () =>
    useQuery<UsageAnalytics>({
      queryKey: ["/api/usage", guildId, "analytics"],
      queryFn: () => api.get(`/usage/${guildId}/analytics`).then((r) => r.data),
      enabled: !!guildId,
    });

  // Plans (all available plans for Plan Comparison)
  const usePlans = () =>
    useQuery<Plan[]>({
      queryKey: ["/api/billing/plans"],
      queryFn: () => api.get("/billing/plans").then((r) => r.data.plans || []),
    });

  // Top-Up Packages
  const useTopupPackages = () =>
    useQuery<TopupPackage[]>({
      queryKey: ["/api/topup/packages"],
      queryFn: () => api.get("/topup/packages").then((r) => r.data.packages || []),
    });

  // PayPal Client ID for Top-Up
  const usePaypalConfig = () =>
    useQuery<{ clientId: string }>({
      queryKey: ["/api/topup/paypal/config"],
      queryFn: () => api.get("/topup/paypal/config").then((r) => r.data),
    });

  // Redeem Credit Code
  const redeemCreditCode = useMutation({
    mutationFn: (code: string) =>
      api.post(`/redeem-credit`, { guildId, code }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId, "balance"] });
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId, "credit-history"] });
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId, "activity"] });
    },
  });

  // Validate Discount Code (read-only, for Checkout preview)
  const validateDiscountCode = useMutation({
    mutationFn: ({
      code,
      scope,
      amount,
    }: {
      code: string;
      scope: "subscription" | "topup";
      amount: number;
    }) =>
      api
        .post("/discount/validate", { code, scope, amount, guildId })
        .then((r) => r.data as DiscountValidationResult),
  });

  // Capture Top-Up Order (PayPal)
  const captureTopup = useMutation({
    mutationFn: ({ orderId, packageId, discountCode }: { orderId: string; packageId: string; discountCode?: string }) =>
      api.post(`/topup/${guildId}/capture`, { orderId, packageId, discountCode }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId, "balance"] });
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId, "credit-history"] });
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId, "activity"] });
    },
  });

  // Data Transfer (move all server data to another guild)
  const useTransferStatus = () =>
    useQuery({
      queryKey: ["/api/billing", guildId, "transfer-status"],
      queryFn: () =>
        api.get(`/billing/${guildId}/transfer-status`).then((r) => r.data),
      enabled: Boolean(guildId),
    });

  const transferData = useMutation({
    mutationFn: (toGuildId: string) =>
      api.post(`/billing/${guildId}/transfer`, { toGuildId }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId] });
      qc.invalidateQueries({ queryKey: ["/api/billing", guildId, "transfer-status"] });
    },
  });

  // Delete All Data (permanent, requires confirmation)
  const deleteData = useMutation({
    mutationFn: () => api.delete(`/billing/${guildId}/delete`).then((r) => r.data),
  });

  return {
    // Queries
    useBalance,
    useCreditHistory,
    useActivity,
    useUsageLogs,
    useAnalytics,
    usePlans,
    useTopupPackages,
    usePaypalConfig,
    useTransferStatus,

    // Mutations
    redeemCreditCode,
    validateDiscountCode,
    captureTopup,
    transferData,
    deleteData,
  };
}
