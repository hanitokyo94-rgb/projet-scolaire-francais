export interface GuildBalance {
  guildId: string;
  balance: number;
  currency: string;
  version: number;
  updatedAt?: string;
}

export interface Transaction {
  id: string;
  userId?: string;
  guildId: string;
  type: "credit" | "debit" | "refund" | "redeem" | "subscription" | "topup";
  amount: string;
  balanceAfter: string;
  description?: string;
  reference?: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface UsageEvent {
  id: string;
  guildId: string;
  userId?: string;
  type: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  costMicroCredits?: number;
  balanceBefore?: number;
  balanceAfter?: number;
  durationMs?: number;
  success: boolean;
  timestamp: string;
}

export interface Plan {
  code: string;
  name: string;
  displayName: string;
  priceUsd: number;
  creditGrant: number;
  creditRenewal: string;
  features: PlanFeatures;
  limits: PlanLimits;
  allowedModelTiers: string[];
  sortOrder: number;
  active: boolean;
}

export interface PlanFeatures {
  aiCharacters: boolean;
  botCustomization: boolean;
  advancedProtection: boolean;
  dataTransfer: boolean;
}

export interface PlanLimits {
  ticketPanel: number;
  applicationPanel: number;
  suggestionPanel: number;
  feedbackPanel: number;
}

export interface TopupPackage {
  id: string;
  amountUsd: number;
  bonusUsd: number;
  label?: string;
  active: boolean;
  sortOrder: number;
}

export interface DiscountValidationResult {
  valid: boolean;
  reason?: string;
  code?: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
}

export interface UsageAnalytics {
  byType: Record<string, { count: number; cost: number }>;
  byModel: Record<string, { count: number; cost: number }>;
  byProvider: Record<string, { count: number; cost: number }>;
  totalCost: number;
  totalCount: number;
}
