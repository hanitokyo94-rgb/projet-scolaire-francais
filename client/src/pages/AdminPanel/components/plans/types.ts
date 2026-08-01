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
