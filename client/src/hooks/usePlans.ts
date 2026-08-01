import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface Plan {
  code: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  creditGrant: number;
  sortOrder: number;
  active: boolean;
  features: {
    creditRenewal?: string;
    limits?: Record<string, number>;
    features?: Record<string, boolean>;
    allowedModelTiers?: string[];
  };
}

export function usePlans() {
  return useQuery<{ plans: Plan[] }>({
    queryKey: ["/api/billing/plans"],
    queryFn: async () => {
      const res = await api.get("/billing/plans");
      return res.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
