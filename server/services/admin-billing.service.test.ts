import { describe, it, expect, vi } from 'vitest';
import { AdminBillingService } from './admin-billing.service.js';

vi.mock('../../shared/repos/registry.js', () => ({
  repos: {
    pricingConfigRepo: {
      getPlans: vi.fn(),
      getPlan: vi.fn(),
      updatePlan: vi.fn(),
      getOpCosts: vi.fn(),
      updateOpCost: vi.fn(),
      getModelTiers: vi.fn(),
      updateModelTier: vi.fn(),
      getBillingConfig: vi.fn(),
      invalidate: vi.fn()
    },
    topupPackageRepo: {
      getAll: vi.fn(),
      upsert: vi.fn(),
      remove: vi.fn()
    },
    discountCodeRepo: {
      getAll: vi.fn(),
      getByCode: vi.fn(),
      upsert: vi.fn(),
      remove: vi.fn(),
      listRedemptions: vi.fn()
    },
    guildBalanceRepo: {
      ensure: vi.fn(),
      getByGuildId: vi.fn(),
      credit: vi.fn(),
      debit: vi.fn()
    },
    transactionRepo: {
      getByGuildId: vi.fn(),
      add: vi.fn()
    }
  }
}));

describe('AdminBillingService', () => {
  it('should have key billing service functions', () => {
    expect(typeof AdminBillingService.getPlans).toBe('function');
    expect(typeof AdminBillingService.getTopupPackages).toBe('function');
    expect(typeof AdminBillingService.getDiscountCodes).toBe('function');
    expect(typeof AdminBillingService.refund).toBe('function');
    expect(typeof AdminBillingService.adjustCredit).toBe('function');
  });
});
